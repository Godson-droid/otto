# Reproduce Otto

Everything a judge needs to run Otto and re check its claims, in the order a first pass usually takes. Nothing here needs a key or any funds except where a step says so, and no step sends a live transaction except the app flows in the last section, which settle testnet tUSD8 only.

You need Foundry, Node 22 and pnpm.

## 1. Get the code

Clone the repository with its submodules, or run the submodule update after cloning, then install from the repo root. The Makefile target does both:

    make install

The contract libraries, forge std and OpenZeppelin, arrive as submodules under contracts/lib. The JavaScript packages arrive through pnpm workspaces: web, examples and packages/aevum.

## 2. Build and run the contract suites

    make check

That one target runs the contract build, the Shanghai opcode check in tools/check-shanghai.mjs, both test suites, and the TypeScript type check across the workspaces. To run the parts separately:

    make test        the unit and invariant suites, local, no network, no keys
    make test-fork   the fork suites against the real tUSD8 on a local fork of the Aevum testnet, read only against the public RPC

Reading the output: forge prints one result line per suite and a total. The pass mark is zero failures in every suite. At the December 2026 record the suite stood at 85 test functions: 65 unit tests, 7 invariant properties exercised over 128 runs and 5,120 stateful calls each, and 13 fork tests against the real tUSD8. The tree has grown since that record, with suites for the identity registry, the payee registry and the payee gate under contracts/test, so the current total is higher; judge by the failure count, which should read zero everywhere.

## 3. Rerun the prompt injection evaluation

    sh eval/run.sh

The script runs the two evaluation suites, contracts/test/fork/InjectionEvalFork.t.sol and InjectionEvalScaleFork.t.sol, on a local fork of the Aevum testnet against the real tUSD8. No live transaction is made and no funds are needed; the agent balance exists only inside the fork. The expected final line reads:

    Ran 2 test suites: 108 tests passed, 0 failed, 0 skipped

The captured output of the recorded run is kept at eval/results.txt, and every case is catalogued in eval/cases.md.

## 4. Re check the evaluation result without rerunning it

    node eval/verify-eval.mjs

One read only command. It sends no transaction and needs no key. It re tallies the recorded run in eval/results.txt, case by case, and then re reads from live chain state the anchors the evaluation rests on: budget 1 on the November AgentBudget, the mandate the evaluation budget mirrors, reading back per payment cap 0.75 tUSD8, total cap 1.25, spent 0.50 and not revoked; the four November live settlements at their exact amounts; and the live above cap refusal, whose transaction must read reverted and whose invoice must read unsettled. It prints one line per check. The expected last line reads:

    EVAL VERIFY: PASS. 108 cases, 20 paid exactly on the signed terms, 88 refused, 0 paid wrongly; the live mandate and the live refusal re read from chain state match the record.

## 5. Re read the December campaign evidence

Every figure in CAMPAIGN_EVIDENCE.md comes with its transaction hash, and every hash is on the public explorer at https://explorer-test.qday.info. Any settlement can be re read on the contract it names with two calls, settlementOf with the invoice id and isSettled with the invoice id and the amount. The automated pass that re read all 565 settlements, all 112 refusals, every budget spent total and the whole float is tools/campaign/campaign-verify.mjs, driven by the ledger at tools/campaign/ledger.jsonl, with its output kept at tools/campaign/verification.json. That script reads the project role env files, which are never committed, so in a fresh clone it stops at the env loading; the per record route below needs nothing but the public RPC. The one command route over everything (both campaigns, the identity registries, the session and delegation proofs, the MCP trial budgets and the evaluation) is `node verify-all.mjs` from the repo root: it needs nothing but the public RPC, prints a PASS or FAIL per section, and its expected last line reads VERIFY ALL: PASS. The challenge record is separate: mcp/scoreboard.md is generated from chain state by mcp/src/scoreboard.mjs and covers budgets 14, 15 and 16.

A worked example with no project files at all, from the November record in BUILD_LIVE.md, where the invoice ids are published. Flow 1 settled 1.00 tUSD8 for the payer on the November SettleCheckout:

    cast call 0x6a041F98390e352Db4Cdd2CC255061246A43a048 "settlementOf(bytes32)" 0xeba0d7f0dbd21b577eae9d97de997ade0468c6c50265cf738fa58a441054b5f6 --rpc-url https://rpc-test.qday.info
    cast call 0x6a041F98390e352Db4Cdd2CC255061246A43a048 "isSettled(bytes32,uint256)" 0xeba0d7f0dbd21b577eae9d97de997ade0468c6c50265cf738fa58a441054b5f6 1000000 --rpc-url https://rpc-test.qday.info

The first call returns the payer, the amount 1000000, the time and the quote hash. The second returns true at 1000000 and false at any other amount, which is the partial payment flaw staying closed on the live contract. The identity layer re reads the same way: agentIdOfWallet on the AgentIdentityRegistry at 0x2fFBC0cD1bcB74022cDc5Ee478ECf92547D2033F returns 1 for the first campaign agent wallet, 0xE7E60685BAB7024F3b4f2f0a84edb6ff7B8E1cBE, and getAgentWallet with 1 returns that wallet.

## 6. Run the app locally

Copy web/.env.example to web/.env.local and fill in the contract addresses, the December ones in README.md and ARCHITECTURE.md work as they stand, a WalletConnect project id, and a funded relayer key only if gasless payments through the app relay route are wanted. Then, from the repo root:

    pnpm install
    pnpm dev

The routes are the dashboard at /, pay to an address at /pay, the public invoice page at /pay/[invoiceId], request a payment at /request, the agent budget screen at /budget, sessions at /sessions, the Delegation page at /delegation, the Challenge page at /challenge, and receipts at /receipts/[orderId]. The home page live record, the Delegation page and the Challenge page read live chain state. The Challenge page also carries the attempts feed and a probe that needs no wallet and sends no transaction. Paying through the app settles real testnet tUSD8, so a wallet on chain 44005 holding testnet tUSD8 is needed for the payment flows; the December campaign wallets are the project own and their keys are not in this repository. The type check across the workspaces is pnpm typecheck, and it is part of make check above.
