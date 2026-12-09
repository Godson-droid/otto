# Otto roadmap

The production path, in the project own terms. Every item below traces to a limit or a design note already in this repository; the source of each is named with it. Nothing here is promised on a date. Otto today runs on the Aevum testnet with test tokens only.

## 1. Adopt the official ERC 8004 registry when it opens on Aevum

Otto ships its own AgentIdentityRegistry and PayeeRegistry because no official ERC 8004 registry is open on the Aevum testnet yet; both contracts say so in their own documentation and keep the ERC 8004 lookup shape, ownerOf, the wallet getters, the wallet to id resolution, so the swap is an adapter, not a rebuild. When a registry opens: deploy the thin adapter the PayeeIdentityGate interface note describes, exposing the two reads the gate needs over the official registry; repoint the gate with setRegistry, which changes no caller; register the agents and payees in the official registry and repoint the identity links at it. The gate contract, contracts/src/PayeeIdentityGate.sol, and the registry contracts carry the full note.

## 2. Move the agent wallet onto a smart account when the platform lands one

The mandate and the signing key are already separate in Otto: AgentBudget names an agent address and checks the mandate on chain, and the funds move only under that address own EIP 3009 authorisation, checked inside the token. Nothing in the budget checks cares what kind of account the agent address is. When Aevum lands smart account support with a bundler, the agent wallet can become a smart account holding the signing authority as a scoped key under the account, and the mandate checks in AgentBudget apply unchanged, because they already treat the agent as an address with a signature, never as a kind of wallet. Until that platform support exists, the two layer authority described in ARCHITECTURE.md, the on chain mandate plus the per payment signed authorisation, is the design Otto runs, and the evaluation in PROMPT_INJECTION_EVAL.md is the evidence for it.

## 3. Take the project key out of the relay path

Today the app relay route submits gasless payments with a funded relayer key the project holds, recorded in BUILD_LIVE.md where the live repoint is documented. The trust in that key is narrow by construction: SettleCheckout accepts a signed authorisation from anyone, the relayer can only deliver the payment the payer signed, and the route rechecks both signatures and simulates before it spends gas. The production step is to stop depending on the project key at all: merchant submitted relaying and open third party relaying both work against the contract as deployed, because submission was never restricted. What a production deployment keeps is the route pattern of recheck and simulate first, whoever operates the relay.

## 4. Evaluate any language model before it goes near a payment

Otto has no language model in its decision path today, and the prompt injection evaluation is strong partly because of that: the signed quote carries no text. PROMPT_INJECTION_EVAL.md states the limit in its own closing section. If a future version adds a model anywhere in the path, it reads text, and it needs an evaluation of its own, at least at the standard of the current 108 cases, before it can be trusted near a payment. The current evaluation then remains the contract layer half of the evidence.

## 5. Mainnet considerations

Four things change between this testnet record and any mainnet deployment, all of them already visible in the record. First, value: the campaign ran on a recycled float of 5.00 tUSD8 with small amounts by design, as CAMPAIGN_EVIDENCE.md states, and the invariant suite covers amounts across the full range its handler generates; production caps and budget sizes are a policy decision for each owner, not a contract change. Second, key custody: a merchant signing key is the merchant account, and an agent key is bounded by its mandate but not harmless; PROMPT_INJECTION_EVAL.md names key theft and the deceived owner as the risks the payment path cannot answer, and both belong to wallet and signing practice that a production deployment has to solve with its own custody setup. Third, source verification: every contract in this record stands exact match verified on the Aevum testnet explorer, and the full source sits in this repository as well; a mainnet deployment verifies on its explorer the same way at deployment time. Fourth, the identity layer: item 1 above is a precondition for treating the registries as production identity rather than as the project own testnet record.
