// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import {OttoSmartAccount, PackedUserOperation, IEntryPoint4337} from "../src/OttoSmartAccount.sol";
import {MockUSD8} from "../src/mocks/MockUSD8.sol";

/// @notice Unit tests for the minimal ERC-4337 account. Validation is
///         exercised directly with crafted operation hashes (the live
///         bundler run is the integration proof); execution guards and the
///         prefund payment are covered here.
contract OttoSmartAccountTest is Test {
    OttoSmartAccount account;
    MockUSD8 token;
    address entryPoint = makeAddr("entryPoint");
    address owner;
    uint256 ownerKey;
    address stranger;
    uint256 strangerKey;

    function setUp() public {
        (owner, ownerKey) = makeAddrAndKey("owner");
        (stranger, strangerKey) = makeAddrAndKey("stranger");
        token = new MockUSD8();
        account = new OttoSmartAccount(IEntryPoint4337(entryPoint), owner);
        token.mint(address(account), 50e6);
        vm.deal(address(account), 1 ether);
    }

    function _op(bytes memory signature) internal view returns (PackedUserOperation memory) {
        return PackedUserOperation({
            sender: address(account),
            nonce: 0,
            initCode: "",
            callData: "",
            accountGasLimits: bytes32(0),
            preVerificationGas: 0,
            gasFees: bytes32(0),
            paymasterAndData: "",
            signature: signature
        });
    }

    function _sign(uint256 pk, bytes32 userOpHash) internal pure returns (bytes memory) {
        bytes32 digest = MessageHashUtils.toEthSignedMessageHash(userOpHash);
        (uint8 v, bytes32 r, bytes32 s) = vm_sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    // vm.sign through a helper so the cheatcode call is not inlined oddly.
    function vm_sign(uint256 pk, bytes32 digest) internal pure returns (uint8 v, bytes32 r, bytes32 s) {
        return vm.sign(pk, digest);
    }

    function test_validateUserOp_ownerSignature_validAndPaysPrefund() public {
        bytes32 userOpHash = keccak256("op-1");
        PackedUserOperation memory op = _op(_sign(ownerKey, userOpHash));
        uint256 epBefore = entryPoint.balance;
        vm.prank(entryPoint);
        uint256 data = account.validateUserOp(op, userOpHash, 0.25 ether);
        assertEq(data, 0);
        assertEq(entryPoint.balance, epBefore + 0.25 ether);
    }

    function test_validateUserOp_wrongSigner_fails() public {
        bytes32 userOpHash = keccak256("op-2");
        PackedUserOperation memory op = _op(_sign(strangerKey, userOpHash));
        vm.prank(entryPoint);
        uint256 data = account.validateUserOp(op, userOpHash, 0);
        assertEq(data, 1);
    }

    function test_validateUserOp_onlyEntryPoint() public {
        bytes32 userOpHash = keccak256("op-3");
        PackedUserOperation memory op = _op(_sign(ownerKey, userOpHash));
        vm.expectRevert(abi.encodeWithSelector(OttoSmartAccount.NotEntryPointOrOwner.selector, address(this)));
        account.validateUserOp(op, userOpHash, 0);
    }

    function test_execute_byEntryPoint_movesTokens() public {
        bytes memory call = abi.encodeWithSelector(IERC20.transfer.selector, stranger, 5e6);
        vm.prank(entryPoint);
        account.execute(address(token), 0, call);
        assertEq(token.balanceOf(stranger), 5e6);
    }

    function test_execute_byStranger_refused() public {
        bytes memory call = abi.encodeWithSelector(IERC20.transfer.selector, stranger, 5e6);
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(OttoSmartAccount.NotEntryPointOrOwner.selector, stranger));
        account.execute(address(token), 0, call);
    }

    function test_executeBatch_byOwner() public {
        address[] memory dest = new address[](2);
        uint256[] memory value = new uint256[](2);
        bytes[] memory func = new bytes[](2);
        dest[0] = address(token);
        dest[1] = address(token);
        func[0] = abi.encodeWithSelector(IERC20.transfer.selector, stranger, 1e6);
        func[1] = abi.encodeWithSelector(IERC20.transfer.selector, owner, 2e6);
        vm.prank(owner);
        account.executeBatch(dest, value, func);
        assertEq(token.balanceOf(stranger), 1e6);
        assertEq(token.balanceOf(owner), 2e6);
    }
}
