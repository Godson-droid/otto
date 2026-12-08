// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice The two reads PayeeIdentityGate needs from a payee identity registry.
///         Otto's PayeeRegistry satisfies it today. An official ERC-8004
///         registry does not expose a wallet to id lookup in this exact shape,
///         so when one opens on Aevum, a thin adapter contract exposing these
///         two reads over it (ownerOf plus getAgentWallet, as the shape is
///         usually bridged) is all that has to be deployed: the gate is then
///         repointed at the adapter and no caller of the gate changes.
interface IPayeeIdentityLookup {
    /// @notice Resolve a wallet to its payee id, or 0 when it has none.
    function payeeIdOfWallet(address wallet) external view returns (uint256);
    /// @notice The wallet a payee id resolves to. Expected to revert for an
    ///         unregistered id; the gate treats any revert as not registered.
    function getPayeeWallet(uint256 payeeId) external view returns (address);
}

/// @title PayeeIdentityGate
/// @notice The one lookup payment flows gate on: `isRegistered(address)`.
///         It answers whether an address is a registered payee in the registry
///         it currently points at, and it fails closed: an unregistered
///         address, a registry that reverts or cannot be read, and a registry
///         whose two reads disagree with each other all resolve to false. A
///         payment flow that requires this to return true before money moves
///         therefore stops on any doubt, never proceeds on it.
/// @dev The gate holds no funds and keeps no payee state of its own; it is a
///      reading adapter over the registry behind `IPayeeIdentityLookup`. The
///      owner (the deployer) can repoint it with `setRegistry`, which is the
///      whole migration story: Otto's PayeeRegistry today, an ERC-8004 backed
///      adapter tomorrow, the same `isRegistered` for every caller throughout.
contract PayeeIdentityGate {
    /// @notice The registry the gate currently reads. Set at deployment and
    ///         changeable by the owner through `setRegistry`.
    IPayeeIdentityLookup public registry;

    /// @notice Who can repoint the gate. The deployer, and nobody else.
    address public owner;

    event RegistrySet(address indexed registry);
    event OwnershipTransferred(address indexed from, address indexed to);

    error NotGateOwner(address caller);
    error ZeroAddress();

    constructor(address registry_) {
        if (registry_ == address(0)) revert ZeroAddress();
        registry = IPayeeIdentityLookup(registry_);
        owner = msg.sender;
        emit RegistrySet(registry_);
    }

    /// @notice True only when the registry resolves `payee` to an identity and
    ///         that identity resolves back to the same wallet. Every failure
    ///         mode (no identity, a reverting read, a mismatched read) is false.
    function isRegistered(address payee) external view returns (bool) {
        if (payee == address(0)) return false;
        // A registry with no code at the address cannot be read at all, and a
        // high level call into it reverts outside any try block, so the code
        // check is what makes this case resolve to false instead of reverting.
        if (address(registry).code.length == 0) return false;
        try registry.payeeIdOfWallet(payee) returns (uint256 payeeId) {
            if (payeeId == 0) return false;
            try registry.getPayeeWallet(payeeId) returns (address wallet) {
                return wallet == payee;
            } catch {
                return false;
            }
        } catch {
            return false;
        }
    }

    /// @notice Repoint the gate at another registry (or an ERC-8004 backed
    ///         adapter exposing the same two reads). Owner only.
    function setRegistry(address registry_) external {
        if (msg.sender != owner) revert NotGateOwner(msg.sender);
        if (registry_ == address(0)) revert ZeroAddress();
        registry = IPayeeIdentityLookup(registry_);
        emit RegistrySet(registry_);
    }

    /// @notice Hand the gate to a new owner. Owner only.
    function transferOwnership(address to) external {
        if (msg.sender != owner) revert NotGateOwner(msg.sender);
        if (to == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, to);
        owner = to;
    }
}
