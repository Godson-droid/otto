// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {DelegatedSessionKeys} from "../src/DelegatedSessionKeys.sol";
import {IPayeeGate} from "../src/SessionKeys.sol";
import {SettleCheckout} from "../src/SettleCheckout.sol";
import {PayeeRegistry} from "../src/PayeeRegistry.sol";
import {PayeeIdentityGate} from "../src/PayeeIdentityGate.sol";
import {MockUSD8} from "../src/mocks/MockUSD8.sol";
import {QuoteSigning} from "./QuoteSigning.sol";

/// @notice Tests for delegable session keys. The tree in `setUp` is:
///         root (per payment 10, total 100, sellers merchant + merchant2)
///           child (per payment 4, total 40, sellers merchant)
///             grandchild (per payment 2, total 15, sellers merchant)
///         The suites prove, in order: delegation narrows or reverts,
///         accounting is shared up the tree, ancestors bind descendants,
///         live tightening narrows in place and never widens, revocation
///         cascades, and the v1 refusal classes still bite.
contract DelegatedSessionKeysTest is Test {
    MockUSD8 token;
    PayeeRegistry registry;
    PayeeIdentityGate gate;
    DelegatedSessionKeys dsk;
    SettleCheckout settle; // merchant, registered payee
    SettleCheckout settle2; // merchant2, registered payee
    SettleCheckout settle3; // merchant3, NOT a registered payee

    address owner;
    address funder;
    address rootKey;
    uint256 rootKeyKey;
    address childKey;
    uint256 childKeyKey;
    address grandKey;
    uint256 grandKeyKey;
    address merchant;
    uint256 merchantKey;
    address merchant2;
    uint256 merchant2Key;
    address merchant3;
    uint256 merchant3Key;
    address stranger;
    uint256 strangerKey;
    address relayer = makeAddr("relayer");

    uint256 rootId;
    uint256 childId;
    uint256 grandId;
    uint256 rootExpiry;

    uint256 constant ROOT_PER = 10e6;
    uint256 constant ROOT_TOTAL = 100e6;
    uint256 constant CHILD_PER = 4e6;
    uint256 constant CHILD_TOTAL = 40e6;
    uint256 constant GRAND_PER = 2e6;
    uint256 constant GRAND_TOTAL = 15e6;

    function setUp() public {
        owner = makeAddr("owner");
        funder = makeAddr("funder");
        (rootKey, rootKeyKey) = makeAddrAndKey("rootKey");
        (childKey, childKeyKey) = makeAddrAndKey("childKey");
        (grandKey, grandKeyKey) = makeAddrAndKey("grandKey");
        (merchant, merchantKey) = makeAddrAndKey("merchant");
        (merchant2, merchant2Key) = makeAddrAndKey("merchant2");
        (merchant3, merchant3Key) = makeAddrAndKey("merchant3");
        (stranger, strangerKey) = makeAddrAndKey("stranger");

        token = new MockUSD8();
        registry = new PayeeRegistry();
        gate = new PayeeIdentityGate(address(registry));
        dsk = new DelegatedSessionKeys(IERC20(address(token)), IPayeeGate(address(gate)));
        settle = new SettleCheckout(IERC20(address(token)), merchant);
        settle2 = new SettleCheckout(IERC20(address(token)), merchant2);
        settle3 = new SettleCheckout(IERC20(address(token)), merchant3);

        registry.register("merchant", "uri:merchant", merchant, address(settle));
        registry.register("merchant2", "uri:merchant2", merchant2, address(settle2));
        assertTrue(gate.isRegistered(merchant));
        assertFalse(gate.isRegistered(merchant3));

        token.mint(funder, 1000e6);
        vm.prank(funder);
        token.approve(address(dsk), 500e6);

        rootExpiry = block.timestamp + 1 days;
        vm.prank(owner);
        rootId = dsk.createSession(rootKey, funder, ROOT_PER, ROOT_TOTAL, rootExpiry, _sellers2(merchant, merchant2));
        vm.prank(rootKey);
        childId = dsk.delegateSession(childId0(), childKey, CHILD_PER, CHILD_TOTAL, rootExpiry, _sellers(merchant));
        vm.prank(childKey);
        grandId = dsk.delegateSession(childId, grandKey, GRAND_PER, GRAND_TOTAL, rootExpiry, _sellers(merchant));
    }

    function childId0() internal view returns (uint256) {
        return rootId; // readability shim for the setUp delegation chain
    }

    // ---------- helpers ----------

    function _sellers(address a) internal pure returns (address[] memory s) {
        s = new address[](1);
        s[0] = a;
    }

    function _sellers2(address a, address b) internal pure returns (address[] memory s) {
        s = new address[](2);
        s[0] = a;
        s[1] = b;
    }

    function _signIntent(uint256 pk, DelegatedSessionKeys.PaymentIntent memory intent)
        internal
        view
        returns (bytes memory)
    {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, dsk.intentHash(intent));
        return abi.encodePacked(r, s, v);
    }

    /// @dev Builds a fully valid payment under session `sid` and executes it
    ///      from the relayer, exactly as the live proof does.
    function _pay(
        uint256 sid,
        uint256 key,
        SettleCheckout st,
        uint256 mkey,
        bytes32 invoiceId,
        uint256 amount,
        uint256 nonce
    ) internal {
        SettleCheckout.Quote memory q = SettleCheckout.Quote({
            invoiceId: invoiceId, payer: address(dsk), amount: amount, expiry: block.timestamp + 1 hours
        });
        bytes memory merchantSig = QuoteSigning.signQuote(vm, mkey, st.DOMAIN_SEPARATOR(), q);
        DelegatedSessionKeys.PaymentIntent memory intent = DelegatedSessionKeys.PaymentIntent({
            sessionId: sid,
            settle: address(st),
            quoteHash: st.quoteHash(q),
            amount: amount,
            nonce: nonce,
            deadline: block.timestamp + 1 hours
        });
        vm.prank(relayer);
        dsk.executePayment(st, q, merchantSig, intent, _signIntent(key, intent));
    }

    /// @dev The same payment, expected to revert with `err`.
    function _payReverts(
        uint256 sid,
        uint256 key,
        SettleCheckout st,
        uint256 mkey,
        bytes32 invoiceId,
        uint256 amount,
        uint256 nonce,
        bytes memory err
    ) internal {
        SettleCheckout.Quote memory q = SettleCheckout.Quote({
            invoiceId: invoiceId, payer: address(dsk), amount: amount, expiry: block.timestamp + 1 hours
        });
        bytes memory merchantSig = QuoteSigning.signQuote(vm, mkey, st.DOMAIN_SEPARATOR(), q);
        DelegatedSessionKeys.PaymentIntent memory intent = DelegatedSessionKeys.PaymentIntent({
            sessionId: sid,
            settle: address(st),
            quoteHash: st.quoteHash(q),
            amount: amount,
            nonce: nonce,
            deadline: block.timestamp + 1 hours
        });
        bytes memory sig = _signIntent(key, intent);
        vm.expectRevert(err);
        dsk.executePayment(st, q, merchantSig, intent, sig);
    }

    // ---------- delegation: creation and narrowing ----------

    function test_delegate_childInheritsOwnerAndFunder() public view {
        DelegatedSessionKeys.Session memory c = dsk.sessionOf(childId);
        assertEq(c.owner, owner);
        assertEq(c.funder, funder);
        assertEq(c.parentId, rootId);
        assertEq(c.sessionKey, childKey);
        DelegatedSessionKeys.Session memory g = dsk.sessionOf(grandId);
        assertEq(g.parentId, childId);
        assertEq(g.owner, owner);
    }

    function test_delegate_byOwnerWorks() public {
        vm.prank(owner);
        uint256 id = dsk.delegateSession(rootId, stranger, 1e6, 5e6, rootExpiry, _sellers(merchant2));
        assertEq(dsk.sessionOf(id).sessionKey, stranger);
        assertTrue(dsk.isSellerApproved(id, merchant2));
    }

    function test_delegate_sellerOutsideParent_reverts() public {
        vm.prank(rootKey);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.SellerNotInParent.selector, rootId, merchant3));
        dsk.delegateSession(rootId, stranger, 1e6, 5e6, rootExpiry, _sellers(merchant3));
    }

    function test_delegate_perPaymentTooWide_reverts() public {
        vm.prank(rootKey);
        vm.expectRevert(
            abi.encodeWithSelector(DelegatedSessionKeys.PerPaymentCapTooWide.selector, ROOT_PER + 1, ROOT_PER)
        );
        dsk.delegateSession(rootId, stranger, ROOT_PER + 1, ROOT_PER + 1, rootExpiry, _sellers(merchant));
    }

    function test_delegate_totalTooWide_reverts() public {
        vm.prank(rootKey);
        vm.expectRevert(
            abi.encodeWithSelector(DelegatedSessionKeys.TotalCapTooWide.selector, ROOT_TOTAL + 1, ROOT_TOTAL)
        );
        dsk.delegateSession(rootId, stranger, 1e6, ROOT_TOTAL + 1, rootExpiry, _sellers(merchant));
    }

    function test_delegate_totalBoundByParentRemaining_reverts() public {
        // The root spends 70 of its 100 itself; only 30 remains for any child.
        for (uint256 i = 0; i < 7; i++) {
            _pay(rootId, rootKeyKey, settle, merchantKey, keccak256(abi.encode("root-spend", i)), ROOT_PER, i);
        }
        assertEq(dsk.remaining(rootId), 30e6);
        vm.prank(rootKey);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.TotalCapTooWide.selector, 31e6, 30e6));
        dsk.delegateSession(rootId, stranger, 1e6, 31e6, rootExpiry, _sellers(merchant));
        // Exactly the remaining figure is allowed.
        vm.prank(rootKey);
        uint256 id = dsk.delegateSession(rootId, stranger, 1e6, 30e6, rootExpiry, _sellers(merchant));
        assertEq(dsk.sessionOf(id).totalCap, 30e6);
    }

    function test_delegate_expiryTooLate_reverts() public {
        vm.prank(rootKey);
        vm.expectRevert(
            abi.encodeWithSelector(DelegatedSessionKeys.ExpiryTooLate.selector, rootExpiry + 1, rootExpiry)
        );
        dsk.delegateSession(rootId, stranger, 1e6, 5e6, rootExpiry + 1, _sellers(merchant));
    }

    function test_delegate_grandchildBoundByChild_reverts() public {
        // Wider than the child on the per payment cap.
        vm.prank(childKey);
        vm.expectRevert(
            abi.encodeWithSelector(DelegatedSessionKeys.PerPaymentCapTooWide.selector, CHILD_PER + 1, CHILD_PER)
        );
        dsk.delegateSession(childId, stranger, CHILD_PER + 1, CHILD_PER + 1, rootExpiry, _sellers(merchant));
        // Wider than the child's total.
        vm.prank(childKey);
        vm.expectRevert(
            abi.encodeWithSelector(DelegatedSessionKeys.TotalCapTooWide.selector, CHILD_TOTAL + 1, CHILD_TOTAL)
        );
        dsk.delegateSession(childId, stranger, 1e6, CHILD_TOTAL + 1, rootExpiry, _sellers(merchant));
    }

    function test_delegate_stranger_reverts() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.NotDelegator.selector, rootId, stranger));
        dsk.delegateSession(rootId, stranger, 1e6, 5e6, rootExpiry, _sellers(merchant));
    }

    function test_delegate_revokedOrExpiredParent_reverts() public {
        vm.prank(owner);
        uint256 shortRoot = dsk.createSession(
            rootKey, funder, 5e6, 20e6, block.timestamp + 1 hours, _sellers(merchant)
        );
        vm.prank(owner);
        dsk.revokeSession(shortRoot);
        vm.prank(rootKey);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.SessionRevokedError.selector, shortRoot));
        dsk.delegateSession(shortRoot, stranger, 1e6, 5e6, block.timestamp + 30 minutes, _sellers(merchant));

        vm.prank(owner);
        uint256 dyingRoot = dsk.createSession(
            rootKey, funder, 5e6, 20e6, block.timestamp + 1 hours, _sellers(merchant)
        );
        vm.warp(block.timestamp + 2 hours);
        vm.prank(rootKey);
        vm.expectRevert(
            abi.encodeWithSelector(
                DelegatedSessionKeys.SessionExpired.selector, dyingRoot, block.timestamp - 1 hours
            )
        );
        dsk.delegateSession(dyingRoot, stranger, 1e6, 5e6, block.timestamp + 30 minutes, _sellers(merchant));
    }

    // ---------- shared accounting ----------

    function test_descendantSpend_drawsDownEveryAncestor() public {
        _pay(childId, childKeyKey, settle, merchantKey, keccak256("c-1"), 3e6, 0);
        assertEq(dsk.sessionOf(childId).spent, 3e6);
        assertEq(dsk.sessionOf(rootId).spent, 3e6);
        assertEq(dsk.sessionOf(grandId).spent, 0);

        _pay(grandId, grandKeyKey, settle, merchantKey, keccak256("g-1"), 2e6, 0);
        assertEq(dsk.sessionOf(grandId).spent, 2e6);
        assertEq(dsk.sessionOf(childId).spent, 5e6);
        assertEq(dsk.sessionOf(rootId).spent, 5e6);
        assertEq(dsk.remaining(rootId), ROOT_TOTAL - 5e6);

        // The root's own payment does not touch the child's accounting.
        _pay(rootId, rootKeyKey, settle, merchantKey, keccak256("r-1"), 10e6, 0);
        assertEq(dsk.sessionOf(rootId).spent, 15e6);
        assertEq(dsk.sessionOf(childId).spent, 5e6);

        assertTrue(settle.isSettled(keccak256("c-1"), 3e6));
        assertTrue(settle.isSettled(keccak256("g-1"), 2e6));
        assertEq(token.balanceOf(address(dsk)), 0);
        assertEq(token.allowance(address(dsk), address(settle)), 0);
    }

    function test_rootTotalCap_bindsWholeSubtree() public {
        vm.prank(owner);
        uint256 r = dsk.createSession(rootKey, funder, 10e6, 12e6, rootExpiry, _sellers(merchant));
        vm.prank(rootKey);
        uint256 c = dsk.delegateSession(r, childKey, 10e6, 12e6, rootExpiry, _sellers(merchant));
        _pay(c, childKeyKey, settle, merchantKey, keccak256("bind-1"), 10e6, 0);
        _pay(c, childKeyKey, settle, merchantKey, keccak256("bind-2"), 2e6, 1);
        // The subtree has spent the root's whole 12; the next unit fits the
        // child's own caps but not the root's remaining zero.
        _payReverts(
            c,
            childKeyKey,
            settle,
            merchantKey,
            keccak256("bind-3"),
            1,
            2,
            abi.encodeWithSelector(DelegatedSessionKeys.TotalCapExceeded.selector, 1, 0)
        );
        // And the root itself is equally bound.
        _payReverts(
            r,
            rootKeyKey,
            settle,
            merchantKey,
            keccak256("bind-4"),
            1,
            0,
            abi.encodeWithSelector(DelegatedSessionKeys.TotalCapExceeded.selector, 1, 0)
        );
    }

    function test_childTotalCap_bindsBeforeRoot() public {
        // Child total is 40 while the root holds 100: the child's own cap
        // is the tighter total bound and refuses first.
        for (uint256 i = 0; i < 10; i++) {
            _pay(childId, childKeyKey, settle, merchantKey, keccak256(abi.encode("ct", i)), CHILD_PER, i);
        }
        assertEq(dsk.sessionOf(childId).spent, CHILD_TOTAL);
        _payReverts(
            childId,
            childKeyKey,
            settle,
            merchantKey,
            keccak256("ct-over"),
            1,
            10,
            abi.encodeWithSelector(DelegatedSessionKeys.TotalCapExceeded.selector, 1, 0)
        );
        assertEq(dsk.sessionOf(rootId).spent, CHILD_TOTAL); // root still has room, child does not
    }

    // ---------- live tightening ----------

    function test_tightenPerPaymentCap_blocksPreviouslyAllowedAmount() public {
        _pay(childId, childKeyKey, settle, merchantKey, keccak256("tp-1"), CHILD_PER, 0); // 4 was allowed
        vm.prank(owner);
        dsk.tightenPerPaymentCap(childId, 2e6);
        _payReverts(
            childId,
            childKeyKey,
            settle,
            merchantKey,
            keccak256("tp-2"),
            3e6,
            1,
            abi.encodeWithSelector(DelegatedSessionKeys.PerPaymentCapExceeded.selector, 3e6, 2e6)
        );
        _pay(childId, childKeyKey, settle, merchantKey, keccak256("tp-3"), 2e6, 1); // the new cap still pays
    }

    function test_tighten_wideningAttempts_revert() public {
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.WideningAttempt.selector, childId));
        dsk.tightenPerPaymentCap(childId, CHILD_PER + 1);

        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.WideningAttempt.selector, childId));
        dsk.tightenTotalCap(childId, CHILD_TOTAL + 1);

        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.WideningAttempt.selector, childId));
        dsk.tightenExpiry(childId, rootExpiry + 1);
    }

    function test_tightenTotalCap_belowSpent_reverts() public {
        _pay(childId, childKeyKey, settle, merchantKey, keccak256("tt-1"), 3e6, 0);
        _pay(grandId, grandKeyKey, settle, merchantKey, keccak256("tt-2"), 2e6, 0);
        // The child's subtree has spent 5 (3 of its own + 2 from the grandchild).
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.CapBelowSpent.selector, 4e6, 5e6));
        dsk.tightenTotalCap(childId, 4e6);
        // Exactly at spent is allowed and freezes the subtree at zero remaining.
        vm.prank(owner);
        dsk.tightenTotalCap(childId, 5e6);
        assertEq(dsk.remaining(childId), 0);
        _payReverts(
            grandId,
            grandKeyKey,
            settle,
            merchantKey,
            keccak256("tt-3"),
            1,
            1,
            abi.encodeWithSelector(DelegatedSessionKeys.TotalCapExceeded.selector, 1, 0)
        );
    }

    function test_tightenExpiry_shortensAndBinds() public {
        vm.prank(owner);
        dsk.tightenExpiry(childId, block.timestamp + 1 hours);
        vm.warp(block.timestamp + 2 hours);
        // The child is expired by its tightened expiry, the root is not.
        _payReverts(
            childId,
            childKeyKey,
            settle,
            merchantKey,
            keccak256("te-1"),
            1e6,
            0,
            abi.encodeWithSelector(
                DelegatedSessionKeys.SessionExpired.selector, childId, block.timestamp - 1 hours
            )
        );
        _pay(rootId, rootKeyKey, settle, merchantKey, keccak256("te-2"), 1e6, 0);
    }

    function test_tightenedAncestorPerPaymentCap_bindsDescendant() public {
        // At creation the root's cap (10) is above the grandchild's (2), so
        // only a live tightening can make the ancestor the tighter bound.
        vm.prank(owner);
        dsk.tightenPerPaymentCap(rootId, 1e6);
        _payReverts(
            grandId,
            grandKeyKey,
            settle,
            merchantKey,
            keccak256("ta-1"),
            2e6,
            0,
            abi.encodeWithSelector(DelegatedSessionKeys.PerPaymentCapExceeded.selector, 2e6, 1e6)
        );
        _pay(grandId, grandKeyKey, settle, merchantKey, keccak256("ta-2"), 1e6, 0); // inside every cap now
    }

    function test_ancestorExpiryTightened_bindsDescendant() public {
        // Tighten the root's expiry below the child's: the child is still
        // inside its own expiry when the ancestor's lapse refuses it.
        uint256 sooner = block.timestamp + 1 hours;
        vm.prank(owner);
        dsk.tightenExpiry(rootId, sooner);
        vm.warp(block.timestamp + 2 hours);
        _payReverts(
            childId,
            childKeyKey,
            settle,
            merchantKey,
            keccak256("ae-1"),
            1e6,
            0,
            abi.encodeWithSelector(DelegatedSessionKeys.AncestorExpired.selector, childId, rootId, sooner)
        );
    }

    function test_removeSeller_byParentKey_blocksPayment() public {
        vm.prank(rootKey); // the parent session's key manages the child
        dsk.removeSeller(childId, merchant);
        assertFalse(dsk.isSellerApproved(childId, merchant));
        _payReverts(
            childId,
            childKeyKey,
            settle,
            merchantKey,
            keccak256("rs-1"),
            1e6,
            0,
            abi.encodeWithSelector(DelegatedSessionKeys.SellerNotApproved.selector, merchant)
        );
    }

    function test_tighten_byStranger_reverts() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.NotSessionManager.selector, childId, stranger));
        dsk.tightenPerPaymentCap(childId, 1e6);
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.NotSessionManager.selector, childId, stranger));
        dsk.revokeSession(childId);
    }

    // ---------- revocation cascade ----------

    function test_revokeRoot_cascadesToWholeSubtree() public {
        _pay(childId, childKeyKey, settle, merchantKey, keccak256("rc-1"), 1e6, 0);
        vm.prank(owner);
        dsk.revokeSession(rootId);
        _payReverts(
            childId,
            childKeyKey,
            settle,
            merchantKey,
            keccak256("rc-2"),
            1e6,
            1,
            abi.encodeWithSelector(DelegatedSessionKeys.AncestorRevoked.selector, childId, rootId)
        );
        _payReverts(
            grandId,
            grandKeyKey,
            settle,
            merchantKey,
            keccak256("rc-3"),
            1e6,
            0,
            abi.encodeWithSelector(DelegatedSessionKeys.AncestorRevoked.selector, grandId, rootId)
        );
        _payReverts(
            rootId,
            rootKeyKey,
            settle,
            merchantKey,
            keccak256("rc-4"),
            1e6,
            0,
            abi.encodeWithSelector(DelegatedSessionKeys.SessionRevokedError.selector, rootId)
        );
    }

    function test_revokeChild_blocksGrandchildNotRoot() public {
        vm.prank(rootKey); // a parent key can revoke the child it delegated
        dsk.revokeSession(childId);
        _payReverts(
            grandId,
            grandKeyKey,
            settle,
            merchantKey,
            keccak256("rk-1"),
            1e6,
            0,
            abi.encodeWithSelector(DelegatedSessionKeys.AncestorRevoked.selector, grandId, childId)
        );
        _pay(rootId, rootKeyKey, settle, merchantKey, keccak256("rk-2"), 1e6, 0); // the root still pays
    }

    // ---------- v1 refusal classes, carried over ----------

    function test_v1_rootPaymentParity() public {
        uint256 funderBefore = token.balanceOf(funder);
        _pay(rootId, rootKeyKey, settle, merchantKey, keccak256("v1-1"), 3e6, 0);
        assertTrue(settle.isSettled(keccak256("v1-1"), 3e6));
        assertEq(token.balanceOf(funder), funderBefore - 3e6);
        assertEq(dsk.sessionOf(rootId).nonce, 1);
    }

    function test_v1_sellerNotRegistered_refused() public {
        // A root may list any seller at creation; the gate still fails
        // closed on the unregistered merchant3 at payment time.
        vm.prank(owner);
        uint256 r = dsk.createSession(rootKey, funder, 5e6, 20e6, rootExpiry, _sellers(merchant3));
        _payReverts(
            r,
            rootKeyKey,
            settle3,
            merchant3Key,
            keccak256("v1-nr"),
            1e6,
            0,
            abi.encodeWithSelector(DelegatedSessionKeys.SellerNotRegistered.selector, merchant3)
        );
    }

    function test_v1_sellerNotOnChildList_refused() public {
        // merchant2 is on the root's list and registered, but the child
        // never held it: the child's own list refuses.
        _payReverts(
            childId,
            childKeyKey,
            settle2,
            merchant2Key,
            keccak256("v1-na"),
            1e6,
            0,
            abi.encodeWithSelector(DelegatedSessionKeys.SellerNotApproved.selector, merchant2)
        );
    }

    function test_v1_expiredOwnSession_refused() public {
        vm.prank(owner);
        uint256 r = dsk.createSession(rootKey, funder, 5e6, 20e6, block.timestamp + 1 hours, _sellers(merchant));
        vm.warp(block.timestamp + 2 hours);
        _payReverts(
            r,
            rootKeyKey,
            settle,
            merchantKey,
            keccak256("v1-exp"),
            1e6,
            0,
            abi.encodeWithSelector(
                DelegatedSessionKeys.SessionExpired.selector, r, block.timestamp - 1 hours
            )
        );
    }

    function test_v1_wrongSignerAndReplay_refused() public {
        // Wrong signer on the child.
        SettleCheckout.Quote memory q = SettleCheckout.Quote({
            invoiceId: keccak256("v1-ws"), payer: address(dsk), amount: 1e6, expiry: block.timestamp + 1 hours
        });
        bytes memory merchantSig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        DelegatedSessionKeys.PaymentIntent memory intent = DelegatedSessionKeys.PaymentIntent({
            sessionId: childId,
            settle: address(settle),
            quoteHash: settle.quoteHash(q),
            amount: 1e6,
            nonce: 0,
            deadline: block.timestamp + 1 hours
        });
        bytes memory strangerSig = _signIntent(strangerKey, intent);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.InvalidSessionSignature.selector));
        dsk.executePayment(settle, q, merchantSig, intent, strangerSig);

        // A genuine child payment, then the same intent replayed.
        _pay(childId, childKeyKey, settle, merchantKey, keccak256("v1-rp"), 1e6, 0);
        SettleCheckout.Quote memory q2 = SettleCheckout.Quote({
            invoiceId: keccak256("v1-rp"), payer: address(dsk), amount: 1e6, expiry: block.timestamp + 1 hours
        });
        bytes memory merchantSig2 = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q2);
        DelegatedSessionKeys.PaymentIntent memory intent2 = DelegatedSessionKeys.PaymentIntent({
            sessionId: childId,
            settle: address(settle),
            quoteHash: settle.quoteHash(q2),
            amount: 1e6,
            nonce: 0,
            deadline: block.timestamp + 1 hours
        });
        bytes memory replaySig = _signIntent(childKeyKey, intent2);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.BadNonce.selector, 1, 0));
        dsk.executePayment(settle, q2, merchantSig2, intent2, replaySig);
    }

    function test_v1_createValidation() public {
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.InvalidCaps.selector));
        dsk.createSession(rootKey, funder, 3e6, 2e6, rootExpiry, _sellers(merchant));
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.InvalidExpiry.selector));
        dsk.createSession(rootKey, funder, 1e6, 2e6, block.timestamp - 1, _sellers(merchant));
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(DelegatedSessionKeys.NotSessionOwner.selector, rootId, stranger));
        dsk.addSeller(rootId, merchant2);
    }
}
