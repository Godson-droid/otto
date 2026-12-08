// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SessionKeys, IPayeeGate} from "../src/SessionKeys.sol";
import {SettleCheckout} from "../src/SettleCheckout.sol";
import {PayeeRegistry} from "../src/PayeeRegistry.sol";
import {PayeeIdentityGate} from "../src/PayeeIdentityGate.sol";
import {MockUSD8} from "../src/mocks/MockUSD8.sol";
import {QuoteSigning} from "./QuoteSigning.sol";

/// @notice Unit tests for the on chain session keys. The positive path proves
///         a dedicated session key can settle bills inside its scope while
///         the funder's key never signs a payment; the negative suite proves
///         every bound bites on its own: the caps, the seller list, the
///         identity gate, the expiry, revocation, the signature, the nonce.
contract SessionKeysTest is Test {
    MockUSD8 token;
    PayeeRegistry registry;
    PayeeIdentityGate gate;
    SessionKeys sessions;
    SettleCheckout settle; // merchant, registered payee
    SettleCheckout settle2; // merchant2, registered payee
    SettleCheckout settle3; // merchant3, NOT a registered payee

    address owner;
    address funder;
    address sessionKey;
    uint256 sessionKeyKey;
    address merchant;
    uint256 merchantKey;
    address merchant2;
    uint256 merchant2Key;
    address merchant3;
    uint256 merchant3Key;
    address stranger;
    uint256 strangerKey;
    address relayer = makeAddr("relayer");

    uint256 sessionId;
    uint256 constant TOTAL_CAP = 20e6; // 20 tUSD8
    uint256 constant PER_PAYMENT_CAP = 4e6; // 4 tUSD8
    uint256 constant AMOUNT = 3e6; // 3 tUSD8, inside every limit

    function setUp() public {
        owner = makeAddr("owner");
        funder = makeAddr("funder");
        (sessionKey, sessionKeyKey) = makeAddrAndKey("sessionKey");
        (merchant, merchantKey) = makeAddrAndKey("merchant");
        (merchant2, merchant2Key) = makeAddrAndKey("merchant2");
        (merchant3, merchant3Key) = makeAddrAndKey("merchant3");
        (stranger, strangerKey) = makeAddrAndKey("stranger");

        token = new MockUSD8();
        registry = new PayeeRegistry();
        gate = new PayeeIdentityGate(address(registry));
        sessions = new SessionKeys(IERC20(address(token)), IPayeeGate(address(gate)));
        settle = new SettleCheckout(IERC20(address(token)), merchant);
        settle2 = new SettleCheckout(IERC20(address(token)), merchant2);
        settle3 = new SettleCheckout(IERC20(address(token)), merchant3);

        // merchant and merchant2 are registered payees; merchant3 is not.
        registry.register("merchant", "uri:merchant", merchant, address(settle));
        registry.register("merchant2", "uri:merchant2", merchant2, address(settle2));
        assertTrue(gate.isRegistered(merchant));
        assertTrue(gate.isRegistered(merchant2));
        assertFalse(gate.isRegistered(merchant3));

        token.mint(funder, 100e6);
        vm.prank(funder);
        token.approve(address(sessions), TOTAL_CAP);

        vm.prank(owner);
        sessionId = sessions.createSession(
            sessionKey, funder, PER_PAYMENT_CAP, TOTAL_CAP, block.timestamp + 1 days, _sellers(merchant)
        );
    }

    // ---------- helpers ----------

    function _sellers(address a) internal pure returns (address[] memory s) {
        s = new address[](1);
        s[0] = a;
    }

    function _quote(SettleCheckout settle_, bytes32 invoiceId, uint256 amount, uint256 expiry)
        internal
        view
        returns (SettleCheckout.Quote memory)
    {
        return SettleCheckout.Quote({
            invoiceId: invoiceId, payer: address(sessions), amount: amount, expiry: expiry
        });
    }

    function _intent(uint256 amount, bytes32 quoteHash_, uint256 nonce)
        internal
        view
        returns (SessionKeys.PaymentIntent memory)
    {
        return SessionKeys.PaymentIntent({
            sessionId: sessionId,
            settle: address(settle),
            quoteHash: quoteHash_,
            amount: amount,
            nonce: nonce,
            deadline: block.timestamp + 1 hours
        });
    }

    function _signIntent(uint256 pk, SessionKeys.PaymentIntent memory intent) internal view returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, sessions.intentHash(intent));
        return abi.encodePacked(r, s, v);
    }

    /// @dev Builds a fully valid payment (merchant quote + session intent) and
    ///      executes it from the relayer, exactly as the live proof does.
    function _execute(
        SettleCheckout settle_,
        uint256 merchantKey_,
        bytes32 invoiceId,
        uint256 amount,
        uint256 nonce
    ) internal {
        SettleCheckout.Quote memory q = _quote(settle_, invoiceId, amount, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey_, settle_.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = SessionKeys.PaymentIntent({
            sessionId: sessionId,
            settle: address(settle_),
            quoteHash: settle_.quoteHash(q),
            amount: amount,
            nonce: nonce,
            deadline: block.timestamp + 1 hours
        });
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        vm.prank(relayer);
        sessions.executePayment(settle_, q, merchantSig, intent, sessionSig);
    }

    // ---------- positive path ----------

    function test_sessionPayment_settlesAndAccounts() public {
        uint256 funderBefore = token.balanceOf(funder);
        uint256 merchantBefore = token.balanceOf(merchant);

        _execute(settle, merchantKey, keccak256("inv-1"), AMOUNT, 0);

        assertTrue(settle.isSettled(keccak256("inv-1"), AMOUNT));
        assertEq(token.balanceOf(merchant), merchantBefore + AMOUNT);
        assertEq(token.balanceOf(funder), funderBefore - AMOUNT);
        assertEq(token.balanceOf(address(sessions)), 0); // holds nothing between payments
        assertEq(token.allowance(address(sessions), address(settle)), 0); // no standing approval

        SessionKeys.Session memory s = sessions.sessionOf(sessionId);
        assertEq(s.spent, AMOUNT);
        assertEq(s.nonce, 1);
        assertEq(sessions.remaining(sessionId), TOTAL_CAP - AMOUNT);
    }

    function test_secondPayment_worksAndAccumulates() public {
        _execute(settle, merchantKey, keccak256("inv-1"), AMOUNT, 0);
        _execute(settle, merchantKey, keccak256("inv-2"), AMOUNT, 1);
        assertEq(sessions.sessionOf(sessionId).spent, 2 * AMOUNT);
        assertEq(sessions.sessionOf(sessionId).nonce, 2);
    }

    function test_addedSeller_canBePaid() public {
        vm.prank(owner);
        sessions.addSeller(sessionId, merchant2);
        SettleCheckout.Quote memory q = _quote(settle2, keccak256("inv-m2"), AMOUNT, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchant2Key, settle2.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = SessionKeys.PaymentIntent({
            sessionId: sessionId,
            settle: address(settle2),
            quoteHash: settle2.quoteHash(q),
            amount: AMOUNT,
            nonce: 0,
            deadline: block.timestamp + 1 hours
        });
        vm.prank(relayer);
        sessions.executePayment(settle2, q, merchantSig, intent, _signIntent(sessionKeyKey, intent));
        assertTrue(settle2.isSettled(keccak256("inv-m2"), AMOUNT));
    }

    // ---------- refusal classes, each on its own ----------

    function test_overPerPaymentCap_refused() public {
        uint256 amount = PER_PAYMENT_CAP + 1;
        SettleCheckout.Quote memory q = _quote(settle, keccak256("inv-cap"), amount, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = _intent(amount, settle.quoteHash(q), 0);
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        vm.expectRevert(
            abi.encodeWithSelector(SessionKeys.PerPaymentCapExceeded.selector, amount, PER_PAYMENT_CAP)
        );
        sessions.executePayment(settle, q, merchantSig, intent, sessionSig);
    }

    function test_overTotalCap_refused() public {
        // Spend 18 of the 20 total in five payments (3 + 3 + 4 + 4 + 4), all
        // inside the per payment cap; the next 3 fits the per payment cap but
        // not the 2 left under the total cap.
        _execute(settle, merchantKey, keccak256("inv-t1"), 3e6, 0);
        _execute(settle, merchantKey, keccak256("inv-t2"), 3e6, 1);
        _execute(settle, merchantKey, keccak256("inv-t3"), 4e6, 2);
        _execute(settle, merchantKey, keccak256("inv-t4"), 4e6, 3);
        _execute(settle, merchantKey, keccak256("inv-t5"), 4e6, 4);
        assertEq(sessions.remaining(sessionId), 2e6);

        SettleCheckout.Quote memory q = _quote(settle, keccak256("inv-t6"), AMOUNT, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = _intent(AMOUNT, settle.quoteHash(q), 5);
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.TotalCapExceeded.selector, AMOUNT, 2e6));
        sessions.executePayment(settle, q, merchantSig, intent, sessionSig);
    }

    function test_sellerNotApproved_refused() public {
        // merchant2 is a registered payee but is not on this session's list.
        SettleCheckout.Quote memory q = _quote(settle2, keccak256("inv-na"), AMOUNT, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchant2Key, settle2.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = SessionKeys.PaymentIntent({
            sessionId: sessionId,
            settle: address(settle2),
            quoteHash: settle2.quoteHash(q),
            amount: AMOUNT,
            nonce: 0,
            deadline: block.timestamp + 1 hours
        });
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.SellerNotApproved.selector, merchant2));
        sessions.executePayment(settle2, q, merchantSig, intent, sessionSig);
    }

    function test_sellerNotRegistered_refused() public {
        // merchant3 is put on the session's list, but the identity gate does
        // not know it: the gate fails closed and the payment is refused.
        vm.prank(owner);
        sessions.addSeller(sessionId, merchant3);
        SettleCheckout.Quote memory q = _quote(settle3, keccak256("inv-nr"), AMOUNT, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchant3Key, settle3.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = SessionKeys.PaymentIntent({
            sessionId: sessionId,
            settle: address(settle3),
            quoteHash: settle3.quoteHash(q),
            amount: AMOUNT,
            nonce: 0,
            deadline: block.timestamp + 1 hours
        });
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.SellerNotRegistered.selector, merchant3));
        sessions.executePayment(settle3, q, merchantSig, intent, sessionSig);
    }

    function test_expiredSession_refused() public {
        vm.warp(block.timestamp + 2 days);
        SettleCheckout.Quote memory q = _quote(settle, keccak256("inv-exp"), AMOUNT, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = _intent(AMOUNT, settle.quoteHash(q), 0);
        intent.deadline = block.timestamp + 1 hours;
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.SessionExpired.selector, sessionId, sessionExpiry()));
        sessions.executePayment(settle, q, merchantSig, intent, sessionSig);
    }

    function sessionExpiry() internal view returns (uint256) {
        return sessions.sessionOf(sessionId).expiry;
    }

    function test_revokedSession_refused() public {
        vm.prank(owner);
        sessions.revokeSession(sessionId);
        SettleCheckout.Quote memory q = _quote(settle, keccak256("inv-rev"), AMOUNT, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = _intent(AMOUNT, settle.quoteHash(q), 0);
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.SessionRevokedError.selector, sessionId));
        sessions.executePayment(settle, q, merchantSig, intent, sessionSig);
    }

    function test_wrongSessionSigner_refused() public {
        SettleCheckout.Quote memory q = _quote(settle, keccak256("inv-ws"), AMOUNT, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = _intent(AMOUNT, settle.quoteHash(q), 0);
        bytes memory sessionSig = _signIntent(strangerKey, intent);
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.InvalidSessionSignature.selector));
        sessions.executePayment(settle, q, merchantSig, intent, sessionSig);
    }

    function test_replayedIntent_refused() public {
        SettleCheckout.Quote memory q = _quote(settle, keccak256("inv-rp"), AMOUNT, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = _intent(AMOUNT, settle.quoteHash(q), 0);
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        sessions.executePayment(settle, q, merchantSig, intent, sessionSig);
        // The same intent a second time: the nonce has moved on.
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.BadNonce.selector, 1, 0));
        sessions.executePayment(settle, q, merchantSig, intent, sessionSig);
    }

    function test_quotePayerNotSession_refused() public {
        // A quote naming the funder instead of the session contract.
        SettleCheckout.Quote memory q = SettleCheckout.Quote({
            invoiceId: keccak256("inv-qp"),
            payer: funder,
            amount: AMOUNT,
            expiry: block.timestamp + 1 hours
        });
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = _intent(AMOUNT, settle.quoteHash(q), 0);
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.QuotePayerNotSession.selector, funder));
        sessions.executePayment(settle, q, merchantSig, intent, sessionSig);
    }

    function test_intentAmountMismatch_refused() public {
        SettleCheckout.Quote memory q = _quote(settle, keccak256("inv-mm"), AMOUNT, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = _intent(AMOUNT - 1, settle.quoteHash(q), 0);
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.IntentMismatch.selector));
        sessions.executePayment(settle, q, merchantSig, intent, sessionSig);
    }

    function test_staleIntent_refused() public {
        SettleCheckout.Quote memory q = _quote(settle, keccak256("inv-st"), AMOUNT, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = _intent(AMOUNT, settle.quoteHash(q), 0);
        intent.deadline = block.timestamp - 1;
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.IntentStale.selector, intent.deadline));
        sessions.executePayment(settle, q, merchantSig, intent, sessionSig);
    }

    // ---------- ownership and funding ----------

    function test_nonOwnerCannotManage() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.NotSessionOwner.selector, sessionId, stranger));
        sessions.addSeller(sessionId, merchant2);

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.NotSessionOwner.selector, sessionId, stranger));
        sessions.revokeSession(sessionId);
    }

    function test_noFunderAllowance_refused() public {
        // A session whose funder never granted an allowance executes nothing:
        // the pull from the funder reverts and the payment rolls back.
        address funder2 = makeAddr("funder2");
        token.mint(funder2, 100e6);
        vm.prank(owner);
        uint256 id2 = sessions.createSession(
            sessionKey, funder2, PER_PAYMENT_CAP, TOTAL_CAP, block.timestamp + 1 days, _sellers(merchant)
        );
        SettleCheckout.Quote memory q = _quote(settle, keccak256("inv-na2"), AMOUNT, block.timestamp + 1 hours);
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        SessionKeys.PaymentIntent memory intent = SessionKeys.PaymentIntent({
            sessionId: id2,
            settle: address(settle),
            quoteHash: settle.quoteHash(q),
            amount: AMOUNT,
            nonce: 0,
            deadline: block.timestamp + 1 hours
        });
        bytes memory sessionSig = _signIntent(sessionKeyKey, intent);
        vm.expectRevert();
        sessions.executePayment(settle, q, merchantSig, intent, sessionSig);
        assertFalse(settle.isSettled(keccak256("inv-na2"), AMOUNT));
    }

    function test_createSession_validation() public {
        vm.expectRevert(abi.encodeWithSelector(SessionKeys.ZeroAddress.selector));
        sessions.createSession(address(0), funder, 1e6, 2e6, block.timestamp + 1 days, _sellers(merchant));

        vm.expectRevert(abi.encodeWithSelector(SessionKeys.InvalidCaps.selector));
        sessions.createSession(sessionKey, funder, 3e6, 2e6, block.timestamp + 1 days, _sellers(merchant));

        vm.expectRevert(abi.encodeWithSelector(SessionKeys.InvalidExpiry.selector));
        sessions.createSession(sessionKey, funder, 1e6, 2e6, block.timestamp - 1, _sellers(merchant));
    }
}
