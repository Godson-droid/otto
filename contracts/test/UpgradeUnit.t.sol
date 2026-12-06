// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {AgentBudget} from "../src/AgentBudget.sol";
import {SettleCheckout} from "../src/SettleCheckout.sol";
import {MockUSD8} from "../src/mocks/MockUSD8.sol";
import {Signing} from "./Signing.sol";
import {QuoteSigning} from "./QuoteSigning.sol";

/// @notice Additional unit tests added in the December upgrade round. Each one
///         covers a behaviour the original 55 test suite did not: token binding
///         between the two contracts, multi payee budgets at creation, empty
///         allowlists, view function behaviour on unknown budgets, allowlist
///         lifecycle reads, exact remaining accounting, empty settlement
///         records, quote hash field binding, and the exact expiry boundary.
contract UpgradeUnitTest is Test {
    MockUSD8 token;
    MockUSD8 otherToken;
    SettleCheckout settle;
    SettleCheckout settle2;
    SettleCheckout settleWrongToken;
    AgentBudget budgets;

    address owner = makeAddr("up-owner");
    address agent;
    uint256 agentKey;
    address merchant;
    uint256 merchantKey;
    address merchant2;
    uint256 merchant2Key;
    address relayer = makeAddr("up-relayer");

    uint256 constant TOTAL_CAP = 20e6;
    uint256 constant PER_PAYMENT_CAP = 4e6;

    function setUp() public {
        (agent, agentKey) = makeAddrAndKey("up-agent");
        (merchant, merchantKey) = makeAddrAndKey("up-merchant");
        (merchant2, merchant2Key) = makeAddrAndKey("up-merchant2");
        token = new MockUSD8();
        otherToken = new MockUSD8();
        settle = new SettleCheckout(IERC20(address(token)), merchant);
        settle2 = new SettleCheckout(IERC20(address(token)), merchant2);
        settleWrongToken = new SettleCheckout(IERC20(address(otherToken)), merchant);
        budgets = new AgentBudget(IERC20(address(token)));
        token.mint(agent, 100e6);
    }

    function _payees(address a) internal pure returns (address[] memory p) {
        p = new address[](1);
        p[0] = a;
    }

    function _create(uint256 total, uint256 perPay, address[] memory payees) internal returns (uint256 id) {
        vm.prank(owner);
        id = budgets.createBudget(agent, total, perPay, block.timestamp + 1 days, payees);
    }

    function _execute(uint256 id, SettleCheckout sc, uint256 mKey, bytes32 invoiceId, uint256 amount)
        internal
    {
        SettleCheckout.Quote memory q = SettleCheckout.Quote({
            invoiceId: invoiceId,
            payer: agent,
            amount: amount,
            expiry: block.timestamp + 1 hours
        });
        bytes memory sig = QuoteSigning.signQuote(vm, mKey, sc.DOMAIN_SEPARATOR(), q);
        Signing.Auth memory a = Signing.Auth({
            from: agent,
            to: address(sc),
            value: amount,
            validAfter: 0,
            validBefore: q.expiry,
            nonce: sc.authorizationNonce(q)
        });
        (uint8 v, bytes32 r, bytes32 s) = Signing.signReceive(vm, agentKey, token.DOMAIN_SEPARATOR(), a);
        vm.prank(relayer);
        budgets.executePayment(id, sc, q, sig, 0, q.expiry, v, r, s);
    }

    function test_executePayment_wrongTokenSettle_reverts() public {
        uint256 id = _create(TOTAL_CAP, PER_PAYMENT_CAP, _payees(merchant));
        SettleCheckout.Quote memory q = SettleCheckout.Quote({
            invoiceId: keccak256("up-wrong-token"),
            payer: agent,
            amount: 1e6,
            expiry: block.timestamp + 1 hours
        });
        bytes memory sig = QuoteSigning.signQuote(vm, merchantKey, settleWrongToken.DOMAIN_SEPARATOR(), q);
        Signing.Auth memory a = Signing.Auth({
            from: agent,
            to: address(settleWrongToken),
            value: 1e6,
            validAfter: 0,
            validBefore: q.expiry,
            nonce: settleWrongToken.authorizationNonce(q)
        });
        (uint8 v, bytes32 r, bytes32 s) = Signing.signReceive(vm, agentKey, token.DOMAIN_SEPARATOR(), a);
        vm.prank(relayer);
        vm.expectRevert(abi.encodeWithSelector(AgentBudget.WrongToken.selector, address(otherToken)));
        budgets.executePayment(id, settleWrongToken, q, sig, 0, q.expiry, v, r, s);
    }

    function test_createBudget_twoPayeesAtCreation_bothCanBePaid() public {
        address[] memory payees = new address[](2);
        payees[0] = merchant;
        payees[1] = merchant2;
        uint256 id = _create(TOTAL_CAP, PER_PAYMENT_CAP, payees);
        _execute(id, settle, merchantKey, keccak256("up-two-payees-1"), 1e6);
        _execute(id, settle2, merchant2Key, keccak256("up-two-payees-2"), 2e6);
        assertEq(token.balanceOf(merchant), 1e6);
        assertEq(token.balanceOf(merchant2), 2e6);
        assertEq(budgets.budgetOf(id).spent, 3e6);
    }

    function test_createBudget_emptyPayeeList_blocksAllPayments() public {
        uint256 id = _create(TOTAL_CAP, PER_PAYMENT_CAP, new address[](0));
        SettleCheckout.Quote memory q = SettleCheckout.Quote({
            invoiceId: keccak256("up-empty-list"),
            payer: agent,
            amount: 1e6,
            expiry: block.timestamp + 1 hours
        });
        bytes memory sig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        Signing.Auth memory a = Signing.Auth({
            from: agent,
            to: address(settle),
            value: 1e6,
            validAfter: 0,
            validBefore: q.expiry,
            nonce: settle.authorizationNonce(q)
        });
        (uint8 v, bytes32 r, bytes32 s) = Signing.signReceive(vm, agentKey, token.DOMAIN_SEPARATOR(), a);
        vm.prank(relayer);
        vm.expectRevert(abi.encodeWithSelector(AgentBudget.PayeeNotAllowed.selector, merchant));
        budgets.executePayment(id, settle, q, sig, 0, q.expiry, v, r, s);
    }

    function test_budgetViews_unknownId_reverts() public {
        vm.expectRevert(abi.encodeWithSelector(AgentBudget.BudgetNotFound.selector, 999));
        budgets.budgetOf(999);
        vm.expectRevert(abi.encodeWithSelector(AgentBudget.BudgetNotFound.selector, 999));
        budgets.remaining(999);
        vm.expectRevert(abi.encodeWithSelector(AgentBudget.BudgetNotFound.selector, 0));
        budgets.budgetOf(0);
    }

    function test_isPayeeAllowed_lifecycle() public {
        uint256 id = _create(TOTAL_CAP, PER_PAYMENT_CAP, _payees(merchant));
        assertTrue(budgets.isPayeeAllowed(id, merchant));
        assertFalse(budgets.isPayeeAllowed(id, merchant2));
        vm.prank(owner);
        budgets.addPayee(id, merchant2);
        assertTrue(budgets.isPayeeAllowed(id, merchant2));
        vm.prank(owner);
        budgets.removePayee(id, merchant);
        assertFalse(budgets.isPayeeAllowed(id, merchant));
    }

    function test_remaining_tracksSpendExactly() public {
        uint256 id = _create(TOTAL_CAP, PER_PAYMENT_CAP, _payees(merchant));
        assertEq(budgets.remaining(id), TOTAL_CAP);
        _execute(id, settle, merchantKey, keccak256("up-remaining-1"), 1_500_000);
        assertEq(budgets.remaining(id), TOTAL_CAP - 1_500_000);
        _execute(id, settle, merchantKey, keccak256("up-remaining-2"), 2_500_000);
        assertEq(budgets.remaining(id), TOTAL_CAP - 4_000_000);
        assertEq(budgets.budgetOf(id).spent, 4_000_000);
    }

    function test_settlementOf_unsettledInvoice_isEmpty() public view {
        SettleCheckout.Settlement memory st = settle.settlementOf(keccak256("up-never-settled"));
        assertEq(st.payer, address(0));
        assertEq(st.amount, 0);
        assertEq(st.paidAt, 0);
        assertEq(st.quoteHash, bytes32(0));
    }

    function test_quoteHash_bindsEveryField() public view {
        SettleCheckout.Quote memory base = SettleCheckout.Quote({
            invoiceId: keccak256("up-hash"),
            payer: agent,
            amount: 1e6,
            expiry: block.timestamp + 1 hours
        });
        bytes32 h = settle.quoteHash(base);
        SettleCheckout.Quote memory byInvoice = base;
        byInvoice.invoiceId = keccak256("up-hash-other");
        assertTrue(settle.quoteHash(byInvoice) != h);
        SettleCheckout.Quote memory byPayer = base;
        byPayer.payer = merchant;
        assertTrue(settle.quoteHash(byPayer) != h);
        SettleCheckout.Quote memory byAmount = base;
        byAmount.amount = 1e6 + 1;
        assertTrue(settle.quoteHash(byAmount) != h);
        SettleCheckout.Quote memory byExpiry = base;
        byExpiry.expiry = base.expiry + 1;
        assertTrue(settle.quoteHash(byExpiry) != h);
    }

    function test_pay_atExactQuoteExpiry_reverts() public {
        uint256 expiry = block.timestamp + 1 hours;
        SettleCheckout.Quote memory q = SettleCheckout.Quote({
            invoiceId: keccak256("up-exact-expiry"),
            payer: agent,
            amount: 1e6,
            expiry: expiry
        });
        bytes memory sig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        vm.prank(agent);
        token.approve(address(settle), 1e6);
        vm.warp(expiry);
        vm.prank(agent);
        vm.expectRevert(abi.encodeWithSelector(SettleCheckout.QuoteExpired.selector, q.invoiceId, expiry));
        settle.pay(q, sig);
    }

    function test_executePayment_budgetIdZero_reverts() public {
        SettleCheckout.Quote memory q = SettleCheckout.Quote({
            invoiceId: keccak256("up-budget-zero"),
            payer: agent,
            amount: 1e6,
            expiry: block.timestamp + 1 hours
        });
        bytes memory sig = QuoteSigning.signQuote(vm, merchantKey, settle.DOMAIN_SEPARATOR(), q);
        Signing.Auth memory a = Signing.Auth({
            from: agent,
            to: address(settle),
            value: 1e6,
            validAfter: 0,
            validBefore: q.expiry,
            nonce: settle.authorizationNonce(q)
        });
        (uint8 v, bytes32 r, bytes32 s) = Signing.signReceive(vm, agentKey, token.DOMAIN_SEPARATOR(), a);
        vm.prank(relayer);
        vm.expectRevert(abi.encodeWithSelector(AgentBudget.BudgetNotFound.selector, 0));
        budgets.executePayment(0, settle, q, sig, 0, q.expiry, v, r, s);
    }
}
