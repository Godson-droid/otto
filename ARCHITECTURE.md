# Otto architecture

Otto is a payment app for exact bills in tUSD8 on the Aevum testnet, chain 44005. This file describes the system as built: what each piece does, where the truth about a payment lives, and how the pieces check each other. The threat each control answers is mapped in THREATS.md. Steps to run and re check everything are in REPRODUCE.md.

## The pieces

1. SettleCheckout, the settlement contract. One instance per merchant. It is the only place settlement truth lives.
2. AgentBudget, the agent mandate contract. It holds the budgets owners grant to agents and checks every limit before an agent payment can move.
3. AgentIdentityRegistry, on chain identities for Otto agents, in the shape of the ERC 8004 identity registry.
4. PayeeRegistry and PayeeIdentityGate, on chain identities for the sellers Otto pays, and the one lookup payment flows gate on.
5. The web app, a Next.js interface with a relay route, which signs quotes and authorisations in the user wallet and reads all state from the chain.
6. packages/aevum, the shared chain configuration, contract ABIs and log reading helpers the app and the examples build on.

## The settlement contract and the signed quote

A bill in Otto is a quote: a struct of exactly four fields, the invoice id, the payer, the amount, and the expiry. The merchant signs the quote with EIP 712. The signature covers all four fields together, so changing any one of them, the invoice, the payer, the amount or the expiry, breaks the signature.

SettleCheckout is deployed per merchant, and two facts are fixed at deployment and can never change: the merchant, whose key is the only signer whose quotes the contract accepts and who receives every payment, and the token, tUSD8. There is no order book and no order state in the contract. Nothing exists to be marked paid before the money moves. When a quote is paid, the contract verifies the signature, the expiry and the amount, moves the full amount straight from the payer to the merchant, and records a settlement under the invoice id: the payer, the amount, the time, and the quote hash. The read that answers whether a bill is paid, isSettled, takes the invoice id and an amount and answers true only for the exact settled amount. A payment at any other amount settles nothing, and a bare token transfer to the merchant, with no contract call at all, settles nothing either. That is the whole design in one sentence: the settlement is the signed quote, paid in full, or it is nothing.

There are two ways to pay, and both are verified against the same signed quote.

1. pay, the direct path. The named payer approves the contract and calls pay with the quote and the merchant signature. The contract checks that the caller is the payer named in the quote.
2. payWithAuthorization, the gasless path. The named payer signs an EIP 3009 authorisation on tUSD8 itself, and anyone at all, a relayer, the merchant, a stranger, submits it. The payer needs no gas token. Described next.

## The gasless path and the quote hash nonce binding

EIP 3009 lets a token holder sign a transfer authorisation that someone else submits. Every authorisation carries a nonce, and the token refuses to spend the same nonce twice. SettleCheckout sets the authorisation nonce for a bill to the quote hash of that bill, the function authorizationNonce returns it, and payWithAuthorization requires the authorisation to carry exactly that nonce.

The binding this creates is the point. An authorisation signed for one bill cannot settle any other bill, because no other bill has the same quote hash. It cannot settle the same bill twice, because the token consumes the nonce on first use and the contract separately refuses an invoice that already has a settlement. And it cannot be redirected, because the authorisation names its destination and its value, and the value must equal the signed quote amount the contract checks it against. A relayer who carries the authorisation can therefore only ever deliver the one payment the payer signed for, at the signed amount, to the signed merchant.

## The agent budget contract

AgentBudget is how an owner gives an AI agent a bounded mandate to pay bills. The owner creates a budget naming one agent, a total cap, a per payment cap, and an expiry, together with an allowlist of merchants the agent may pay. The owner can add or remove a payee, and can revoke the budget at any moment. Revocation is permanent and takes effect in the same transaction.

The contract holds no funds and records no settlements. An agent payment runs through executePayment, which anyone may submit. Before any token can move, the contract checks every limit at once: the budget exists, it is not revoked, it has not expired, the quote names the budget agent as its payer, the settlement contract settles in the same token this contract is bound to, the settlement contract merchant is on the allowlist, the amount is within the per payment cap, and the amount is within what remains of the total cap. The spent total is updated before the call out to SettleCheckout, and if SettleCheckout or the token refuses, the whole transaction reverts and the accounting rolls back with it. Only then does the contract forward the agent own EIP 3009 authorisation into SettleCheckout.payWithAuthorization, where the token itself checks that the authorisation was signed by the agent. A forged or borrowed authorisation therefore dies inside the token even if every budget check passed.

Settlement itself is recorded only by SettleCheckout, never by AgentBudget. The budget is a gatekeeper in front of the same settlement path a human payer uses, not a second ledger.

## The identity layer

Otto checks identity in two places, because two different questions get asked. Before a person pays, the app asks who the seller is. Before an agent payment settles, the budget asks whether the seller is approved. The second question is answered by the budget allowlist itself. The first is answered by identity registries.

AgentIdentityRegistry gives each Otto agent an on chain identity in the shape of the ERC 8004 identity registry. Registering an agent mints a unique agent id to an owner. The id is owned like a token and can be transferred; it points at a metadata URI; it resolves through getAgentWallet to the wallet the agent acts from; a wallet resolves back through agentIdOfWallet to at most one id; and each identity records the AgentBudget contract its budgets live on, through budgetContractOf. Ownership and the agent wallet are separate facts, as in ERC 8004: the owner holds and manages the identity, the wallet is where the agent money lives and what its budget mandates name as payer.

PayeeRegistry is the same shape for sellers. Registering a payee mints a payee id to an owner, resolves through getPayeeWallet to the wallet payments land at, resolves back through payeeIdOfWallet, and records the SettleCheckout contract that payee quotes settle through. PayeeIdentityGate is the one lookup payment flows gate on: isRegistered takes an address and answers true only when the registry resolves the address to an identity and that identity resolves back to the same wallet. Every failure mode, no identity, a registry read that reverts, two reads that disagree, answers false. The gate fails closed, so a flow that requires it stops on any doubt and never proceeds on it. The gate owner can repoint the gate at another registry with setRegistry, which is the migration path described below.

Why Otto ships its own registries: no official ERC 8004 registry is open on the Aevum testnet yet. The registries above keep exactly the lookups callers resolve identities through, in the ERC 8004 shape, so when an official registry lands, an adapter exposing the same reads can take their place and no caller changes. The contracts say this in their own documentation, and ROADMAP.md carries the adoption steps.

Separately, the web app confirmation of payee check reads the identity registry the Aevum starter kit ships for the testnet, at 0xF45E7f39Caba1d2055f613970575a7e7069636Be, through the shared ABI in packages/aevum, and shows the result on the pay screen before a payment is made. When an address has no record there, the app says so plainly rather than implying one. The independent QA gate exercised both answers against the live chain; see QA_GATE.md.

## The app and the relayer

The web app is a Next.js interface. Its routes are the dashboard at /, pay to an address at /pay, the public invoice page at /pay/[invoiceId], request a payment at /request, the agent budget screen at /budget, sessions at /sessions, the Delegation page at /delegation, the Challenge page at /challenge, receipts at /receipts/[orderId], and the relay route at /api/relay. The merchant creates and signs quotes in the browser; the payer signs payments and authorisations in their own wallet through wagmi and viem; and every state the screens show, balances, settlements, budget spend, is read from the chain through packages/aevum, never from a project database. The dashboard received figures fold the settlement events for the merchant from the chain; the receipt list is scoped to the request book kept in the merchant own browser, and the app says so on the screen, a behaviour the QA gate rechecked and recorded in QA_GATE.md.

The home page live record and the Challenge page are public read surfaces. Server modules derive their figures from chain state; the campaign index only locates records to verify, the attempts feed verifies candidate transactions over the chain RPC, and the probe replays recorded refused calls through eth_call and decodes the contract answer. Those surfaces need no wallet and send no transaction.

The relay route exists so a payer with no gas token can still pay. It accepts a quote with the merchant signature and the payer authorisation, and before it spends any gas it rechecks both: the merchant signature must recover to the merchant of the contract named in the request, the payer signature must recover to the payer named in the quote, over the exact fields submitted, and the call is simulated first so a bad or expired signature costs nothing. Only then does the route submit payWithAuthorization with the relayer key. The relayer is a convenience, not a party to the payment: the contract accepts the same submission from anyone, the relayer holds no funds, and it cannot alter the amount, the payee or the invoice, because all three are inside what the payer signed. The examples folder carries the same flow as a standalone program, pay-gasless, beside a setup checker and a payment reader.

## The session layer

Otto's agent authority has three layers, all enforced on chain. The first is the mandate in AgentBudget: caps, an allowlist, an expiry and revocation, checked by the contract before any agent payment can move. The second is the per payment EIP 3009 authorisation the agent signs, which the token and SettleCheckout check before any coin moves, and which is bound by its nonce to the one bill it pays. The third is the session layer, built for authority narrower than a whole budget, and it has its own contracts.

SessionKeys, at 0xf16E620D4372EFf291f179d39f47a91783FFED88, is the dedicated session contract. An owner issues a session to a dedicated key with its own seller list, a cap on each payment, a total cap and an expiry, and can revoke it at any moment; the contract holds no balance. A session payment is an EIP 712 PaymentIntent signed by the session key, and before any coin moves the contract checks the session's own list, caps and expiry and asks PayeeIdentityGate whether the seller is a registered payee, so a seller who is not registered fails closed even when someone lists them. In its live proof the contract settled four payments totalling 0.09 tUSD8 of a 0.10 total cap, and six refusal attempts reverted against it: over the cap on a single payment, over the total cap, a seller registered but not listed, a seller not registered at all, an expired session and a revoked session, with the accounting unmoved by every refusal. The web app carries a session screen at /sessions where an owner issues, watches and revokes sessions against this contract. The full record is in SESSION_KEYS_EVIDENCE.md.

OttoSmartAccount, at 0xDbe6353e4CE2Fb109cce59BC78299eD3326900bd, is the ERC 4337 account that works with the session contract. It paid through the chain's bundler and the canonical EntryPoint v0.7 twice: in the first operation the account created its own session, and that session key then settled a bill from the account; in the second the account paid a bill directly, with the approval and the payment batched in one operation. Both operations landed first try and both settlements read back settled on chain.

DelegatedSessionKeys, at 0x74fcfd6f91f821c51076bd8b972b2a0c35491679, is deployed alongside SessionKeys and extends the session idea downward. A session key, or the owner, can delegate a child session to another key, and a child can delegate a grandchild, under narrowing only rules enforced at creation: the child seller list must be a subset of the parent list, its cap on each payment no larger, its total cap no larger than what the parent has left at delegation time, and its expiry no later, and any attempt to delegate wider reverts. Accounting is shared: each session's spent figure is its subtree total, a payment walks to the root checking every ancestor's bounds and then adds to every ancestor's spent, so no chain of delegation can spend past the root session's total cap. A live session can also be tightened without revocation: the owner, and the direct parent key for a child, can lower its caps, shorten its expiry or remove a seller, and every tightening call reverts on widening. Revocation and expiry cascade: a payment beneath a revoked or expired ancestor meets the dead ancestor on its walk to the root and reverts. In its live proof a root session delegated to a child, which delegated to a grandchild; the child and the grandchild each settled a payment and the root's spent rose by both, and six refusal attempts reverted, including a payment that was allowed before a live tightening and refused after it, and a child payment sent after the root was revoked. The full record is in DELEGATION_EVIDENCE.md.

## Addresses

All on the Aevum testnet, chain 44005. RPC https://rpc-test.qday.info, explorer https://explorer-test.qday.info. The token is tUSD8 at 0x456569838f1d43009A91ebA4263147Afd7233483.

Current deployment, fresh on 6 December 2026, the deployment the campaign ran on:

1. SettleCheckout, first merchant 0x14B1aa000Fa304A8CCB1eBCEa30e7284d936E7aE: 0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf
2. SettleCheckout, second merchant 0xfa4686f316171bc65FD5d86F22343A594F0d2b63: 0x91ABE344F88c312362bB9DE5a1E71B1461971b67
3. AgentBudget: 0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA

Identity layer, deployed on the same chain:

4. AgentIdentityRegistry: 0x2fFBC0cD1bcB74022cDc5Ee478ECf92547D2033F. Both December campaign agents are registered in it, linked to the AgentBudget above; the registrations and their read backs are recorded in tools/identity/registrations.json.
5. PayeeRegistry: 0x1988838d0a4432df9c38f7d4c0e4aea71af28fc8, deployed by contracts/script/DeployPayee.s.sol; the broadcast record is under contracts/broadcast.
6. PayeeIdentityGate: 0xb5b4726f096245ac75056e7649d72bed5587f763, deployed by the same script and broadcast record, reading the PayeeRegistry above.

Session layer, deployed on the same chain:

7. SessionKeys: 0xf16E620D4372EFf291f179d39f47a91783FFED88. The deployment and proof record is in SESSION_KEYS_EVIDENCE.md.
8. OttoSmartAccount: 0xDbe6353e4CE2Fb109cce59BC78299eD3326900bd, recorded in the same file.
9. DelegatedSessionKeys: 0x74fcfd6f91f821c51076bd8b972b2a0c35491679. The deployment and proof record is in DELEGATION_EVIDENCE.md.

The November 2026 deployment, SettleCheckout 0x6a041F98390e352Db4Cdd2CC255061246A43a048 and AgentBudget 0xa321Ef5A86f9E8e28226f0Ae7295987376c25dc7, is superseded for current use and kept in the record because BUILD_LIVE.md, QA_GATE.md and the live anchors of the prompt injection evaluation live there. REPRODUCE.md uses both.
