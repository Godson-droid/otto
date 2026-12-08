# Otto identity registries, December 2026

This file records Otto's identity layer: on chain identities for the agents that pay under Otto budgets and for the payees those agents pay, deployed fresh on the QDay Aevum testnet, chain 44005, on 8 December 2026. Every address and figure below was read back from chain state after the transaction that created it landed. Nothing here is estimated.

## Why this exists, stated plainly

The challenge asks for deep adoption of identity primitives. The official ERC-8004 identity registry is not open on the Aevum testnet yet, and the chain has no account abstraction bundler either, so there is no official registry for anyone to register in. Otto therefore ships its own registries in the ERC-8004 shape and says so, the same substitution other careful entries on this chain disclose. The registries keep exactly the lookups the rest of Otto resolves identities through, so when an official ERC-8004 registry lands on Aevum, an adapter exposing the same reads can take their place without the budget flow, the payment gate or the app changing how they ask.

## The design

Three contracts, all in contracts/src, all covered by the suite described below.

AgentIdentityRegistry holds agent identities. Registering an agent mints a unique agent id to an owner, ERC-721 style: ownerOf answers who holds the id, tokenURI returns its metadata URI, and getAgentWallet resolves the id to the wallet the agent pays from, which is the address an AgentBudget mandate names as its agent. Each identity also records a name and the AgentBudget contract its budgets live on (budgetContractOf), and a wallet resolves back to at most one id (agentIdOfWallet, 0 when unregistered). The owner can set the agent wallet, replace the metadata URI, relink the budget contract, or transfer the identity.

PayeeRegistry is the same shape for the other side of a payment: payee identities for sellers. A payee id resolves through getPayeeWallet to the wallet payments land at, and records the SettleCheckout contract that payee's quotes settle through (settleContractOf), with payeeIdOfWallet as the reverse lookup.

PayeeIdentityGate is the adapter payment flows gate on. It exposes one lookup, isRegistered(address), over the registry behind a two read interface (payeeIdOfWallet plus getPayeeWallet). It fails closed in every direction: an unregistered address, a registry address with no code, a registry whose reads revert, and a registry whose two reads disagree with each other all answer false, and isRegistered itself never reverts. The gate's owner can repoint it with setRegistry. Point it at Otto's PayeeRegistry today; point it at a thin adapter over the official ERC-8004 registry tomorrow (ownerOf plus getAgentWallet is the usual bridge), and no caller of the gate changes.

How the shape maps to ERC-8004:

- Registering mints an id and emits Registered(agentId, agentURI, owner), the ERC-8004 registration event.
- ownerOf, balanceOf and tokenURI give the ERC-721 ownership semantics of the identity.
- getAgentWallet and setAgentWallet are the ERC-8004 wallet reads and writes, with the write kept owner only.
- The metadata URI per identity is the ERC-8004 agentURI; Otto also stores the name on chain so the app can show it without fetching the URI.
- The budget contract link on an agent identity, and the settle contract link on a payee identity, are Otto's own fields: they are what ties an identity to the contracts where its money actually moves.

## Deployment record

AgentIdentityRegistry: 0x2fFBC0cD1bcB74022cDc5Ee478ECf92547D2033F
Deploy transaction 0x258ab42ef1b3338321ae8a51245450bf7328f08cfed21a4cee0473d48c156fe4. Deployed by the deployer, 0x3EFe17e855fD3D76EdD06BA87D84a9D5C7D26D9C, who is also the owner of every registration below (the same account that owns the campaign budgets). Read back after deployment: bytecode present, nextAgentId 1.

PayeeRegistry: 0x1988838D0A4432Df9C38f7D4C0e4AEa71Af28fC8
Deploy transaction 0x2021d4c7ba91c1453fd073a128b6be4db90b974b68c3cdb8ee00b6c618fe7820.

PayeeIdentityGate: 0xB5B4726F096245aC75056E7649d72bed5587f763
Deploy transaction 0x71dc21e790e06dd524f1c6aecbb83f1a72559bdd8199eef444c9e356b8d8a408. Deployed pointing at the PayeeRegistry above; its registry() read returns that address.

## Registered agents

Both December campaign agents are registered, each linked to the AgentBudget contract 0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA, where their six campaign budgets live. The full registration record, with read backs, is at tools/identity/registrations.json; the drivers are tools/identity/register-agents.mjs and tools/identity/register-payees.mjs.

### agent1

Agent id 1. Wallet 0xE7E60685BAB7024F3b4f2f0a84edb6ff7B8E1cBE (campaign budgets 1, 3 and 5 name this wallet as agent; it settled 215 campaign payments). Registration transaction 0xf48d71bb1f6ffc266b211953e6e60c13f054206fc5c29f6fbe3850d86db3457c. Read back and verified: ownerOf(1) is the deployer, getAgentWallet(1) is the wallet above, nameOf(1) is agent1, budgetContractOf(1) is the AgentBudget contract, agentIdOfWallet(wallet) is 1.

### agent2

Agent id 2. Wallet 0x6941f9815Ed8bF6221F7De7D266b720E4D69Bb37 (campaign budgets 2, 4 and 6 name this wallet as agent; it settled 180 campaign payments). Registration transaction 0x33633a8798e9c1499d0a0dc6598b317b38fdb52a3971ee85356efdca2472c998. Read back and verified the same way: owner, wallet, name agent2, budget link, reverse lookup 2.

## Registered payees

Both December campaign merchants are registered as payees, each linked to its own SettleCheckout contract.

### merchant1

Payee id 1. Wallet 0x14B1aa000Fa304A8CCB1eBCEa30e7284d936E7aE, linked to SettleCheckout 0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf (445 campaign settlements ran through it). Registration transaction 0xb359dc4d9db31ca7f2f0ca91f6efbf07ba677a98b8a8bee53e49decc3e948217. Read back and verified: owner, wallet, name merchant1, settle link, reverse lookup 1, and the gate's isRegistered(wallet) answers true.

### merchant2

Payee id 2. Wallet 0xfa4686f316171bc65FD5d86F22343A594F0d2b63, linked to SettleCheckout 0x91ABE344F88c312362bB9DE5a1E71B1461971b67 (120 campaign settlements ran through it). Registration transaction 0x09ded7a846e86787c39e3f23c4169cf8373495b6404aea0d8628e7b2af0587a0. Read back and verified the same way, gate included.

Gate control check: isRegistered on an address with no payee identity (0x000000000000000000000000000000000000dEaD) answers false, read from chain after the registrations.

## The app reads the registry

The live app's agent budget screen now resolves each budget's agent through the AgentIdentityRegistry: agentIdOfWallet on the agent address, then nameOf on the id, and the budget card shows the registered name and identity number under the agent address. An agent wallet with no identity shows its address alone, exactly as before, and a registry that cannot be read changes nothing on the screen. The registry address is wired per network in web/src/lib/env.ts (the Aevum default is the deployment above, overridable by NEXT_PUBLIC_IDENTITY_REGISTRY_AEVUM), and the ABIs for all three contracts live with the other Otto ABIs in packages/aevum/src/contracts.ts.

## Testing

The full contract suite passes with the identity contracts included: 112 tests in the local suites (46 of them new: 20 for the agent registry, 15 for the payee registry, 11 for the gate) and 121 tests in the fork suites against the real tUSD8, 233 executed tests in total, zero failures. The gate's suite includes the fail closed cases as executable tests: a registry that always reverts, a registry whose two reads disagree, and a registry address with no code all answer false. All 14 compiled contract bytecodes pass the project's Shanghai safety check.

## How to check any of this

Every transaction hash above is on the public testnet explorer at https://explorer-test.qday.info. The registrations can be re read with ownerOf, getAgentWallet, payeeIdOfWallet and budgetContractOf on the registries, and the gate with isRegistered, for example with cast call against https://rpc-test.qday.info. The machine readable registration record is at tools/identity/registrations.json.
