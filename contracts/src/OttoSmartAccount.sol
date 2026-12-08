// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

/// @notice ERC-4337 v0.7 packed user operation, as the EntryPoint sees it.
struct PackedUserOperation {
    address sender;
    uint256 nonce;
    bytes initCode;
    bytes callData;
    bytes32 accountGasLimits;
    uint256 preVerificationGas;
    bytes32 gasFees;
    bytes paymasterAndData;
    bytes signature;
}

interface IEntryPoint4337 {
    function getUserOpHash(PackedUserOperation calldata userOp) external view returns (bytes32);
    function getNonce(address sender, uint192 key) external view returns (uint256);
}

/// @title OttoSmartAccount
/// @notice A minimal ERC-4337 v0.7 smart account, in the shape of the
///         canonical SimpleAccount: one owner key, ECDSA validation over the
///         user operation hash, gas prefund paid to the EntryPoint from the
///         account's own native balance. It exists so Otto can be paid
///         through QDay's bundler (bundler.qday.info) against the canonical
///         EntryPoint v0.7: the account holds tUSD8, approves Otto's
///         contracts, creates a scoped session in SessionKeys, and settles
///         SettleCheckout quotes, all through user operations.
/// @dev Deployed directly (no factory): the demo needs one account, not
///      counterfactual deployment. `owner` is immutable, which also keeps
///      validation free of storage reads beyond the account's own slot, as
///      ERC-4337 validation rules require.
contract OttoSmartAccount {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    uint256 internal constant SIG_VALIDATION_FAILED = 1;

    IEntryPoint4337 public immutable entryPoint;
    address public immutable owner;

    event AccountExecuted(address indexed dest, uint256 value, bytes result);

    error NotEntryPointOrOwner(address caller);
    error CallFailed(bytes result);

    constructor(IEntryPoint4337 entryPoint_, address owner_) {
        entryPoint = entryPoint_;
        owner = owner_;
    }

    receive() external payable {}

    /// @notice ERC-4337 validation. Only the EntryPoint may call it. Returns
    ///         0 for a valid owner signature, SIG_VALIDATION_FAILED (1)
    ///         otherwise, and pays the EntryPoint the prefund shortfall from
    ///         this account's native balance.
    function validateUserOp(PackedUserOperation calldata userOp, bytes32 userOpHash, uint256 missingAccountFunds)
        external
        returns (uint256 validationData)
    {
        if (msg.sender != address(entryPoint)) revert NotEntryPointOrOwner(msg.sender);
        validationData = _validateSignature(userOp, userOpHash);
        _payPrefund(missingAccountFunds);
    }

    /// @notice Execute one call. Only the EntryPoint (inside a user
    ///         operation) or the owner directly.
    function execute(address dest, uint256 value, bytes calldata func) external {
        _requireFromEntryPointOrOwner();
        _call(dest, value, func);
    }

    /// @notice Execute a batch of calls in one user operation.
    function executeBatch(address[] calldata dest, uint256[] calldata value, bytes[] calldata func) external {
        _requireFromEntryPointOrOwner();
        require(dest.length == func.length && dest.length == value.length, "length mismatch");
        for (uint256 i = 0; i < dest.length; i++) {
            _call(dest[i], value[i], func[i]);
        }
    }

    /// @notice The account's current ERC-4337 nonce for key 0.
    function getNonce() external view returns (uint256) {
        return entryPoint.getNonce(address(this), 0);
    }

    function _validateSignature(PackedUserOperation calldata userOp, bytes32 userOpHash)
        internal
        view
        returns (uint256)
    {
        address signer = userOpHash.toEthSignedMessageHash().recover(userOp.signature);
        return signer == owner ? 0 : SIG_VALIDATION_FAILED;
    }

    function _payPrefund(uint256 missingAccountFunds) internal {
        if (missingAccountFunds != 0) {
            (bool success,) = payable(msg.sender).call{value: missingAccountFunds, gas: type(uint256).max}("");
            (success); // the EntryPoint fails the operation itself if still underfunded
        }
    }

    function _requireFromEntryPointOrOwner() internal view {
        if (msg.sender != address(entryPoint) && msg.sender != owner) {
            revert NotEntryPointOrOwner(msg.sender);
        }
    }

    function _call(address target, uint256 value, bytes memory data) internal {
        (bool success, bytes memory result) = target.call{value: value}(data);
        if (!success) revert CallFailed(result);
        emit AccountExecuted(target, value, result);
    }
}
