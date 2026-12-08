// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title PayeeRegistry
/// @notice On chain identities for the sellers Otto pays: the payee half of the
///         identity story, and the companion to AgentIdentityRegistry, in the
///         same shape. Registering a payee mints a unique payee id to an owner,
///         ERC-8004 style: the id is owned like a token, points at a metadata
///         URI, and resolves to the wallet the payee is paid at. Each identity
///         also records the SettleCheckout contract that payee's quotes settle
///         through, so a payment headed to an address can be checked against a
///         named, owned payee identity before it moves.
/// @dev Same adapter note as the agent registry: no official ERC-8004 registry
///      is open on the Aevum testnet yet, so Otto deploys its own, keeping
///      exactly the lookups callers resolve payees through (ownerOf,
///      getPayeeWallet, payeeIdOfWallet, settleContractOf). When an official
///      registry lands, PayeeIdentityGate can be repointed at an adapter
///      exposing the same reads, and no caller changes. One wallet can hold
///      only one payee identity, so a wallet address always resolves to at
///      most one payee id.
contract PayeeRegistry {
    /// @notice One registered payee identity. `wallet` is the address payments
    ///         to this payee land at (a SettleCheckout merchant); `settleContract`
    ///         is the SettleCheckout contract whose quotes pay it (address(0)
    ///         until linked).
    struct PayeeIdentity {
        address wallet;
        address settleContract;
        string name;
        string payeeURI;
    }

    /// @notice Next payee id. Ids start at 1; 0 is never a real identity and is
    ///         what `payeeIdOfWallet` returns for an unregistered wallet.
    uint256 public nextPayeeId = 1;

    mapping(uint256 payeeId => address) private _owners;
    mapping(address owner => uint256) private _balances;
    mapping(uint256 payeeId => PayeeIdentity) private _identities;
    mapping(address wallet => uint256 payeeId) private _idByWallet;

    /// @notice Mirrors the ERC-8004 identity registry's registration event.
    event Registered(uint256 indexed payeeId, string payeeURI, address indexed owner);
    event PayeeWalletSet(uint256 indexed payeeId, address indexed wallet);
    event PayeeURISet(uint256 indexed payeeId, string payeeURI);
    event SettleContractSet(uint256 indexed payeeId, address indexed settleContract);
    event Transfer(address indexed from, address indexed to, uint256 indexed payeeId);

    error PayeeNotFound(uint256 payeeId);
    error NotPayeeOwner(uint256 payeeId, address caller);
    error ZeroAddress();
    error EmptyName();
    error WalletAlreadyRegistered(address wallet);

    /// @notice Register a new payee identity. The caller becomes its owner.
    /// @param name Human readable payee name, stored on chain.
    /// @param payeeURI Metadata URI for the identity (the tokenURI of the id).
    /// @param payeeWallet The wallet payments to this payee land at. Pass
    ///        address(0) to register the caller itself as the payee wallet.
    /// @param settleContract The SettleCheckout contract to link, or address(0)
    ///        to link one later with `setSettleContract`.
    /// @return payeeId The freshly minted identity id.
    function register(
        string calldata name,
        string calldata payeeURI,
        address payeeWallet,
        address settleContract
    ) external returns (uint256 payeeId) {
        if (bytes(name).length == 0) revert EmptyName();
        address wallet = payeeWallet == address(0) ? msg.sender : payeeWallet;
        if (_idByWallet[wallet] != 0) revert WalletAlreadyRegistered(wallet);

        payeeId = nextPayeeId++;
        _owners[payeeId] = msg.sender;
        _balances[msg.sender] += 1;
        _identities[payeeId] =
            PayeeIdentity({wallet: wallet, settleContract: settleContract, name: name, payeeURI: payeeURI});
        _idByWallet[wallet] = payeeId;

        emit Registered(payeeId, payeeURI, msg.sender);
        emit PayeeWalletSet(payeeId, wallet);
        if (settleContract != address(0)) emit SettleContractSet(payeeId, settleContract);
        emit Transfer(address(0), msg.sender, payeeId);
    }

    /// @notice The owner of a payee identity. Reverts for an unregistered id.
    function ownerOf(uint256 payeeId) external view returns (address) {
        address owner = _owners[payeeId];
        if (owner == address(0)) revert PayeeNotFound(payeeId);
        return owner;
    }

    /// @notice How many payee identities one address owns.
    function balanceOf(address owner) external view returns (uint256) {
        if (owner == address(0)) revert ZeroAddress();
        return _balances[owner];
    }

    /// @notice The metadata URI of a payee identity (its ERC-721 style tokenURI).
    function tokenURI(uint256 payeeId) external view returns (string memory) {
        _requireRegistered(payeeId);
        return _identities[payeeId].payeeURI;
    }

    /// @notice The name stored for a payee identity.
    function nameOf(uint256 payeeId) external view returns (string memory) {
        _requireRegistered(payeeId);
        return _identities[payeeId].name;
    }

    /// @notice The wallet payments to this payee land at: the payee side of the
    ///         same wallet lookup the agent registry exposes.
    function getPayeeWallet(uint256 payeeId) external view returns (address) {
        _requireRegistered(payeeId);
        return _identities[payeeId].wallet;
    }

    /// @notice The SettleCheckout contract linked to a payee identity, or address(0).
    function settleContractOf(uint256 payeeId) external view returns (address) {
        _requireRegistered(payeeId);
        return _identities[payeeId].settleContract;
    }

    /// @notice The whole payee record in one read, for the app and tooling.
    function identityOf(uint256 payeeId)
        external
        view
        returns (
            address owner,
            address wallet,
            address settleContract,
            string memory name,
            string memory payeeURI
        )
    {
        _requireRegistered(payeeId);
        PayeeIdentity storage idn = _identities[payeeId];
        return (_owners[payeeId], idn.wallet, idn.settleContract, idn.name, idn.payeeURI);
    }

    /// @notice Resolve a wallet back to its payee id. Returns 0 when the wallet
    ///         has no payee identity; never reverts, so callers can branch on it.
    function payeeIdOfWallet(address wallet) external view returns (uint256) {
        return _idByWallet[wallet];
    }

    /// @notice Point a payee identity at a new wallet. Owner only. The old
    ///         wallet stops resolving to this identity in the same transaction.
    function setPayeeWallet(uint256 payeeId, address newWallet) external {
        _requireOwner(payeeId);
        if (newWallet == address(0)) revert ZeroAddress();
        uint256 existing = _idByWallet[newWallet];
        if (existing != 0 && existing != payeeId) revert WalletAlreadyRegistered(newWallet);
        PayeeIdentity storage idn = _identities[payeeId];
        _idByWallet[idn.wallet] = 0;
        idn.wallet = newWallet;
        _idByWallet[newWallet] = payeeId;
        emit PayeeWalletSet(payeeId, newWallet);
    }

    /// @notice Replace a payee identity's metadata URI. Owner only.
    function setPayeeURI(uint256 payeeId, string calldata newURI) external {
        _requireOwner(payeeId);
        _identities[payeeId].payeeURI = newURI;
        emit PayeeURISet(payeeId, newURI);
    }

    /// @notice Link or relink the SettleCheckout contract of a payee identity. Owner only.
    function setSettleContract(uint256 payeeId, address settleContract) external {
        _requireOwner(payeeId);
        _identities[payeeId].settleContract = settleContract;
        emit SettleContractSet(payeeId, settleContract);
    }

    /// @notice Transfer a payee identity to a new owner, ERC-721 style. The
    ///         payee wallet and the settle link stay as they are; only
    ///         ownership moves.
    function transferFrom(address from, address to, uint256 payeeId) external {
        address owner = _owners[payeeId];
        if (owner == address(0)) revert PayeeNotFound(payeeId);
        if (msg.sender != owner || from != owner) revert NotPayeeOwner(payeeId, msg.sender);
        if (to == address(0)) revert ZeroAddress();
        _owners[payeeId] = to;
        _balances[from] -= 1;
        _balances[to] += 1;
        emit Transfer(from, to, payeeId);
    }

    function _requireRegistered(uint256 payeeId) internal view {
        if (_owners[payeeId] == address(0)) revert PayeeNotFound(payeeId);
    }

    function _requireOwner(uint256 payeeId) internal view {
        address owner = _owners[payeeId];
        if (owner == address(0)) revert PayeeNotFound(payeeId);
        if (msg.sender != owner) revert NotPayeeOwner(payeeId, msg.sender);
    }
}
