// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {SettleCheckout} from "./SettleCheckout.sol";

/// @notice The one lookup the session seller gate needs: whether an address
///         is a registered payee. Otto's PayeeIdentityGate satisfies it today
///         and fails closed by design; any future adapter exposing the same
///         read (for example over an official ERC-8004 registry) can be
///         pointed at by redeploying this contract or by the gate's own
///         repointing, without callers of this contract changing.
interface IPayeeGate {
    function isRegistered(address payee) external view returns (bool);
}

/// @title SessionKeys
/// @notice Real session keys for Otto, enforced on chain. An owner creates a
///         session for one dedicated session key: a separate keypair whose
///         only power is to authorise payments through this contract. The
///         session fixes the scope in advance — the key may only pay (settle
///         merchant signed SettleCheckout quotes), only to sellers on the
///         session's approved list who are also registered payees in the
///         identity gate, only under a per payment cap and a total cap, and
///         only until an expiry — and this contract checks every bound on
///         every use, before any token moves. The owner can revoke the
///         session at any moment, and after revocation nothing executes.
/// @dev Separation of keys is the point. The funder's key never signs a
///      payment: the funder only grants this contract an ERC-20 allowance
///      (the funder's own consent, bounded by the allowance they chose).
///      The session key holds no funds and its signature alone moves nothing;
///      it only has meaning inside this contract's checks. A payment intent
///      is an EIP-712 signature by the session key over the session id, the
///      SettleCheckout, the quote hash, the amount, a sequential nonce and a
///      deadline, so an intent cannot be replayed, retargeted at another
///      invoice, or stretched past its amount.
///
///      The quote names this contract as its payer: the session is the buyer
///      of record, exactly as an agent wallet would be. On execution the
///      contract pulls the exact amount from the funder under their
///      allowance, approves the SettleCheckout for exactly that amount,
///      settles, and returns the approval to zero. This contract holds no
///      balance between payments and keeps no settlement record; settlement
///      truth stays in SettleCheckout (`isSettled`), this contract keeps
///      only cap accounting and the audit event.
contract SessionKeys is EIP712 {
    using SafeERC20 for IERC20;

    /// @notice One owner's session for one session key.
    struct Session {
        address owner;
        address sessionKey;
        address funder;
        uint256 perPaymentCap;
        uint256 totalCap;
        uint256 spent;
        uint256 expiry;
        uint256 nonce;
        bool revoked;
    }

    /// @notice What a session key signs to authorise one payment.
    /// @param sessionId The session the intent belongs to.
    /// @param settle The SettleCheckout the quote settles through.
    /// @param quoteHash `SettleCheckout.quoteHash(quote)`; binds the intent
    ///        to exactly one quote, so it cannot be reused for another bill.
    /// @param amount Must equal the quote's amount.
    /// @param nonce Must equal the session's current nonce; increments on
    ///        every executed payment, so an intent can never execute twice.
    /// @param deadline The intent is stale after this unix timestamp.
    struct PaymentIntent {
        uint256 sessionId;
        address settle;
        bytes32 quoteHash;
        uint256 amount;
        uint256 nonce;
        uint256 deadline;
    }

    bytes32 public constant PAYMENT_INTENT_TYPEHASH = keccak256(
        "PaymentIntent(uint256 sessionId,address settle,bytes32 quoteHash,uint256 amount,uint256 nonce,uint256 deadline)"
    );

    /// @notice The token every session is denominated in (tUSD8 on Aevum).
    IERC20 public immutable token;
    /// @notice The payee identity gate the seller check consults. Its
    ///         `isRegistered` fails closed, and so does this contract.
    IPayeeGate public immutable payeeGate;

    mapping(uint256 sessionId => Session) private _sessions;
    mapping(uint256 sessionId => mapping(address seller => bool)) private _sellers;
    /// @notice Next session id. Ids start at 1; 0 is never a real session.
    uint256 public nextSessionId = 1;

    event SessionCreated(
        uint256 indexed sessionId,
        address indexed owner,
        address indexed sessionKey,
        address funder,
        uint256 perPaymentCap,
        uint256 totalCap,
        uint256 expiry
    );
    event SellerAdded(uint256 indexed sessionId, address indexed seller);
    event SellerRemoved(uint256 indexed sessionId, address indexed seller);
    event SessionRevoked(uint256 indexed sessionId);
    /// @notice One auditable record per executed session payment.
    event SessionPayment(
        uint256 indexed sessionId,
        address indexed sessionKey,
        address indexed seller,
        address funder,
        uint256 amount,
        bytes32 invoiceId,
        bytes32 quoteHash
    );

    error SessionNotFound(uint256 sessionId);
    error NotSessionOwner(uint256 sessionId, address caller);
    error SessionRevokedError(uint256 sessionId);
    error SessionExpired(uint256 sessionId, uint256 expiry);
    error SellerNotApproved(address seller);
    error SellerNotRegistered(address seller);
    error PerPaymentCapExceeded(uint256 amount, uint256 perPaymentCap);
    error TotalCapExceeded(uint256 amount, uint256 remaining);
    error IntentMismatch();
    error IntentStale(uint256 deadline);
    error BadNonce(uint256 expected, uint256 given);
    error InvalidSessionSignature();
    error QuotePayerNotSession(address quotedPayer);
    error WrongToken(address settleToken);
    error ZeroAddress();
    error InvalidCaps();
    error InvalidExpiry();

    constructor(IERC20 token_, IPayeeGate payeeGate_) EIP712("OttoSessionKeys", "1") {
        if (address(token_) == address(0) || address(payeeGate_) == address(0)) revert ZeroAddress();
        token = token_;
        payeeGate = payeeGate_;
    }

    // solhint-disable-next-line func-name-mixedcase
    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    /// @notice The EIP-712 hash of a payment intent under this contract's domain.
    function intentHash(PaymentIntent memory intent) public view returns (bytes32) {
        return _hashTypedDataV4(
            keccak256(
                abi.encode(
                    PAYMENT_INTENT_TYPEHASH,
                    intent.sessionId,
                    intent.settle,
                    intent.quoteHash,
                    intent.amount,
                    intent.nonce,
                    intent.deadline
                )
            )
        );
    }

    /// @notice Create a session for one dedicated session key. The caller
    ///         becomes the owner: only the owner can manage the seller list
    ///         or revoke. The funder's tokens move only under the allowance
    ///         the funder grants this contract; creating a session naming a
    ///         funder who never grants one authorises nothing.
    /// @param sessionKey The only key whose intent signatures execute.
    /// @param funder The account whose allowance funds the payments.
    /// @param perPaymentCap Single payment ceiling in tUSD8 (6 decimals).
    /// @param totalCap Lifetime spend ceiling; per payment cap must be
    ///        positive and no larger.
    /// @param expiry Unix timestamp. Payments execute only strictly before it.
    /// @param sellers Merchants the key may pay (the merchants of the
    ///        SettleCheckout contracts it will pay through). More can be
    ///        added later; every seller must also pass the identity gate at
    ///        execution time.
    function createSession(
        address sessionKey,
        address funder,
        uint256 perPaymentCap,
        uint256 totalCap,
        uint256 expiry,
        address[] calldata sellers
    ) external returns (uint256 sessionId) {
        if (sessionKey == address(0) || funder == address(0)) revert ZeroAddress();
        if (totalCap == 0 || perPaymentCap == 0 || perPaymentCap > totalCap) revert InvalidCaps();
        if (expiry <= block.timestamp) revert InvalidExpiry();

        sessionId = nextSessionId++;
        _sessions[sessionId] = Session({
            owner: msg.sender,
            sessionKey: sessionKey,
            funder: funder,
            perPaymentCap: perPaymentCap,
            totalCap: totalCap,
            spent: 0,
            expiry: expiry,
            nonce: 0,
            revoked: false
        });
        for (uint256 i = 0; i < sellers.length; i++) {
            if (sellers[i] == address(0)) revert ZeroAddress();
            _sellers[sessionId][sellers[i]] = true;
            emit SellerAdded(sessionId, sellers[i]);
        }
        emit SessionCreated(sessionId, msg.sender, sessionKey, funder, perPaymentCap, totalCap, expiry);
    }

    /// @notice Approve one more seller under an existing session. Owner only.
    function addSeller(uint256 sessionId, address seller) external {
        _requireOwner(sessionId);
        if (seller == address(0)) revert ZeroAddress();
        _sellers[sessionId][seller] = true;
        emit SellerAdded(sessionId, seller);
    }

    /// @notice Remove a seller from a session. Owner only.
    function removeSeller(uint256 sessionId, address seller) external {
        _requireOwner(sessionId);
        _sellers[sessionId][seller] = false;
        emit SellerRemoved(sessionId, seller);
    }

    /// @notice Revoke a session. Owner only, effective immediately and
    ///         permanently: after this, no intent under the session executes.
    function revokeSession(uint256 sessionId) external {
        Session storage s = _requireOwner(sessionId);
        s.revoked = true;
        emit SessionRevoked(sessionId);
    }

    /// @notice Settle one merchant signed quote under a session, authorised
    ///         by the session key's signature over `intent`. Anyone may
    ///         submit (a relayer pays the gas); submission grants nothing,
    ///         every bound is checked here before any token moves.
    /// @param settle The SettleCheckout the quote belongs to. Its merchant
    ///        is the seller, and the quote must name this contract as payer.
    /// @param quote The merchant signed quote.
    /// @param merchantSignature The merchant's EIP-712 signature over
    ///        `quote` (65 bytes), verified inside SettleCheckout.
    /// @param intent The session key's payment intent for this quote.
    /// @param sessionSignature The session key's EIP-712 signature over
    ///        `intent` (65 bytes, r|s|v).
    function executePayment(
        SettleCheckout settle,
        SettleCheckout.Quote calldata quote,
        bytes calldata merchantSignature,
        PaymentIntent calldata intent,
        bytes calldata sessionSignature
    ) external {
        (address seller, bytes32 qh) = _checkAndAccount(settle, quote, intent, sessionSignature);
        Session storage s = _sessions[intent.sessionId];

        token.safeTransferFrom(s.funder, address(this), quote.amount);
        token.forceApprove(address(settle), quote.amount);
        settle.pay(quote, merchantSignature);
        token.forceApprove(address(settle), 0);

        emit SessionPayment(intent.sessionId, s.sessionKey, seller, s.funder, quote.amount, quote.invoiceId, qh);
    }

    /// @dev Every bound must hold at once, checked before any token can move.
    ///      Cap and nonce accounting is updated here, before the external
    ///      calls in `executePayment`; if the pull or the settlement reverts,
    ///      the whole transaction reverts and the accounting rolls back.
    function _checkAndAccount(
        SettleCheckout settle,
        SettleCheckout.Quote calldata quote,
        PaymentIntent calldata intent,
        bytes calldata sessionSignature
    ) internal returns (address seller, bytes32 qh) {
        Session storage s = _sessions[intent.sessionId];
        if (s.owner == address(0)) revert SessionNotFound(intent.sessionId);
        if (s.revoked) revert SessionRevokedError(intent.sessionId);
        if (block.timestamp >= s.expiry) revert SessionExpired(intent.sessionId, s.expiry);
        if (block.timestamp > intent.deadline) revert IntentStale(intent.deadline);
        if (intent.nonce != s.nonce) revert BadNonce(s.nonce, intent.nonce);

        (address signer, ECDSA.RecoverError err,) = ECDSA.tryRecover(intentHash(intent), sessionSignature);
        if (err != ECDSA.RecoverError.NoError || signer != s.sessionKey) revert InvalidSessionSignature();

        if (address(settle.token()) != address(token)) revert WrongToken(address(settle.token()));
        if (intent.settle != address(settle)) revert IntentMismatch();
        qh = settle.quoteHash(quote);
        if (intent.quoteHash != qh || intent.amount != quote.amount) revert IntentMismatch();
        if (quote.payer != address(this)) revert QuotePayerNotSession(quote.payer);

        // The seller of a SettleCheckout payment is always that contract's
        // merchant: it receives the funds and is the only signer whose
        // quotes it accepts. Both gates must pass: the session's own list,
        // and the payee identity gate, which fails closed on any doubt.
        seller = settle.merchant();
        if (!_sellers[intent.sessionId][seller]) revert SellerNotApproved(seller);
        if (!payeeGate.isRegistered(seller)) revert SellerNotRegistered(seller);

        if (quote.amount > s.perPaymentCap) revert PerPaymentCapExceeded(quote.amount, s.perPaymentCap);
        uint256 remainingCap = s.totalCap - s.spent;
        if (quote.amount > remainingCap) revert TotalCapExceeded(quote.amount, remainingCap);

        s.spent += quote.amount;
        s.nonce += 1;
    }

    function sessionOf(uint256 sessionId) external view returns (Session memory) {
        if (_sessions[sessionId].owner == address(0)) revert SessionNotFound(sessionId);
        return _sessions[sessionId];
    }

    function isSellerApproved(uint256 sessionId, address seller) external view returns (bool) {
        return _sellers[sessionId][seller];
    }

    /// @notice Spend left under the session's total cap.
    function remaining(uint256 sessionId) external view returns (uint256) {
        Session storage s = _sessions[sessionId];
        if (s.owner == address(0)) revert SessionNotFound(sessionId);
        return s.totalCap - s.spent;
    }

    function _requireOwner(uint256 sessionId) internal view returns (Session storage s) {
        s = _sessions[sessionId];
        if (s.owner == address(0)) revert SessionNotFound(sessionId);
        if (msg.sender != s.owner) revert NotSessionOwner(sessionId, msg.sender);
    }
}
