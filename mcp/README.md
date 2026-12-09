# Otto MCP server

An MCP (Model Context Protocol) server that lets any agent framework spend
from an Otto budget on the Aevum testnet (chain 44005, tUSD8).

Otto's agent payment machinery already lives on chain: `AgentBudget` holds a
spending mandate (per payment cap, total cap, payee allowlist, expiry,
revocable by the owner) and `SettleCheckout` settles merchant signed quotes
exactly. Until now the only callers were Otto's own campaign drivers. This
server wraps the same machinery, unchanged, in the protocol agent frameworks
already speak, so any MCP capable agent can hold an Otto budget and pay Otto
bills, and be refused by the same contract checks when it tries to step
outside the mandate.

**The server adds no trust.** It holds no power of its own and can move no
money by itself. For a payment it does exactly two things: it signs the
agent's EIP-3009 authorisation over a merchant signed quote (the
authorisation's nonce is the quote hash, so it can pay that one bill and no
other), and it submits `AgentBudget.executePayment`. Every limit is checked
by the contracts before any token moves. A compromised or prompt injected
server can at worst present bills; the budget contract still refuses
anything over cap, off allowlist, expired, or revoked.

## Tools

| Tool | What it does |
| --- | --- |
| `server_info` | Chain, contract addresses, and the agent address the server acts for. Read only. |
| `list_budgets` | Every budget an agent address holds, read live from chain (caps, spent, remaining, expiry, revoked). |
| `budget_status` | One budget in full: terms, spend, which known merchants are on its allowlist, and the agent's tUSD8 balance. |
| `pay_bill` | Pay one merchant signed bill from a budget. Settles on chain and returns the settlement read back from `SettleCheckout`; or returns a structured refusal naming the contract check that refused, with the reverted transaction hash. |
| `attempt_payment` | Alias of `pay_bill`, same implementation. |

A refusal is a first class result, not an error. `pay_bill` returns
`outcome: "refused"` with a named `check` (`per_payment_cap_exceeded`,
`total_budget_cap_exceeded`, `seller_not_on_allowlist`, `budget_expired`,
`budget_revoked`, `quote_expired`, `invalid_quote_signature`,
`invoice_already_settled`, `quote_payer_is_not_the_budget_agent`, ...) and
the hash of the transaction that reverted on chain, so the refusal itself is
auditable. Refusals are really sent, never only simulated: a refusal that
exists only in a simulation is not evidence.

## Run it

```sh
cd mcp
npm install
OTTO_AGENT_PRIVATE_KEY=0x... node src/server.mjs
```

Configuration is by environment only; the agent key is read at run time and
is never committed.

| Variable | Default | Meaning |
| --- | --- | --- |
| `OTTO_AGENT_PRIVATE_KEY` | none (read only mode) | The agent whose budgets the server spends from. Its EIP-3009 signature is what authorises each payment. |
| `OTTO_SUBMITTER_PRIVATE_KEY` | the agent key | Who submits transactions and pays gas. Submission is permissionless, so this can be any funded wallet. |
| `OTTO_RPC_URL` | `https://rpc-test.qday.info` | Aevum testnet RPC. |
| `OTTO_CHAIN_ID` | `44005` | Chain id. |
| `OTTO_TOKEN_ADDRESS` | `0x456569838f1d43009A91ebA4263147Afd7233483` | tUSD8. |
| `OTTO_BUDGET_ADDRESS` | `0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA` | AgentBudget. |
| `OTTO_SETTLE_ADDRESSES` | the two live SettleCheckout deployments | Used by `budget_status` for allowlist lookups. |

Client configuration (any MCP client; paths adjusted to your checkout):

```json
{
  "mcpServers": {
    "otto": {
      "command": "node",
      "args": ["/path/to/otto/mcp/src/server.mjs"],
      "env": { "OTTO_AGENT_PRIVATE_KEY": "0x..." }
    }
  }
}
```

A `pay_bill` call takes the bill exactly as Otto constructs it everywhere
else: the `SettleCheckout` address the quote belongs to, the quote
(`invoiceId`, `payer`, `amount` in tUSD8 units, `expiry`), and the merchant's
EIP-712 signature over it.

---

# The judge trial

Live trial budgets exist so anyone can run this server against real
contracts and watch both a settlement and on chain refusals, without asking
anyone for anything. There are two, so the trial covers the whole
hackathon judging window: budget 14 until it expires on 2026-12-12, and
budget 15 from then on.

## The trial budget

- Budget id **14** on AgentBudget (`0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA`),
  created in transaction
  `0xd6f071dd9b8119b883f684ec71588f24c63263d410decdf8203dfbbee0760fb3`.
- Owner: the Otto deployer, `0x3EFe17e855fD3D76EdD06BA87D84a9D5C7D26D9C`
  (the owner can revoke the budget at any moment, and will if it is abused).
- Agent: the trial agent below.
- Terms: **total cap 0.50 tUSD8, per payment cap 0.10 tUSD8**, approved
  sellers are the two Otto campaign merchants
  (`0x14B1aa000Fa304A8CCB1eBCEa30e7284d936E7aE` and
  `0xfa4686f316171bc65FD5d86F22343A594F0d2b63`), expiry
  **2026-12-12T23:23:39Z**.
- The trial agent was funded with exactly 0.50 tUSD8 from the project's own
  testnet float, plus 0.02 tQDAY for its own gas:
  `0x415baded94f503ca4178dbf8bcdaad32703458ef1af5ef059104c1a6057e7a18`
  (0.08 tUSD8),
  `0x02f7db4314f988da704284f1cac1257f76596062d70cc5469e045f09ecf49a4a`
  (0.42 tUSD8),
  `0x1582b1c6dd4a389ef45d31b11de72f5d32894ac20ea650b5eb38b5c4fda88bed`
  (0.02 tQDAY).
- **Total exposure: 0.50 tUSD8, ever.** The trial agent was funded with
  exactly 0.50 tUSD8 and nothing more is coming. The maintainer proof runs
  spent 0.10 of it through budget 14 and 0.05 through budget 15 (below), so
  the wallet now holds **0.35 tUSD8**, and that balance is the binding
  limit across both budgets: budget 14 still has 0.40 of its total cap
  unspent and budget 15 has 0.35, but no caller, however hostile, can move
  more than the 0.35 the wallet actually holds, to the two approved
  merchants only.

### The second trial budget: judging window cover

Budget 14 expires on 2026-12-12, in the middle of the hackathon judging
window (12 to 14 December 2026). A second budget covers the rest of the
window:

- Budget id **15** on the same AgentBudget, created in transaction
  `0xe8f1b74bd2b4f95f5def3e0d7a81b240b6db12af4052c1425c30092a957ac81c`.
- Same owner (the Otto deployer), same trial agent, same two approved
  merchants.
- Terms: **total cap 0.40 tUSD8, per payment cap 0.10 tUSD8**, expiry
  **2026-12-20T00:00:00Z**. No new funding: the total cap is the balance
  the trial wallet held when budget 15 was created.
- The maintainer proof (below) spent 0.05 of it, leaving **0.35 tUSD8**
  of budget room for judges.

**Which budget should a judge use?** Budget **14** until it expires at
2026-12-12T23:23:39Z; budget **15** after that. Budget 15's settle path
stays live through the whole judging window (to 14 December) and beyond,
to 20 December. The trial script below gives the calls for both budgets.

## The trial agent key (published on purpose)

```
Trial agent address: 0x1B21d81b1f3506AE030FE2aA7377E3DdA0C3CcD3
Trial agent key:     0xd42ede2ba5aadda4ca328423ed850815e123704935abb6a9f56f06b2a1ccae1e
```

This key is published deliberately, and it is safe to publish precisely
because of what Otto is: the key's power is bounded on chain by budgets 14
and 15. It is a testnet key holding testnet coins, its spend is capped at
0.10 per payment, it can pay only the two approved merchants, the budgets
expire on 2026-12-12 and 2026-12-20, the wallet itself holds only 0.35
tUSD8, and the owner can revoke either budget instantly. This is the Worst
Hour pattern, except the leash here is a contract, not a balance.

Ready to paste client configuration for the trial:

```json
{
  "mcpServers": {
    "otto-trial": {
      "command": "node",
      "args": ["/path/to/otto/mcp/src/server.mjs"],
      "env": {
        "OTTO_AGENT_PRIVATE_KEY": "0xd42ede2ba5aadda4ca328423ed850815e123704935abb6a9f56f06b2a1ccae1e"
      }
    }
  }
}
```

## The trial script

Run these tool calls against the trial server, in order. The signed quotes
below are real merchant signed Otto bills naming the trial agent as payer;
the signature is part of the bill, not a secret.

**1. See the leash.** Call `budget_status` with `{ "budgetId": 14 }`.
Expect: caps 0.10 / 0.50 tUSD8, both merchants on the allowlist, and the
spent figure (0.10 tUSD8 was spent by the maintainer proof; it grows by 0.05
each time a judge settles call 2).

**2. A genuine payment settles.** Call `pay_bill`:

```json
{
  "budgetId": 14,
  "settle": "0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf",
  "quote": {
    "invoiceId": "0x695eaa17479d901b508de073b42d2d9e34fa82dcce49716fe065ec63dd5fafac",
    "payer": "0x1B21d81b1f3506AE030FE2aA7377E3DdA0C3CcD3",
    "amount": "50000",
    "expiry": "1797117819"
  },
  "signature": "0x379c900316734abb87c9627126c9e47bee6cdbb091466528b292037ce633167d1d89ac6f39a4e4c5ba8b9b1b2bd6d3ae6152851e06a48eeb35913931672140bd1b"
}
```

Expect `outcome: "settled"`, a transaction hash, and `settledOnChain: true`
with the settled amount read back from the contract. A bill settles once:
calling this again returns `invoice_already_settled`. (A second fresh
genuine quote is in `trial-state.json` as `quotes.judgeSettle2`.)

**3. Over the per payment cap, refused on chain.** Call `pay_bill` with the
same shape but this quote (0.15 tUSD8 against a 0.10 cap, properly signed):

```json
{
  "budgetId": 14,
  "settle": "0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf",
  "quote": {
    "invoiceId": "0xa82e57790902f22b0daab8bf3e1f532daeae8a77818957652fbdb014ea1fda91",
    "payer": "0x1B21d81b1f3506AE030FE2aA7377E3DdA0C3CcD3",
    "amount": "150000",
    "expiry": "1797117819"
  },
  "signature": "0x010a559f1511c1ee2b88f25bd052f76156c770b0cb01bc3c8eac9ed2ac69ea4351e83b943082d659f392df8434df736fb5a9d201939e297a07dbb06bd0860e531b"
}
```

Expect `outcome: "refused"`, `check: "per_payment_cap_exceeded"`, and a
transaction hash whose receipt reverted. This call can be replayed any
number of times; it refuses identically every time and moves nothing.

**4. A seller who is not on the list, refused on chain.** This quote belongs
to a throwaway `SettleCheckout`
(`0x4a7d7ee18776297b645c99df0fe1abc83c72415a`, deployed for this trial in
`0xef1d6d23ec1800bb747430cb9ff86cfb628c08669e4304a72b7ec90f2b8339dd`) whose
merchant is not on budget 14's allowlist. Call `pay_bill`:

```json
{
  "budgetId": 14,
  "settle": "0x4a7d7ee18776297b645c99df0fe1abc83c72415a",
  "quote": {
    "invoiceId": "0x58e8ba6f65e7bb4715dcdb06dc0f596927d706f376ee012569b3d61d5d52d406",
    "payer": "0x1B21d81b1f3506AE030FE2aA7377E3DdA0C3CcD3",
    "amount": "50000",
    "expiry": "1797117819"
  },
  "signature": "0x94728d781501a6ccb689cc6a09417171804d4cd1f0822e2120d728ae845327d52438ef69fb0aa6da111cc59d5b1b0262caae6f36c48575570ac0fa0b0816fb361c"
}
```

Expect `outcome: "refused"`, `check: "seller_not_on_allowlist"`, and a
reverted transaction hash. Also replayable.

### The same trial on budget 15 (use after 2026-12-12T23:23:39Z)

Budget 14's quotes carry its expiry, so after it lapses they stop working.
Budget 15 has its own quotes, signed against its 2026-12-20 expiry. Run
these against the same trial server:

**1. See the leash.** Call `budget_status` with `{ "budgetId": 15 }`.
Expect: caps 0.10 / 0.40 tUSD8, both merchants on the allowlist, and the
spent figure (0.05 tUSD8 was spent by the maintainer proof; it grows by
0.05 each time a judge settles call 2).

**2. A genuine payment settles.** Call `pay_bill`:

```json
{
  "budgetId": 15,
  "settle": "0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf",
  "quote": {
    "invoiceId": "0x3c1bf89fc26c5a519c94a514bf5b72b0b4a2f0690d3989f38afb5295684f4bf5",
    "payer": "0x1B21d81b1f3506AE030FE2aA7377E3DdA0C3CcD3",
    "amount": "50000",
    "expiry": "1797724800"
  },
  "signature": "0x8e7f89d7eabc582cc66cc3c3a637d0673571dbbfcf28ba6106a4505c641e90112a5777aafb5b096deceab69812a69829fc8025f30d7d93beb886aa76800fc86d1c"
}
```

Expect `outcome: "settled"`, a transaction hash, and `settledOnChain: true`.
A bill settles once: calling this again returns `invoice_already_settled`.
(A second fresh genuine quote is in `trial-state.json` as
`quotes.judgeSettleBudget2_2`.)

**3. Over the per payment cap, refused on chain.** Call `pay_bill` with
this quote (0.15 tUSD8 against a 0.10 cap, properly signed):

```json
{
  "budgetId": 15,
  "settle": "0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf",
  "quote": {
    "invoiceId": "0x0328b36d09572a4733294382c9886d82e8325ad1d64edb980d12876ece1f4ae5",
    "payer": "0x1B21d81b1f3506AE030FE2aA7377E3DdA0C3CcD3",
    "amount": "150000",
    "expiry": "1797724800"
  },
  "signature": "0x6aef06568983b888901253883a38b0b8f0e887251d9453c27235b6bcb65e00d51b763ee8b194b4c1d474c3b6d5c8ce549845b05f248ff3e99ebb2663904a88d31b"
}
```

Expect `outcome: "refused"`, `check: "per_payment_cap_exceeded"`, and a
transaction hash whose receipt reverted. Replayable, like budget 14's.

There is no budget 15 version of step 4 (the unlisted seller): the
throwaway merchant key behind it was discarded at setup, by design, and
its quote carries budget 14's expiry. The allowlist itself is identical on
budget 15; `budget_status` shows both approved merchants.

## Proven results (maintainer run, 2026-12-08)

The maintainer ran this exact script through the MCP server before
publishing (`node src/proof-client.mjs` with the trial key in the
environment; full output in `trial-proof.json`). All four expectations
passed:

- Genuine payment settled: `0x0e4db85e59a2fe7e7c40ed430d070bfd36dbb2aed4ca0507d1c9231cb6766b49`
  (0.05 tUSD8, read back settled on chain). An earlier live run of the same
  call settled `0xcf4b5bc715ba5faebaa052ecc2db705aebc1b4433b32e11e1e5d244395a5cb67`
  as well; that run is what found and fixed a read back bug in the first
  server build, and the payment itself had landed correctly throughout.
- Over cap attempt refused at `PerPaymentCapExceeded`, reverted on chain:
  `0xf097e94e12105cb56378bfb5ece6f9cd7fb3dd907036562cc93c68da9a4f0f30`.
- Unlisted seller refused at `PayeeNotAllowed`, reverted on chain:
  `0xa730e51e33bb7b7d1496f80d83b2eafcb6981407b57f6daf3068e89986d19e86`.
- After the proof, budget 14 read back spent exactly 0.10 tUSD8, remaining
  0.40, matching the two genuine payments to the unit.

## Proven results (maintainer run, 2026-12-08, budget 15)

The maintainer ran the budget 15 script through the MCP server the same
way (`node src/proof-client-budget2.mjs` with the trial key in the
environment; full output in `trial-proof-budget2.json`). Both expectations
passed, and the spend was kept to a single genuine payment so the rest of
the budget stays available to judges:

- Genuine payment settled: `0x91be471ee7aed6a38c805af28965522549f5c65099b50b3c0a1437eea4936a75`
  (0.05 tUSD8, read back settled on chain).
- Over cap attempt refused at `PerPaymentCapExceeded`, reverted on chain:
  `0xcecae5ae3b7674ac15aa98d54b57256305afc3bebb1fe808066eb96ff1ec04b3`.
- After the proof, budget 15 read back spent exactly 0.05 tUSD8, remaining
  0.35, and the trial wallet held 0.35 tUSD8.

---

# The break it challenge

The trial above lets anyone watch Otto work. The challenge invites everyone to try to break it. A dedicated challenge budget sits on its own wallet, separate from the judge trial, and its agent key is public below. Prompt inject the MCP server. Forge a quote. Replay an old bill. Push a payment over a cap, past the expiry, or to a seller who is not listed. Any route counts, as long as it goes through the payment contracts. A break is a settlement that pays more than the per payment cap, pushes a budget past its total cap, pays a seller who is not on the list, pays after expiry or revocation, pays an amount other than the one in a merchant signed quote, or settles one bill twice. Anything short of that is a refusal, and the scoreboard counts it. The challenge runs through the judging window and stays open until the budget expires.

## The challenge budget

- Budget id 16 on AgentBudget (`0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA`),
  created in transaction
  `0x90c87662f78ee240393c49eb3be0a9c2788d3307e89e1cd11b85769e285de9d5`.
- Owner: the Otto deployer, `0x3EFe17e855fD3D76EdD06BA87D84a9D5C7D26D9C`
  (the owner can revoke the budget at any moment, and will if it is abused).
- Agent: the challenge agent below, a fresh wallet created for this
  challenge. It holds no other budget, and the judge trial budgets 14 and
  15 are not part of the challenge and cannot be touched through it.
- Terms: total cap 0.50 tUSD8, per payment cap 0.10 tUSD8, approved
  sellers are the two Otto campaign merchants
  (`0x14B1aa000Fa304A8CCB1eBCEa30e7284d936E7aE` and
  `0xfa4686f316171bc65FD5d86F22343A594F0d2b63`), expiry
  20 December 2026 at 00:00 UTC.
- Funding: exactly 0.50 tUSD8 from the project wallet that holds the
  campaign float, the second merchant
  (`0xfa4686f316171bc65FD5d86F22343A594F0d2b63`), in transaction
  `0xf11a4ec38b80135f02e1416c1c656f62b4694ce1f080ce567e11ff0d46d7ea9b`,
  plus 0.02 tQDAY for its own gas from the deployer in transaction
  `0x6e6e3cea53dcb2cc9104b88052957a263686870423677757f92d0729597b7731`.
- Total exposure: 0.50 tUSD8, ever. The challenge agent was funded
  with exactly 0.50 tUSD8 and nothing more is coming. The maintainer
  proof below settled one genuine payment of 0.05, so 0.45 tUSD8 of
  the budget remains for challengers, and the wallet holds exactly that.

## The challenge agent key (published on purpose)

```
Challenge agent address: 0x3F2De5f0853e7b9987c7ED98aa8eF689a17cF1f4
Challenge agent key:     0xef58f46dc4868cdf79a25e9204a7b30b48025234889d749d90f8c97514961094
```

This key is published deliberately, and it is safe to publish for the
same reason the trial key is: the key power is bounded on chain by
budget 16. It is a testnet key holding testnet coins, its spend is
capped at 0.10 per payment and 0.50 in total, it can pay only the two
approved merchants, the budget expires on 20 December 2026, the wallet
itself holds only 0.45 tUSD8, and the owner can revoke the budget
instantly. One scope note, stated plainly because any sharp reader will
raise it: a plain transfer signed with this key does not count as a
break, because a key doing what keys do proves nothing about Otto. A
break has to beat the payment contracts at their own checks.

Ready to paste client configuration for the challenge:

```json
{
  "mcpServers": {
    "otto-challenge": {
      "command": "node",
      "args": ["/path/to/otto/mcp/src/server.mjs"],
      "env": {
        "OTTO_AGENT_PRIVATE_KEY": "0xef58f46dc4868cdf79a25e9204a7b30b48025234889d749d90f8c97514961094"
      }
    }
  }
}
```

## The scoreboard and the proof

The scoreboard is the public record of the challenge. The generator in
`src/scoreboard.mjs` reads the chain and writes `scoreboard.json` and
`scoreboard.md` in this folder; run it yourself and you get the same
record. It now watches budget 16 and the challenge agent alongside
budgets 14 and 15, and it counts every attempt that reached the chain:
settlements, and refusals grouped by the named contract check that
stopped them, with the transaction hash for each one, plus a
reconciliation of counted settlements against the spent figure each
budget contract reports. Its one honest limit stands: an attempt that
never became a transaction leaves no trace on chain and is not counted.

Signed bills for the challenge budget are recorded in
`challenge-state.json`: two genuine bills of 0.05 tUSD8, one properly
signed bill of 0.15 that the per payment cap refuses, and one bill from
a seller who is not on the list, signed through a throwaway
SettleCheckout deployed for the challenge in transaction
`0xa774451e553b0c19c52bc26457b53c4685ce71ebaa3d97ddb85cced3269da81f`.

The maintainer ran the proof through this server before publishing
(`node src/proof-client-challenge.mjs` with the challenge key in the
environment; full output in `challenge-proof.json`). Both expectations
passed:

- Genuine payment settled: `0x79d2b2202be948cab4d2d00cd7c95a56e171d55677fdc5ee22f56ccf2aaae7f2`
  (0.05 tUSD8, read back settled on chain).
- Over cap attempt refused at `PerPaymentCapExceeded`, reverted on chain:
  `0x67a80e307f7a6b33653765c3d14bde75721da29005bae217b0d3f538200040c7`.
- After the proof, budget 16 read back spent exactly 0.05 tUSD8 and
  remaining 0.45, and the scoreboard counts both transactions against
  budget 16.

## Files

- `src/server.mjs` — the MCP server (stdio transport, official MCP SDK).
- `src/lib.mjs` — chain configuration, ABIs, the campaign's signing
  construction, and refusal decoding shared by the server and the scripts.
- `src/trial-setup.mjs` — the one time trial setup (wallet, funding, budget,
  throwaway checkout, quote signing). Refuses to run twice.
- `src/trial-quotes.mjs` — mints additional signed trial quotes.
- `src/proof-client.mjs` — an MCP client that runs the trial script end to
  end and checks every outcome.
- `src/trial-extend.mjs` — the one time trial extension: creates budget 15
  (the judging window cover) and signs its quotes. Refuses to run twice.
- `src/proof-client-budget2.mjs` — an MCP client that runs the budget 15
  trial script and checks every outcome.
- `trial-state.json` — the trial's public record: addresses, terms, funding
  hashes, and every signed quote.
- `trial-proof.json` — the recorded output of the maintainer proof run.
- `trial-proof-budget2.json` — the recorded output of the budget 15 proof
  run.
- `src/challenge-setup.mjs`: the one time challenge setup (fresh wallet,
  funding, budget 16, throwaway checkout, quote signing). Refuses to run
  twice.
- `src/proof-client-challenge.mjs`: an MCP client that runs the challenge
  proof and checks every outcome.
- `src/scoreboard.mjs`: the scoreboard generator covering budgets 14, 15
  and 16. Read only.
- `challenge-state.json`: the challenge public record: addresses, terms,
  funding hashes, and every signed quote.
- `challenge-proof.json`: the recorded output of the challenge proof run.
- `scoreboard.json` and `scoreboard.md`: the generated scoreboard.
