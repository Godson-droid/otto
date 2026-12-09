# Otto

Otto is a payment app for freelancers and small merchants on the Aevum testnet, built for the Aevum Builder Challenge. A seller sends a buyer one exact bill. The buyer pays that exact amount in tUSD8, with their own wallet or with a signed authorisation that needs no gas token at all. An AI agent can also be given a small, capped budget to pay approved bills on the owner's behalf, and the owner can take that budget back at any moment.

## Why Otto exists

The starter checkout most teams begin from has a real flaw, documented by its own authors: anyone can pay any amount on any order and the order is marked paid. Pay a fraction of a bill and the seller's screen says settled, while the real buyer is blocked. Otto is built so that can never happen. A bill only settles when the full quoted amount arrives from the buyer named on the quote, before the quote expires.

## How a payment works

1. The merchant creates a quote: an invoice id, the buyer's address, the exact amount and an expiry, signed with the merchant's key.
2. The buyer pays in one of two ways. The standard way is a normal wallet payment. The gasless way is a signed authorisation on tUSD8 itself, sent in by a relayer, so a buyer holding no gas token can still pay.
3. The contract checks the signature, the amount, the buyer and the expiry before moving any money. Anything short, late, replayed or from the wrong person is rejected.
4. Settlement is only ever reported together with its amount. There is no bare paid flag to fool, and sending tokens straight to the merchant settles nothing.

## What is built

- The contract suite stands at 285 tests, all passing: 164 unit tests and 121 fork tests against the real tUSD8. The unit suites include the negative suites that prove the starter checkout flaw is closed and that every budget, session, identity and delegation limit bites on its own, including every attempt to delegate wider than a parent session. The invariant properties state the safety claims of the design and are exercised over thousands of stateful calls with zero reverts: caps are never exceeded, cap accounting always matches an independent tally, no tampered payment ever settles, nothing settles under a revoked or expired budget, and funds are conserved.
- AgentBudget in short: an owner grants one named agent a total cap, a per payment cap, a payee allowlist and an expiry, revocable at any moment. The contract holds no funds and marks nothing paid; it only checks the limits and forwards the agent's own signed authorisation to SettleCheckout.
- The identity layer: AgentIdentityRegistry gives each agent an on chain identity in the shape of the ERC 8004 identity registry, and PayeeRegistry does the same for sellers. PayeeIdentityGate is the one lookup payment flows gate on: it answers whether an address is a registered payee, and it fails closed, so an unregistered address, a registry that cannot be read, or readings that disagree all answer no, and the gate itself never reverts. No official ERC 8004 registry is open on Aevum yet, so Otto runs its own registries in that shape, and the gate is the seam where the official registry will be adopted. The full record is in IDENTITY_REGISTRY.md.
- Session keys and the smart account: SessionKeys lets an owner issue a dedicated key a narrower scope still, with its own seller list, a cap on each payment, a total cap and an expiry, revocable instantly, and every payment also passes the payee identity gate. In its live proof the contract settled four payments and six refusal attempts reverted against it, covering caps, an unlisted seller, an unregistered seller, expiry and revocation. OttoSmartAccount paid through the platform ERC 4337 bundler twice, once creating its own session and once paying directly in one batched operation. The full record is in SESSION_KEYS_EVIDENCE.md, and the app carries a session screen where an owner issues, watches and revokes sessions.
- Delegation: DelegatedSessionKeys lets a session key hand down a narrower copy of itself. A session can delegate a child session to another key, and a child can delegate a grandchild, under one rule: delegation can only narrow. The child seller list must be a subset of the parent list, its caps no larger, its expiry no later, and any attempt to delegate wider reverts at creation. Spend is shared, so a payment by any descendant counts against the total cap of every ancestor, a live session can be tightened without being revoked, and revoking a session kills its whole subtree at once. The full record is in DELEGATION_EVIDENCE.md. The app carries a Delegation page that reads the proof sessions live and shows the trees, the narrowing against each parent, the shared accounting and the refusal moments.
- The adversarial evaluation: 108 prompt injection cases run against the real contracts on a fork, where a hostile instruction tries to get an agent to pay the wrong person, the wrong amount, or outside its budget. 20 cases settled exactly on the signed terms, 88 were refused at named contract checks, and none paid wrongly. See PROMPT_INJECTION_EVAL.md and eval/.
- The MCP server: the repository ships a Model Context Protocol server in mcp/ that wraps the budget machinery, so any agent framework that speaks MCP can spend from an Otto budget. Its tools list an agent's budgets, read a budget's caps, spend and remaining allowance, pay a bill against it, and report every refusal as a named result with the reverted transaction attached. Two judge trial budgets are open on AgentBudget for a dedicated trial agent whose key is published in mcp/README.md: budget 14, capped at 0.10 tUSD8 per payment and 0.50 in total, with 0.40 remaining, and budget 15, capped at 0.10 per payment and 0.40 in total, with 0.35 remaining, expiring on 20 December 2026 so the trial runs through the judging window. Budget 16 is the separate break it challenge budget on its own challenge wallet, capped at 0.10 tUSD8 per payment and 0.50 in total, with 0.10 spent and 0.40 remaining, expiring on 20 December 2026. Its agent key is also published in mcp/README.md, and the public record is the scoreboard in mcp/scoreboard.md. Across budgets 14, 15 and 16 the scoreboard counts 17 attempts that reached the chain: 5 settlements, 12 refusals, and 1.00 tUSD8 the refused attempts tried to move and could not. A later round of nine attempts against budget 16 came through the published challenge key: one genuine bill settled and eight were refused, including an expired authorisation and an authorisation written short of the bill amount.
- The web interface, built on the Viola UI design system: dashboard, pay to an address with an identity check, payment requests with share links and scan codes, the public invoice page, the agent budget screen, the session keys screen, the Delegation page and the Challenge page. The home page carries a live record section that derives the campaign totals from chain state and shows refusals by decoded check, the live Budget 16 state and recent activity. The Challenge page carries the challenge invitation and published key, Budget 16 read live, an attempts feed read from chain, and a probe that replays real refused calls without a wallet and shows the contract answer. See BUILD_UI.md.
- All nine contracts are deployed on the Aevum testnet and the source of every one is verified on the chain explorer, with the deployed bytecode matched against the project's own build before verification. The verification record is in EXPLORER_VERIFICATION.md. Every flow has been run live, with every settlement read back from chain state and every balance reconciling to the unit. The November record is in BUILD_LIVE.md, and an independent check of it is in QA_GATE.md.
- In December 2026 the contracts were redeployed fresh and exercised in two live campaigns: 2,147 settlements in total, 565 in the first campaign and 1,582 in the second, worth 41.448143 tUSD8 in gross volume, plus 224 refused attempts, 112 in each campaign, spread across all nine refusal classes, every one verified from chain state, with the float reconciling to the unit. The complete record, with every transaction hash, is in CAMPAIGN_EVIDENCE.md.
- One command re verifies the campaign and proof record: node verify-all.mjs, run from the repo root, re reads both campaigns, the identity registries and the gate, the session key and smart account proofs, the delegation proof, the two trial budgets and the prompt injection evaluation from chain state, and prints VERIFY ALL: PASS as its final line when every section matches its record. The full run takes about 108 seconds. The challenge scoreboard is separate and is generated from chain state in mcp/.

## Live on the Aevum testnet

Chain 44005, RPC https://rpc-test.qday.info, explorer https://explorer-test.qday.info.

Current deployment, fresh on 6 December 2026, all nine contracts source verified on the explorer:

- SettleCheckout, first merchant: 0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf
- SettleCheckout, second merchant: 0x91ABE344F88c312362bB9DE5a1E71B1461971b67
- AgentBudget: 0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA
- AgentIdentityRegistry: 0x2fFBC0cD1bcB74022cDc5Ee478ECf92547D2033F
- PayeeRegistry: 0x1988838D0A4432Df9C38f7D4C0e4AEa71Af28fC8
- PayeeIdentityGate: 0xB5B4726F096245aC75056E7649d72bed5587f763
- SessionKeys: 0xf16E620D4372EFf291f179d39f47a91783FFED88
- OttoSmartAccount: 0xDbe6353e4CE2Fb109cce59BC78299eD3326900bd
- DelegatedSessionKeys: 0x74fcfd6f91f821c51076bd8b972b2a0c35491679

The token is tUSD8 at 0x456569838f1d43009A91ebA4263147Afd7233483.

The December campaign record, including the deploy transactions, all 2,147 settlement hashes and all 224 refusal hashes, is in CAMPAIGN_EVIDENCE.md, with the drivers and ledgers in tools/campaign/ and tools/campaign2/.

The November deployment (SettleCheckout 0x6a041F98390e352Db4Cdd2CC255061246A43a048, AgentBudget 0xa321Ef5A86f9E8e28226f0Ae7295987376c25dc7) ran the original four flows: a standard payment of 1.00 tUSD8 (0x5f9d74d46e48294ab96edc6cdcdbf149b1df9d6bd76340ce3301ffaa1e9425a1), a requested payment of 0.75 (0x161138b510b5692292cb0cab531e49bd5bbceaef802550c5168128c91838f064), a gasless scan and pay of 0.50 submitted by a relayer (0x2131028ee3739f6c000a5138db5a7ca8237e3c8fb02015caa03c4f6f5a76a294), an agent payment of 0.50 inside its budget (0xc711fb176f6568f1379ba28a199d67d04d23d4bedd54f4c71f0115bf9c8cfd2c), and a 1.00 agent payment attempt the chain refused because it broke the 0.75 per payment cap (0xc54aba508a00a65f038a9edaea902b8419ceac1630ebf115d675721b00a37665).

## How it fits together

The merchant's key signs a quote off chain. SettleCheckout is the only place settlement truth lives: it verifies the quote signature, the exact amount, the named payer and the expiry, then moves tUSD8 straight to the merchant and records the settlement with its amount. The gasless path adds a signed authorisation on tUSD8 itself (the EIP 3009 transferWithAuthorization message), with the quote hash as its nonce, so a relayer can submit it and the payer needs no gas token. AgentBudget sits in front of that same gasless path for agent payments: it checks the budget, the caps, the allowlist and the expiry first, and only then forwards the agent's authorisation to SettleCheckout. The web app reads settlement state and events from the chain, signs quotes and authorisations in the payer's wallet, and offers a relay route that rechecks both signatures before it spends any gas.

## Run it yourself

You need Foundry, Node 22 and pnpm.

1. Clone this repo with its submodules, or run the submodule update after cloning.
2. Contracts: use the Makefile at the repo root. The unit tests need no network and no keys; the fork tests read the public Aevum RPC. Only the live deployment and proof scripts need keys, and they read them from .env and .env.live at the repo root, which are never committed.
3. Verify the live record: run node verify-all.mjs from the repo root. It needs no keys, re reads the campaign, identity, session, delegation, trial and evaluation records from chain state, and ends with VERIFY ALL: PASS when all of it matches.
4. Web: copy web/.env.example to web/.env.local and fill in the contract addresses (the live ones above work), a WalletConnect project id, and a funded relayer key if you want gasless payments through the app. Then install from the repo root and start the web app.

The Makefile targets are documented in the Makefile itself: check runs the build, the Shanghai opcode check and both test suites.

## Layout

- contracts: the Foundry contracts and tests.
- packages/aevum: chain configuration, ABIs and helpers shared across the app.
- examples: small TypeScript programs, including a setup checker and a gasless payment relay.
- web: the Next.js interface. The modules under web/src/server derive the live record, attempts feed and probe answers from chain state, the routes under web/src/app/api serve those reads, and web/scripts/build-campaign-index.mjs builds web/src/server/campaign-index.json from the two frozen campaign ledgers. The index only locates records; the figures are read from the chain.
- verify-all.mjs: the one command verifier at the repo root. It re reads the campaigns, the identity layer, the session proofs, the delegation proof, the MCP trial budgets and the evaluation from chain state and prints VERIFY ALL: PASS when every record matches.
- mcp: the Model Context Protocol server, its client examples, the judge trial and challenge guide, and the generated scoreboard in scoreboard.md and scoreboard.json. See mcp/README.md.
- tools/campaign and tools/campaign2: the drivers, ledgers, summaries and verification output of the two December 2026 live campaigns. See CAMPAIGN_EVIDENCE.md.
- tools/identity: the registration drivers and the machine readable record of the identity layer. See IDENTITY_REGISTRY.md.
- tools/session: the session key and smart account proof drivers and ledger. See SESSION_KEYS_EVIDENCE.md.
- tools/delegation: the delegated session proof drivers and ledger. See DELEGATION_EVIDENCE.md.
- eval: the prompt injection evaluation harness, its case catalogue and its recorded results. See PROMPT_INJECTION_EVAL.md.

## Credit

Based on Aevum Starter Kit by the QDay team, used under its MIT licence. The kit's licence and notices are kept in this repository.

The web interface is built on the Viola UI design system by Kseniya Savitsyna (violaui.com), free tier, used under the maker's licence for personal and commercial projects. Viola's token file ships unedited in web/src/styles/viola-tokens.css, and the maker's free agent pack is kept in design/ for reference.
