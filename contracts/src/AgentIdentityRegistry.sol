// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title AgentIdentityRegistry
/// @notice On chain identities for Otto's payment agents. Registering an agent mints
///         a unique agent id to an owner, in the shape of the ERC-8004 identity
///         registry: the id is owned like a token, points at a metadata URI, and
///         resolves to the wallet the agent acts from. Each identity also records
///         the AgentBudget contract its budgets live on, so an agent address found
///         in a budget can be traced back to a named, owned identity.
/// @dev Why Otto ships its own registry: the ERC-8004 identity registry is the
///      shape this mirrors (register, ownerOf, tokenURI, getAgentWallet,
///      setAgentWallet, the Registered event), but no official ERC-8004 registry
///      is open on the Aevum testnet yet. This contract keeps exactly the lookups
///      the rest of Otto resolves identities through (ownerOf, getAgentWallet,
///      agentIdOfWallet, budgetContractOf), so when an official registry lands,
///      an adapter exposing the same reads can take this contract's place
///      without the budget flow or the app changing how they ask.
///
///      Ownership is ERC-721 style: the owner of an id can transfer it, set the
///      agent wallet, replace the metadata URI and relink the budget contract.
///      The agent wallet is a separate fact from ownership, as in ERC-8004: the
///      owner holds and manages the identity, the wallet is where the agent's
///      money lives and what its budget mandates name as payer. One wallet can
///      hold only one identity, so a wallet address always resolves to at most
///      one agent id.
contract AgentIdentityRegistry {
    /// @notice One registered agent identity. `wallet` is the address the agent
    ///         pays from; `budgetContract` is the AgentBudget contract where the
    ///         owner's mandates to this agent live (address(0) until linked).
    struct Identity {
        address wallet;
        address budgetContract;
        string name;
        string agentURI;
    }

    /// @notice Next agent id. Ids start at 1; 0 is never a real identity and is
    ///         what `agentIdOfWallet` returns for an unregistered wallet.
    uint256 public nextAgentId = 1;

    mapping(uint256 agentId => address) private _owners;
    mapping(address owner => uint256) private _balances;
    mapping(uint256 agentId => Identity) private _identities;
    mapping(address wallet => uint256 agentId) private _idByWallet;

    /// @notice Mirrors the ERC-8004 identity registry's registration event.
    event Registered(uint256 indexed agentId, string agentURI, address indexed owner);
    event AgentWalletSet(uint256 indexed agentId, address indexed wallet);
    event AgentURISet(uint256 indexed agentId, string agentURI);
    event BudgetContractSet(uint256 indexed agentId, address indexed budgetContract);
    event Transfer(address indexed from, address indexed to, uint256 indexed agentId);

    error AgentNotFound(uint256 agentId);
    error NotAgentOwner(uint256 agentId, address caller);
    error ZeroAddress();
    error EmptyName();
    error WalletAlreadyRegistered(address wallet);

    /// @notice Register a new agent identity. The caller becomes its owner.
    /// @param name Human readable agent name, stored on chain.
    /// @param agentURI Metadata URI for the identity (the tokenURI of the id).
    /// @param agentWallet The wallet the agent acts from. Pass address(0) to
    ///        register the caller itself as the agent wallet.
    /// @param budgetContract The AgentBudget contract to link, or address(0) to
    ///        link one later with `setBudgetContract`.
    /// @return agentId The freshly minted identity id.
    function register(
        string calldata name,
        string calldata agentURI,
        address agentWallet,
        address budgetContract
    ) external returns (uint256 agentId) {
        if (bytes(name).length == 0) revert EmptyName();
        address wallet = agentWallet == address(0) ? msg.sender : agentWallet;
        if (_idByWallet[wallet] != 0) revert WalletAlreadyRegistered(wallet);

        agentId = nextAgentId++;
        _owners[agentId] = msg.sender;
        _balances[msg.sender] += 1;
        _identities[agentId] =
            Identity({wallet: wallet, budgetContract: budgetContract, name: name, agentURI: agentURI});
        _idByWallet[wallet] = agentId;

        emit Registered(agentId, agentURI, msg.sender);
        emit AgentWalletSet(agentId, wallet);
        if (budgetContract != address(0)) emit BudgetContractSet(agentId, budgetContract);
        emit Transfer(address(0), msg.sender, agentId);
    }

    /// @notice The owner of an identity. Reverts for an unregistered id.
    function ownerOf(uint256 agentId) external view returns (address) {
        address owner = _owners[agentId];
        if (owner == address(0)) revert AgentNotFound(agentId);
        return owner;
    }

    /// @notice How many identities one address owns.
    function balanceOf(address owner) external view returns (uint256) {
        if (owner == address(0)) revert ZeroAddress();
        return _balances[owner];
    }

    /// @notice The metadata URI of an identity (its ERC-721 style tokenURI).
    function tokenURI(uint256 agentId) external view returns (string memory) {
        _requireRegistered(agentId);
        return _identities[agentId].agentURI;
    }

    /// @notice The name stored for an identity.
    function nameOf(uint256 agentId) external view returns (string memory) {
        _requireRegistered(agentId);
        return _identities[agentId].name;
    }

    /// @notice The wallet the agent acts from. This is the lookup the budget
    ///         flow resolves an identity through, exactly as ERC-8004 names it.
    function getAgentWallet(uint256 agentId) external view returns (address) {
        _requireRegistered(agentId);
        return _identities[agentId].wallet;
    }

    /// @notice The AgentBudget contract linked to an identity, or address(0).
    function budgetContractOf(uint256 agentId) external view returns (address) {
        _requireRegistered(agentId);
        return _identities[agentId].budgetContract;
    }

    /// @notice The whole identity record in one read, for the app and tooling.
    function identityOf(uint256 agentId)
        external
        view
        returns (
            address owner,
            address wallet,
            address budgetContract,
            string memory name,
            string memory agentURI
        )
    {
        _requireRegistered(agentId);
        Identity storage idn = _identities[agentId];
        return (_owners[agentId], idn.wallet, idn.budgetContract, idn.name, idn.agentURI);
    }

    /// @notice Resolve a wallet back to its agent id. Returns 0 when the wallet
    ///         has no identity; never reverts, so callers can branch on it.
    function agentIdOfWallet(address wallet) external view returns (uint256) {
        return _idByWallet[wallet];
    }

    /// @notice Point an identity at a new agent wallet. Owner only. The old
    ///         wallet stops resolving to this identity in the same transaction.
    function setAgentWallet(uint256 agentId, address newWallet) external {
        _requireOwner(agentId);
        if (newWallet == address(0)) revert ZeroAddress();
        uint256 existing = _idByWallet[newWallet];
        if (existing != 0 && existing != agentId) revert WalletAlreadyRegistered(newWallet);
        Identity storage idn = _identities[agentId];
        _idByWallet[idn.wallet] = 0;
        idn.wallet = newWallet;
        _idByWallet[newWallet] = agentId;
        emit AgentWalletSet(agentId, newWallet);
    }

    /// @notice Replace an identity's metadata URI. Owner only.
    function setAgentURI(uint256 agentId, string calldata newURI) external {
        _requireOwner(agentId);
        _identities[agentId].agentURI = newURI;
        emit AgentURISet(agentId, newURI);
    }

    /// @notice Link or relink the AgentBudget contract of an identity. Owner only.
    function setBudgetContract(uint256 agentId, address budgetContract) external {
        _requireOwner(agentId);
        _identities[agentId].budgetContract = budgetContract;
        emit BudgetContractSet(agentId, budgetContract);
    }

    /// @notice Transfer an identity to a new owner, ERC-721 style. The agent
    ///         wallet and the budget link stay as they are; only ownership moves.
    function transferFrom(address from, address to, uint256 agentId) external {
        address owner = _owners[agentId];
        if (owner == address(0)) revert AgentNotFound(agentId);
        if (msg.sender != owner || from != owner) revert NotAgentOwner(agentId, msg.sender);
        if (to == address(0)) revert ZeroAddress();
        _owners[agentId] = to;
        _balances[from] -= 1;
        _balances[to] += 1;
        emit Transfer(from, to, agentId);
    }

    function _requireRegistered(uint256 agentId) internal view {
        if (_owners[agentId] == address(0)) revert AgentNotFound(agentId);
    }

    function _requireOwner(uint256 agentId) internal view {
        address owner = _owners[agentId];
        if (owner == address(0)) revert AgentNotFound(agentId);
        if (msg.sender != owner) revert NotAgentOwner(agentId, msg.sender);
    }
}
