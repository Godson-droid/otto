// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PayeeRegistry} from "../src/PayeeRegistry.sol";
import {PayeeIdentityGate, IPayeeIdentityLookup} from "../src/PayeeIdentityGate.sol";

/// @notice A registry whose reads always revert: the gate must fail closed.
contract RevertingLookup is IPayeeIdentityLookup {
    function payeeIdOfWallet(address) external pure returns (uint256) {
        revert("registry unreadable");
    }

    function getPayeeWallet(uint256) external pure returns (address) {
        revert("registry unreadable");
    }
}

/// @notice A registry whose two reads disagree: id 1 exists for every wallet,
///         but its wallet read names somebody else. The gate must fail closed.
contract DisagreeingLookup is IPayeeIdentityLookup {
    address public immutable other;

    constructor(address other_) {
        other = other_;
    }

    function payeeIdOfWallet(address) external pure returns (uint256) {
        return 1;
    }

    function getPayeeWallet(uint256) external view returns (address) {
        return other;
    }
}

/// @notice Unit tests for PayeeIdentityGate. The positive path proves a
///         registered payee reads true and everyone else false; the fail
///         closed suite proves the gate answers false, and never reverts,
///         when the registry behind it is missing, reverting or inconsistent.
contract PayeeIdentityGateTest is Test {
    PayeeRegistry registry;
    PayeeIdentityGate gate;

    address owner = makeAddr("owner");
    address merchant = makeAddr("merchant");
    address stranger = makeAddr("stranger");
    address settle = makeAddr("settleCheckout");

    function setUp() public {
        registry = new PayeeRegistry();
        vm.prank(owner);
        gate = new PayeeIdentityGate(address(registry));
        vm.prank(owner);
        registry.register("merchant1", "https://example.invalid/payees/merchant1.json", merchant, settle);
    }

    function testRegisteredPayeeReadsTrue() public view {
        assertTrue(gate.isRegistered(merchant));
    }

    function testUnregisteredAddressReadsFalse() public view {
        assertFalse(gate.isRegistered(stranger));
        assertFalse(gate.isRegistered(address(0)));
    }

    function testGateFollowsWalletMoves() public {
        address moved = makeAddr("movedMerchant");
        vm.prank(owner);
        registry.setPayeeWallet(1, moved);
        assertFalse(gate.isRegistered(merchant));
        assertTrue(gate.isRegistered(moved));
    }

    function testRevertingRegistryFailsClosed() public {
        PayeeIdentityGate broken = new PayeeIdentityGate(address(new RevertingLookup()));
        assertFalse(broken.isRegistered(merchant));
    }

    function testDisagreeingRegistryFailsClosed() public {
        PayeeIdentityGate disagreeing = new PayeeIdentityGate(address(new DisagreeingLookup(stranger)));
        assertFalse(disagreeing.isRegistered(merchant));
    }

    function testNonContractRegistryFailsClosed() public {
        PayeeIdentityGate noCode = new PayeeIdentityGate(stranger);
        assertFalse(noCode.isRegistered(merchant));
    }

    function testSetRegistryRepointsTheGate() public {
        PayeeRegistry fresh = new PayeeRegistry();
        vm.prank(owner);
        gate.setRegistry(address(fresh));
        // The payee is not in the fresh registry, so the gate now says false...
        assertFalse(gate.isRegistered(merchant));
        // ...until the payee registers there, with no caller change in between.
        vm.prank(owner);
        fresh.register("merchant1", "https://example.invalid/payees/merchant1.json", merchant, settle);
        assertTrue(gate.isRegistered(merchant));
    }

    function testSetRegistryByNonOwnerReverts() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(PayeeIdentityGate.NotGateOwner.selector, stranger));
        gate.setRegistry(address(registry));
    }

    function testSetRegistryToZeroReverts() public {
        vm.prank(owner);
        vm.expectRevert(PayeeIdentityGate.ZeroAddress.selector);
        gate.setRegistry(address(0));
    }

    function testConstructorRejectsZeroRegistry() public {
        vm.expectRevert(PayeeIdentityGate.ZeroAddress.selector);
        new PayeeIdentityGate(address(0));
    }

    function testTransferOwnershipMovesRepointRights() public {
        address newOwner = makeAddr("newOwner");
        vm.prank(owner);
        gate.transferOwnership(newOwner);
        assertEq(gate.owner(), newOwner);
        vm.prank(newOwner);
        gate.setRegistry(address(registry));
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(PayeeIdentityGate.NotGateOwner.selector, owner));
        gate.setRegistry(address(registry));
    }
}
