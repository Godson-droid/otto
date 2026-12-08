// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {SettleCheckout} from "./SettleCheckout.sol";
import {IPayeeGate} from "./SessionKeys.sol";

/// @title DelegatedSessionKeys
/// @notice Delegable session keys for Otto, enforced on chain. This is the
///         delegation superset of `SessionKeys`: everything a v1 session
///         does, plus a session tree. A root session is created by an owner
///         exactly as in v1 (dedicated key, approved seller list, per
///         payment cap, total cap, expiry, instant revocation, every payment
///         authorised by the key's EIP-712 PaymentIntent signature and
///         gated on the payee identity gate). On top of that:
///
///         Delegation with narrowing only rules. A session's key (or the
///         owner) can delegate a child session to a new key, and a child
///         can delegate a grandchild, but a child can only ever be a
///         narrower slice of its parent: its seller list must be a subset
///         of the parent's, its per payment cap no larger, its expiry no
///         later, and its total cap no larger than what the parent's whole
///         subtree has left unspent at delegation time. Every widening
///         attempt reverts at creation.
///
///         Shared accounting. Each session's `spent` is its subtree total:
///         a payment by any descendant adds to the `spent` of the paying
///         session and of every ancestor. A payment executes only if it
///         fits the per payment cap and the remaining total of every node
///         on the path to the root, so no chain of delegation can spend
///         more than the root session's total cap, and the tightest
///         ancestor bound is the bound that bites.
///
///         Ancestor state binds the subtree. A payment walks the whole
///         ancestor chain: if any ancestor is revoked or expired, the
///         payment is refused, so revoking or expiring a session kills
///         its entire subtree at once, with no per child transaction.
///
///         Live tightening. A live session can be narrowed in place —
///         lower per payment cap, lower total cap (never below what the
///         subtree has already spent), shorter expiry, sellers removed —
///         by the owner, and for a child also by its parent session's key.
///         No management call can widen anything; widening attempts
///         revert. Tightening never touches revocation state, so a scope
///         can be pulled in mid flight without killing the session.
///
/// @dev Funds flow exactly as in v1: the contract holds no balance, the
///      funder is inherited down the tree (every session in a tree spends
///      the root funder's allowance), and on execution the contract pulls
///      the exact amount from the funder, approves the SettleCheckout for
///      exactly that amount, settles, and returns the approval to zero.
///      Quotes name this contract as payer, as in v1.
contract DelegatedSessionKeys is EIP712 {
    using SafeERC20 for IERC20;

    /// @notice One session in a delegation tree.
    /// @param parentId 0 for a root session, otherwise the delegating session.
    /// @param spent Subtree spend: this session's own payments plus every
    ///        descendant's. Ancestor caps are enforced against this figure,
    ///        which is what makes the accounting shared.
    struct Session {
        address owner;
        address sessionKey;
        address funder;
        uint256 parentId;
        uint256 perPaymentCap;
        uint256 totalCap;
        uint256 spent;
        uint256 expiry;
        uint256 nonce;
        bool revoked;
    }

    /// @notice What a session key signs to authorise one payment. Identical
    ///         shape to v1; the domain (this contract) is what differs.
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
        uint256 indexed parentId,
        address indexed owner,
        address sessionKey,
        address funder,
        uint256 perPaymentCap,
        uint256 totalCap,
        uint256 expiry
    );
    event SellerAdded(uint256 indexed sessionId, address indexed seller);
    event SellerRemoved(uint256 indexed sessionId, address indexed seller);
    event SessionRevoked(uint256 indexed sessionId);
    event PerPaymentCapTightened(uint256 indexed sessionId, uint256 perPaymentCap);
    event TotalCapTightened(uint256 indexed sessionId, uint256 totalCap);
    event ExpiryTightened(uint256 indexed sessionId, uint256 expiry);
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
    error NotDelegator(uint256 sessionId, address caller);
    error NotSessionManager(uint256 sessionId, address caller);
    error SessionRevokedError(uint256 sessionId);
    error SessionExpired(uint256 sessionId, uint256 expiry);
    error AncestorRevoked(uint256 sessionId, uint256 ancestorId);
    error AncestorExpired(uint256 sessionId, uint256 ancestorId, uint256 expiry);
    error SellerNotApproved(address seller);
    error SellerNotRegistered(address seller);
    error SellerNotInParent(uint256 parentId, address seller);
    error PerPaymentCapExceeded(uint256 amount, uint256 perPaymentCap);
    error TotalCapExceeded(uint256 amount, uint256 remaining);
    error PerPaymentCapTooWide(uint256 given, uint256 parentCap);
    error TotalCapTooWide(uint256 given, uint256 parentRemaining);
    error ExpiryTooLate(uint256 given, uint256 parentExpiry);
    error CapBelowSpent(uint256 given, uint256 spent);
    error WideningAttempt(uint256 sessionId);
    error IntentMismatch();
    error IntentStale(uint256 deadline);
    error BadNonce(uint256 expected, uint256 given);
    error InvalidSessionSignature();
    error QuotePayerNotSession(address quotedPayer);
    error WrongToken(address settleToken);
    error ZeroAddress();
    error InvalidCaps();
    error InvalidExpiry();

    constructor(IERC20 token_, IPayeeGate payeeGate_) EIP712("OttoDelegatedSessionKeys", "1") {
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

    // ---------------------------------------------------------------
    // Creation: roots and delegation
    // ---------------------------------------------------------------

    /// @notice Create a root session for one dedicated session key. The
    ///         caller becomes the owner of the whole tree that grows from
    ///         it. Semantics are v1's: the funder's tokens move only under
    ///         the allowance the funder grants this contract.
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

        sessionId = _storeSession(0, msg.sender, sessionKey, funder, perPaymentCap, totalCap, expiry);
        _storeSellers(sessionId, sellers);
    }

    /// @notice Delegate a child session from `parentId` to a new key. The
    ///         caller must be the parent session's key or the tree owner.
    ///         The child inherits the parent's owner and funder, and every
    ///         scope value must narrow the parent's:
    ///         sellers a subset of the parent's list, per payment cap no
    ///         larger than the parent's, expiry no later than the parent's,
    ///         and total cap no larger than the parent's remaining total
    ///         (the parent's total cap minus everything its subtree has
    ///         already spent). Any widening reverts. A revoked or expired
    ///         parent delegates nothing.
    function delegateSession(
        uint256 parentId,
        address childKey,
        uint256 perPaymentCap,
        uint256 totalCap,
        uint256 expiry,
        address[] calldata sellers
    ) external returns (uint256 sessionId) {
        Session storage parent = _sessions[parentId];
        if (parent.owner == address(0)) revert SessionNotFound(parentId);
        if (msg.sender != parent.owner && msg.sender != parent.sessionKey) {
            revert NotDelegator(parentId, msg.sender);
        }
        if (parent.revoked) revert SessionRevokedError(parentId);
        if (block.timestamp >= parent.expiry) revert SessionExpired(parentId, parent.expiry);
        if (childKey == address(0)) revert ZeroAddress();
        if (totalCap == 0 || perPaymentCap == 0 || perPaymentCap > totalCap) revert InvalidCaps();
        if (perPaymentCap > parent.perPaymentCap) revert PerPaymentCapTooWide(perPaymentCap, parent.perPaymentCap);
        uint256 parentRemaining = parent.totalCap - parent.spent;
        if (totalCap > parentRemaining) revert TotalCapTooWide(totalCap, parentRemaining);
        if (expiry > parent.expiry) revert ExpiryTooLate(expiry, parent.expiry);
        if (expiry <= block.timestamp) revert InvalidExpiry();
        for (uint256 i = 0; i < sellers.length; i++) {
            if (sellers[i] == address(0)) revert ZeroAddress();
            if (!_sellers[parentId][sellers[i]]) revert SellerNotInParent(parentId, sellers[i]);
        }

        sessionId = _storeSession(parentId, parent.owner, childKey, parent.funder, perPaymentCap, totalCap, expiry);
        _storeSellers(sessionId, sellers);
    }

    function _storeSession(
        uint256 parentId,
        address owner,
        address sessionKey,
        address funder,
        uint256 perPaymentCap,
        uint256 totalCap,
        uint256 expiry
    ) internal returns (uint256 sessionId) {
        sessionId = nextSessionId++;
        _sessions[sessionId] = Session({
            owner: owner,
            sessionKey: sessionKey,
            funder: funder,
            parentId: parentId,
            perPaymentCap: perPaymentCap,
            totalCap: totalCap,
            spent: 0,
            expiry: expiry,
            nonce: 0,
            revoked: false
        });
        emit SessionCreated(sessionId, parentId, owner, sessionKey, funder, perPaymentCap, totalCap, expiry);
    }

    function _storeSellers(uint256 sessionId, address[] calldata sellers) internal {
        for (uint256 i = 0; i < sellers.length; i++) {
            if (sellers[i] == address(0)) revert ZeroAddress();
            _sellers[sessionId][sellers[i]] = true;
            emit SellerAdded(sessionId, sellers[i]);
        }
    }

    // ---------------------------------------------------------------
    // Management: seller list, live tightening, revocation
    // ---------------------------------------------------------------

    /// @notice Approve one more seller under an existing session. Owner
    ///         only, as in v1. On a child this can only ever name a seller
    ///         the parent also holds: a child whose list named a seller
    ///         outside the parent's list would break the narrowing rule,
    ///         so that add reverts too.
    function addSeller(uint256 sessionId, address seller) external {
        Session storage s = _requireOwner(sessionId);
        if (seller == address(0)) revert ZeroAddress();
        if (s.parentId != 0 && !_sellers[s.parentId][seller]) revert SellerNotInParent(s.parentId, seller);
        _sellers[sessionId][seller] = true;
        emit SellerAdded(sessionId, seller);
    }

    /// @notice Remove a seller from a session. This only ever narrows, so
    ///         it is a tightening call: the owner, or for a child its
    ///         parent session's key, may call it.
    function removeSeller(uint256 sessionId, address seller) external {
        _requireManager(sessionId);
        _sellers[sessionId][seller] = false;
        emit SellerRemoved(sessionId, seller);
    }

    /// @notice Lower a live session's per payment cap in place. Never
    ///         raises it: a value above the current cap reverts.
    function tightenPerPaymentCap(uint256 sessionId, uint256 newCap) external {
        Session storage s = _requireManager(sessionId);
        if (newCap == 0) revert InvalidCaps();
        if (newCap > s.perPaymentCap) revert WideningAttempt(sessionId);
        s.perPaymentCap = newCap;
        emit PerPaymentCapTightened(sessionId, newCap);
    }

    /// @notice Lower a live session's total cap in place. The new cap can
    ///         never sit below what the session's subtree has already
    ///         spent (that attempt reverts), and never above the current
    ///         cap. Setting it exactly at spent freezes the subtree's
    ///         remaining spend at zero without revoking anything.
    function tightenTotalCap(uint256 sessionId, uint256 newCap) external {
        Session storage s = _requireManager(sessionId);
        if (newCap > s.totalCap) revert WideningAttempt(sessionId);
        if (newCap < s.spent) revert CapBelowSpent(newCap, s.spent);
        s.totalCap = newCap;
        emit TotalCapTightened(sessionId, newCap);
    }

    /// @notice Shorten a live session's expiry in place. Never extends it.
    ///         The new expiry must still be in the future; to end a
    ///         session now, revoke it.
    function tightenExpiry(uint256 sessionId, uint256 newExpiry) external {
        Session storage s = _requireManager(sessionId);
        if (newExpiry > s.expiry) revert WideningAttempt(sessionId);
        if (newExpiry <= block.timestamp) revert InvalidExpiry();
        s.expiry = newExpiry;
        emit ExpiryTightened(sessionId, newExpiry);
    }

    /// @notice Revoke a session, effective immediately and permanently.
    ///         Because every payment walks the ancestor chain, revoking a
    ///         session revokes its entire subtree for payment purposes in
    ///         the same instant; no descendant can pay afterwards. The
    ///         owner may revoke any session in the tree; a parent
    ///         session's key may revoke the child it delegated.
    function revokeSession(uint256 sessionId) external {
        _requireManager(sessionId);
        _sessions[sessionId].revoked = true;
        emit SessionRevoked(sessionId);
    }

    // ---------------------------------------------------------------
    // Payment execution
    // ---------------------------------------------------------------

    /// @notice Settle one merchant signed quote under a session, authorised
    ///         by that session key's signature over `intent`. Anyone may
    ///         submit; every bound on the path to the root is checked here
    ///         before any token moves.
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

    /// @dev The chain walk is the enforcement core. Starting at the paying
    ///      session and following `parentId` to the root, every node must
    ///      be live (not revoked, not expired), the amount must fit every
    ///      node's per payment cap, and must fit every node's remaining
    ///      total (its total cap minus its subtree spend). Only then is
    ///      the amount added to every node's `spent`, so ancestors account
    ///      for descendant spend the moment it happens. If the pull or the
    ///      settlement reverts afterwards, the whole transaction reverts
    ///      and the accounting rolls back with it.
    function _checkAndAccount(
        SettleCheckout settle,
        SettleCheckout.Quote calldata quote,
        PaymentIntent calldata intent,
        bytes calldata sessionSignature
    ) internal returns (address seller, bytes32 qh) {
        Session storage s = _sessions[intent.sessionId];
        if (s.owner == address(0)) revert SessionNotFound(intent.sessionId);
        if (block.timestamp > intent.deadline) revert IntentStale(intent.deadline);
        if (intent.nonce != s.nonce) revert BadNonce(s.nonce, intent.nonce);

        (address signer, ECDSA.RecoverError err,) = ECDSA.tryRecover(intentHash(intent), sessionSignature);
        if (err != ECDSA.RecoverError.NoError || signer != s.sessionKey) revert InvalidSessionSignature();

        if (address(settle.token()) != address(token)) revert WrongToken(address(settle.token()));
        if (intent.settle != address(settle)) revert IntentMismatch();
        qh = settle.quoteHash(quote);
        if (intent.quoteHash != qh || intent.amount != quote.amount) revert IntentMismatch();
        if (quote.payer != address(this)) revert QuotePayerNotSession(quote.payer);

        // The seller is the SettleCheckout's merchant. Both gates must
        // pass on the paying session: its own list, and the payee identity
        // gate, which fails closed on any doubt.
        seller = settle.merchant();
        if (!_sellers[intent.sessionId][seller]) revert SellerNotApproved(seller);
        if (!payeeGate.isRegistered(seller)) revert SellerNotRegistered(seller);

        // Walk to the root: liveness, per payment caps, remaining totals.
        uint256 cursor = intent.sessionId;
        while (true) {
            Session storage node = _sessions[cursor];
            if (node.revoked) {
                if (cursor == intent.sessionId) revert SessionRevokedError(cursor);
                revert AncestorRevoked(intent.sessionId, cursor);
            }
            if (block.timestamp >= node.expiry) {
                if (cursor == intent.sessionId) revert SessionExpired(cursor, node.expiry);
                revert AncestorExpired(intent.sessionId, cursor, node.expiry);
            }
            if (quote.amount > node.perPaymentCap) revert PerPaymentCapExceeded(quote.amount, node.perPaymentCap);
            uint256 remainingCap = node.totalCap - node.spent;
            if (quote.amount > remainingCap) revert TotalCapExceeded(quote.amount, remainingCap);
            if (node.parentId == 0) break;
            cursor = node.parentId;
        }

        // Shared accounting: every node on the path absorbs the spend.
        cursor = intent.sessionId;
        while (true) {
            Session storage node = _sessions[cursor];
            node.spent += quote.amount;
            if (node.parentId == 0) break;
            cursor = node.parentId;
        }
        s.nonce += 1;
    }

    // ---------------------------------------------------------------
    // Reads
    // ---------------------------------------------------------------

    function sessionOf(uint256 sessionId) external view returns (Session memory) {
        if (_sessions[sessionId].owner == address(0)) revert SessionNotFound(sessionId);
        return _sessions[sessionId];
    }

    function isSellerApproved(uint256 sessionId, address seller) external view returns (bool) {
        return _sellers[sessionId][seller];
    }

    /// @notice Spend left under the session's total cap, subtree aware:
    ///         descendant payments already drew this figure down.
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

    /// @dev Who may tighten or revoke: the tree owner for any session, and
    ///      for a child session also the key of its direct parent (the key
    ///      that delegated it, or that sits one level above it now).
    function _requireManager(uint256 sessionId) internal view returns (Session storage s) {
        s = _sessions[sessionId];
        if (s.owner == address(0)) revert SessionNotFound(sessionId);
        if (msg.sender == s.owner) return s;
        if (s.parentId != 0 && msg.sender == _sessions[s.parentId].sessionKey) return s;
        revert NotSessionManager(sessionId, msg.sender);
    }
}
