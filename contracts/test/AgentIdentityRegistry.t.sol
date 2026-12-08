// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {AgentIdentityRegistry} from "../src/AgentIdentityRegistry.sol";

/// @notice Unit tests for the agent identity registry. Registration, ownership,
///         wallet resolution, metadata and the budget link are each proven on
///         the positive path, and every guard is proven to bite on its own:
///         unregistered lookups, edits by a non owner, and a wallet trying to
///         hold a second identity.
contract AgentIdentityRegistryTest is Test {
    AgentIdentityRegistry registry;

    address owner = makeAddr("owner");
    address owner2 = makeAddr("owner2");
    address agent = makeAddr("agent");
    address agent2 = makeAddr("agent2");
    address stranger = makeAddr("stranger");
    address budgets = makeAddr("agentBudget");
    address budgets2 = makeAddr("agentBudget2");

    string constant NAME = "agent1";
    string constant URI = "https://example.invalid/agents/agent1.json";

    function setUp() public {
        registry = new AgentIdentityRegistry();
    }

    function _register() internal returns (uint256 id) {
        vm.prank(owner);
        id = registry.register(NAME, URI, agent, budgets);
    }

    // --- Registration and reads -------------------------------------------------

    function testRegisterMintsFirstIdToCaller() public {
        uint256 id = _register();
        assertEq(id, 1);
        assertEq(registry.ownerOf(id), owner);
        assertEq(registry.balanceOf(owner), 1);
        assertEq(registry.nextAgentId(), 2);
    }

    function testRegisterStoresTheWholeRecord() public {
        uint256 id = _register();
        (address o, address wallet, address budgetContract, string memory name, string memory uri) =
            registry.identityOf(id);
        assertEq(o, owner);
        assertEq(wallet, agent);
        assertEq(budgetContract, budgets);
        assertEq(name, NAME);
        assertEq(uri, URI);
    }

    function testIdsIncrementAcrossRegistrations() public {
        uint256 first = _register();
        vm.prank(owner2);
        uint256 second = registry.register("agent2", URI, agent2, budgets);
        assertEq(first, 1);
        assertEq(second, 2);
        assertEq(registry.ownerOf(second), owner2);
        assertEq(registry.balanceOf(owner), 1);
        assertEq(registry.balanceOf(owner2), 1);
    }

    function testGetAgentWalletReturnsTheAgentWallet() public {
        uint256 id = _register();
        assertEq(registry.getAgentWallet(id), agent);
    }

    function testZeroWalletRegistersTheCallerAsAgent() public {
        vm.prank(owner);
        uint256 id = registry.register(NAME, URI, address(0), budgets);
        assertEq(registry.getAgentWallet(id), owner);
        assertEq(registry.agentIdOfWallet(owner), id);
    }

    function testTokenUriReturnsTheMetadataUri() public {
        uint256 id = _register();
        assertEq(registry.tokenURI(id), URI);
    }

    function testNameOfReturnsTheStoredName() public {
        uint256 id = _register();
        assertEq(registry.nameOf(id), NAME);
    }

    function testBudgetContractOfReturnsTheLink() public {
        uint256 id = _register();
        assertEq(registry.budgetContractOf(id), budgets);
    }

    function testAgentIdOfWalletResolvesAndMissesCleanly() public {
        uint256 id = _register();
        assertEq(registry.agentIdOfWallet(agent), id);
        assertEq(registry.agentIdOfWallet(stranger), 0);
    }

    // --- Owner edits --------------------------------------------------------------

    function testSetAgentWalletMovesTheResolution() public {
        uint256 id = _register();
        vm.prank(owner);
        registry.setAgentWallet(id, agent2);
        assertEq(registry.getAgentWallet(id), agent2);
        assertEq(registry.agentIdOfWallet(agent2), id);
        assertEq(registry.agentIdOfWallet(agent), 0);
    }

    function testSetAgentUriReplacesTheMetadata() public {
        uint256 id = _register();
        vm.prank(owner);
        registry.setAgentURI(id, "https://example.invalid/agents/moved.json");
        assertEq(registry.tokenURI(id), "https://example.invalid/agents/moved.json");
    }

    function testSetBudgetContractRelinks() public {
        uint256 id = _register();
        vm.prank(owner);
        registry.setBudgetContract(id, budgets2);
        assertEq(registry.budgetContractOf(id), budgets2);
    }

    function testTransferFromMovesOwnershipAndEditRights() public {
        uint256 id = _register();
        vm.prank(owner);
        registry.transferFrom(owner, owner2, id);
        assertEq(registry.ownerOf(id), owner2);
        assertEq(registry.balanceOf(owner), 0);
        assertEq(registry.balanceOf(owner2), 1);
        // The new owner can edit; the old owner no longer can.
        vm.prank(owner2);
        registry.setAgentURI(id, "https://example.invalid/agents/new-owner.json");
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.NotAgentOwner.selector, id, owner));
        registry.setAgentURI(id, "https://example.invalid/agents/old-owner.json");
    }

    // --- Failure cases --------------------------------------------------------------

    function testUnregisteredLookupsRevert() public {
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.AgentNotFound.selector, 99));
        registry.ownerOf(99);
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.AgentNotFound.selector, 99));
        registry.getAgentWallet(99);
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.AgentNotFound.selector, 99));
        registry.tokenURI(99);
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.AgentNotFound.selector, 99));
        registry.nameOf(99);
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.AgentNotFound.selector, 99));
        registry.budgetContractOf(99);
    }

    function testNonOwnerEditsRevert() public {
        uint256 id = _register();
        vm.startPrank(stranger);
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.NotAgentOwner.selector, id, stranger));
        registry.setAgentWallet(id, stranger);
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.NotAgentOwner.selector, id, stranger));
        registry.setAgentURI(id, "https://example.invalid/agents/hijack.json");
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.NotAgentOwner.selector, id, stranger));
        registry.setBudgetContract(id, stranger);
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.NotAgentOwner.selector, id, stranger));
        registry.transferFrom(owner, stranger, id);
        vm.stopPrank();
    }

    function testSecondIdentityForTheSameWalletReverts() public {
        _register();
        vm.prank(owner2);
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.WalletAlreadyRegistered.selector, agent));
        registry.register("agent1-again", URI, agent, budgets);
    }

    function testSetAgentWalletToATakenWalletReverts() public {
        _register();
        vm.prank(owner2);
        uint256 other = registry.register("agent2", URI, agent2, budgets);
        vm.prank(owner2);
        vm.expectRevert(abi.encodeWithSelector(AgentIdentityRegistry.WalletAlreadyRegistered.selector, agent));
        registry.setAgentWallet(other, agent);
    }

    function testRegisterWithEmptyNameReverts() public {
        vm.prank(owner);
        vm.expectRevert(AgentIdentityRegistry.EmptyName.selector);
        registry.register("", URI, agent, budgets);
    }

    function testSetAgentWalletToZeroReverts() public {
        uint256 id = _register();
        vm.prank(owner);
        vm.expectRevert(AgentIdentityRegistry.ZeroAddress.selector);
        registry.setAgentWallet(id, address(0));
    }

    function testBalanceOfZeroAddressReverts() public {
        vm.expectRevert(AgentIdentityRegistry.ZeroAddress.selector);
        registry.balanceOf(address(0));
    }
}
