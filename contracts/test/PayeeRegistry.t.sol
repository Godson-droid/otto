// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PayeeRegistry} from "../src/PayeeRegistry.sol";

/// @notice Unit tests for the payee identity registry, the companion to the
///         agent registry in the same shape: registration, ownership, wallet
///         resolution, metadata and the settle contract link on the positive
///         path, and every guard biting on its own in the negative suite.
contract PayeeRegistryTest is Test {
    PayeeRegistry registry;

    address owner = makeAddr("owner");
    address owner2 = makeAddr("owner2");
    address merchant = makeAddr("merchant");
    address merchant2 = makeAddr("merchant2");
    address stranger = makeAddr("stranger");
    address settle = makeAddr("settleCheckout");
    address settle2 = makeAddr("settleCheckout2");

    string constant NAME = "merchant1";
    string constant URI = "https://example.invalid/payees/merchant1.json";

    function setUp() public {
        registry = new PayeeRegistry();
    }

    function _register() internal returns (uint256 id) {
        vm.prank(owner);
        id = registry.register(NAME, URI, merchant, settle);
    }

    // --- Registration and reads -------------------------------------------------

    function testRegisterMintsFirstIdToCaller() public {
        uint256 id = _register();
        assertEq(id, 1);
        assertEq(registry.ownerOf(id), owner);
        assertEq(registry.balanceOf(owner), 1);
        assertEq(registry.nextPayeeId(), 2);
    }

    function testRegisterStoresTheWholeRecord() public {
        uint256 id = _register();
        (address o, address wallet, address settleContract, string memory name, string memory uri) =
            registry.identityOf(id);
        assertEq(o, owner);
        assertEq(wallet, merchant);
        assertEq(settleContract, settle);
        assertEq(name, NAME);
        assertEq(uri, URI);
    }

    function testGetPayeeWalletReturnsTheMerchantWallet() public {
        uint256 id = _register();
        assertEq(registry.getPayeeWallet(id), merchant);
    }

    function testZeroWalletRegistersTheCallerAsPayee() public {
        vm.prank(owner);
        uint256 id = registry.register(NAME, URI, address(0), settle);
        assertEq(registry.getPayeeWallet(id), owner);
        assertEq(registry.payeeIdOfWallet(owner), id);
    }

    function testTokenUriAndNameReads() public {
        uint256 id = _register();
        assertEq(registry.tokenURI(id), URI);
        assertEq(registry.nameOf(id), NAME);
    }

    function testSettleContractOfReturnsTheLink() public {
        uint256 id = _register();
        assertEq(registry.settleContractOf(id), settle);
    }

    function testPayeeIdOfWalletResolvesAndMissesCleanly() public {
        uint256 id = _register();
        assertEq(registry.payeeIdOfWallet(merchant), id);
        assertEq(registry.payeeIdOfWallet(stranger), 0);
    }

    // --- Owner edits --------------------------------------------------------------

    function testSetPayeeWalletMovesTheResolution() public {
        uint256 id = _register();
        vm.prank(owner);
        registry.setPayeeWallet(id, merchant2);
        assertEq(registry.getPayeeWallet(id), merchant2);
        assertEq(registry.payeeIdOfWallet(merchant2), id);
        assertEq(registry.payeeIdOfWallet(merchant), 0);
    }

    function testSetPayeeUriAndSettleContract() public {
        uint256 id = _register();
        vm.prank(owner);
        registry.setPayeeURI(id, "https://example.invalid/payees/moved.json");
        assertEq(registry.tokenURI(id), "https://example.invalid/payees/moved.json");
        vm.prank(owner);
        registry.setSettleContract(id, settle2);
        assertEq(registry.settleContractOf(id), settle2);
    }

    function testTransferFromMovesOwnershipAndEditRights() public {
        uint256 id = _register();
        vm.prank(owner);
        registry.transferFrom(owner, owner2, id);
        assertEq(registry.ownerOf(id), owner2);
        vm.prank(owner2);
        registry.setPayeeURI(id, "https://example.invalid/payees/new-owner.json");
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(PayeeRegistry.NotPayeeOwner.selector, id, owner));
        registry.setPayeeURI(id, "https://example.invalid/payees/old-owner.json");
    }

    // --- Failure cases --------------------------------------------------------------

    function testUnregisteredLookupsRevert() public {
        vm.expectRevert(abi.encodeWithSelector(PayeeRegistry.PayeeNotFound.selector, 99));
        registry.ownerOf(99);
        vm.expectRevert(abi.encodeWithSelector(PayeeRegistry.PayeeNotFound.selector, 99));
        registry.getPayeeWallet(99);
        vm.expectRevert(abi.encodeWithSelector(PayeeRegistry.PayeeNotFound.selector, 99));
        registry.tokenURI(99);
        vm.expectRevert(abi.encodeWithSelector(PayeeRegistry.PayeeNotFound.selector, 99));
        registry.settleContractOf(99);
    }

    function testNonOwnerEditsRevert() public {
        uint256 id = _register();
        vm.startPrank(stranger);
        vm.expectRevert(abi.encodeWithSelector(PayeeRegistry.NotPayeeOwner.selector, id, stranger));
        registry.setPayeeWallet(id, stranger);
        vm.expectRevert(abi.encodeWithSelector(PayeeRegistry.NotPayeeOwner.selector, id, stranger));
        registry.setPayeeURI(id, "https://example.invalid/payees/hijack.json");
        vm.expectRevert(abi.encodeWithSelector(PayeeRegistry.NotPayeeOwner.selector, id, stranger));
        registry.setSettleContract(id, stranger);
        vm.expectRevert(abi.encodeWithSelector(PayeeRegistry.NotPayeeOwner.selector, id, stranger));
        registry.transferFrom(owner, stranger, id);
        vm.stopPrank();
    }

    function testSecondIdentityForTheSameWalletReverts() public {
        _register();
        vm.prank(owner2);
        vm.expectRevert(abi.encodeWithSelector(PayeeRegistry.WalletAlreadyRegistered.selector, merchant));
        registry.register("merchant1-again", URI, merchant, settle);
    }

    function testRegisterWithEmptyNameReverts() public {
        vm.prank(owner);
        vm.expectRevert(PayeeRegistry.EmptyName.selector);
        registry.register("", URI, merchant, settle);
    }

    function testSetPayeeWalletToZeroReverts() public {
        uint256 id = _register();
        vm.prank(owner);
        vm.expectRevert(PayeeRegistry.ZeroAddress.selector);
        registry.setPayeeWallet(id, address(0));
    }
}
