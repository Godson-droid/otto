# Otto — Demo Video Script (v4, December 2026)

Format: 1080p H.264, narration (British male voice, Magnus) plus burned in captions.
Target length: about 3:10 (hard limit 3:30).
Covers: the problem and the kit flaw · the signed quote fix · request and gasless pay · the agent budget and the on chain refusal · session keys, identity and the smart account · the live record on the home page · delegation, live tightening and the cascade revoke · the break it challenge on Budget 16 · the first attack round · the no wallet probe · the close.

This is the fourth cut. The spine is unchanged from v3: exact bills paid exactly, the budget leash, and refusal as the product. Scenes 1 to 5 compress the v3 material; scenes 6 to 10 are new and cover what shipped after v3 was cut: the live record, the Delegation page, the Challenge page, the attack round and the probe. Nothing in this video is mocked: the app shots are the real production build reading the live Aevum testnet deployment, the new captures were taken from otto-rust-gamma.vercel.app on 9 December 2026, the probe answer on camera was produced live by the page during capture, and the explorer shots are the real transactions.

Key facts used on camera (all verified from chain state at production time):

| Fact | Value | Source |
|---|---|---|
| Campaigns | 2,147 settlements, 224 refusals, 41.448143 tUSD8 gross, every one verified from chain state | CAMPAIGN_EVIDENCE.md, verify-all.mjs |
| Test suite | 285 tests passing, zero failures (164 unit, 121 fork) | repo test suite |
| Prompt injection evaluation | 108 cases: 20 settled exactly, 88 refused, none paid wrongly | PROMPT_INJECTION_EVAL.md |
| DelegatedSessionKeys | 0x74fcfd6f91f821c51076bd8b972b2a0c35491679 | DELEGATION_EVIDENCE.md |
| Delegation proof | root 0.04 per payment and 0.12 total; child settled 0.02, grandchild settled 0.01, root spent rose by both; live tightening refusal 0x290fce0297cfacc0791b91d42b3d5ea4760f270e51b024c98ad6a09bd985d4bf; cascade refusal after root revoke | DELEGATION_EVIDENCE.md, app Delegation page |
| Budget 16 (challenge) | per payment cap 0.10, total cap 0.50, spent 0.10, 0.40 open, expiry 20 December 2026, challenge agent 0x3F2De5f0853e7b9987c7ED98aa8eF689a17cF1f4, key published in mcp/README.md and in the app | mcp/challenge-state.json, chain read |
| Attack round | 9 transactions from the published challenge key straight to AgentBudget: 1 genuine bill settled (0.05), 8 refused at named checks (expired authorisation, short pay authorisation, AlreadySettled, PerPaymentCapExceeded, PayeeNotAllowed, InvalidQuoteSignature twice, PayerNotAgent) | chain state, mcp/scoreboard.md |
| Trial and challenge totals | 17 attempts, 5 settlements, 12 refusals, 1.00 tUSD8 kept safe | mcp/scoreboard.md |
| Probe | replays a real recorded call read only; over cap scenario answers PerPaymentCapExceeded (0.15 offered against the 0.10 cap), recorded transaction 0x67a80e307f7a6b33653765c3d14bde75721da29005bae217b0d3f538200040c7 | app Challenge page, captured live |
| Camera budget (v2, reused in scene 4) | Budget 7: total cap 1.25, per payment cap 0.75; settled 0.50, 0x92eb66fd372d41771bd0bc62bda1130d301347eca68c5886a6983adaec611143; refused 1.00, 0xe2a9d8ce53c67cb7ebeb61a27fe69c2baba51538b38e79c21234b0aa082642fb | camera proof record |

## Shot list and narration

### Scene 1 — Hook · the problem and the answer

Visual: The merchant dashboard against the live deployment. Reuse v2 shot v1-dashboard.png and the v3 scene 1 audio verbatim.

Narration: "Freelancers and small merchants are starting to bill in stablecoins. But the checkout most teams build on has a dangerous flaw: anyone can pay any amount on any order, and the order is marked paid. Otto fixes that, live on the Aevum testnet."

### Scene 2 — The mechanism · a bill that can only settle exactly

Visual: The public invoice page in its waiting state. Reuse v2 shot v2-invoice-waiting.png.

Narration: "Every Otto bill is a signed quote: the invoice, the buyer's address, the exact amount and an expiry, signed by the seller. The contract checks all four before a single coin moves, and anything else is rejected."

### Scene 3 — Request, and pay without gas

Visual: The request share panel, then the paid invoice page. Reuse v2 shots v3-request.png and v4-invoice-paid.png.

Narration: "A payment request is one signed link or scan code, and its amount cannot be changed. The buyer needs no gas token: they sign an authorisation on the token itself, a relayer sends it, and the contract records the exact amount."

### Scene 4 — The agent budget, and the refusal

Visual: The agent budget screen, then the refused transaction on the explorer with PerPaymentCapExceeded on screen. Reuse v2 shots v5-budget.png and v6-explorer-refused.png.

Narration: "An AI agent can pay inside strict limits: a total cap, a cap per payment, an approved payee list and an expiry, revocable at any moment. When one payment broke the per payment cap, the chain itself refused it, and nothing settled."

### Scene 5 — Session keys, identity, the smart account

Visual: The SessionKeys contract on the explorer, the app budget screen resolving a registered agent identity, then the smart account payment on the explorer. Reuse v3 shots v9-sessionkeys-contract.png, v13-app-budget-identity.png and v12-smartaccount-pay.png.

Narration: "A session key goes narrower: its own seller list, caps and expiry, enforced on every payment, revocable instantly. Every payment also asks the identity gate whether the seller is registered, and if the gate cannot answer, the answer is no. A smart account pays through the platform bundler, approval and payment in one operation."

### Scene 6 — The live record

Visual: NEW. The home page live record section, captured live: 2,147 settlements verified on chain, 41.448143 tUSD8 gross, 224 attempts refused, the refusal bars by check, the Budget 16 strip and the latest activity feed. Shot v15-home-record.png.

Narration: "The home page opens with the record itself, read from the chain. Two thousand one hundred and forty seven settlements, forty one point four four eight one four three tUSD8, and two hundred and twenty four refusals, every figure read from the contracts' own records and from replays of the refused transactions."

### Scene 7 — Delegation

Visual: NEW. The Delegation page proof tree (root spent 0.12 of 0.12, child 0.03 of 0.06, grandchild 0.01), then the judge moments timeline: child two pays, the owner tightens the cap live, the same payment refused with PerPaymentCapExceeded, the root revoked, the child refused with AncestorRevoked. Shots v16-delegation-tree.png and v17-delegation-timeline.png.

Narration: "Delegation subdivides the leash. A session hands a narrower copy of itself to a child, and the child to a grandchild, and every descendant's spend counts against the root. On this page a child paid, the owner tightened its cap live and the same payment was refused, then the root was revoked and the whole tree died."

### Scene 8 — The break it challenge

Visual: NEW. The Challenge page: the invitation, Budget 16 read live (spent 0.10 of 0.50, 0.40 still open, wallet 0.40, expiry 20 Dec 2026), and the published challenge agent key panel. Shot v18-challenge-top.png.

Narration: "Budget sixteen turns the trial into an open challenge: a dedicated agent funded with exactly half a tUSD8, its key published on purpose, capped at nought point one per payment and nought point five in total. Anyone may try to break it, by any route through the contracts."

### Scene 9 — The first attack round

Visual: NEW. The attempts feed against Budget 16 with the summary line: 17 attempts across the trial and challenge budgets, 5 settlements, 12 refusals, 1.00 tUSD8 kept safe, and the attack round entries with their named checks. Shot v22-feed-close.png.

Narration: "The first attack round has already run: nine transactions straight at the contract from the published key. One genuine bill settled; eight attacks were refused, each by the check it was aimed at. Across both budgets the feed counts seventeen attempts, twelve refusals, and one tUSD8 kept safe."

### Scene 10 — Test the leash

Visual: NEW. The probe section after the over cap scenario was run during capture: the contract's answer, Refused, PerPaymentCapExceeded on budget 16, 0.15 offered against a cap of 0.10, read at block 5,246,982. Shot v19-probe-answer.png. (A second capture, v21-probe-close.png, caught the probe mid re ask with its spinner showing and is not used.)

Narration: "You can ask the contract yourself, with no wallet. Pick an attack, and the page replays a real recorded call as a reading. We offered nought point one five against a cap of nought point one, and the contract answered: per payment cap exceeded."

### Scene 11 — Close

Visual: The SettleCheckout contract page on the explorer, then the end card. Reuse v2 shots v7-explorer-settle.png and v8-endcard.png.

Narration: "Otto is open source: two hundred and eighty five tests, one hundred and eight adversarial cases with none paid wrongly, and one command that re reads the whole record from chain. Otto. Exact bills, paid exactly."

### End card

Visual: Dark card, Otto wordmark, the line "Exact bills, paid exactly.", the SettleCheckout address 0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf, and github.com/Godson-droid/otto. Reuse v2 shot v8-endcard.png, whose content is unchanged and still accurate.

## Production notes

- Scene 1 reuses the v3 audio and v2 shot verbatim. Scenes 2 to 5 are compressed rewrites of the v3 scenes 2 to 8, re synthesized in the same Magnus voice; their shots are the v2 and v3 captures, which remain accurate.
- New captures for scenes 6 to 10 were taken on 9 December 2026 from the production app with a headless browser through the project's capture route (work/build-v4/capture/capture-v4.js and capture-v4b.js). No wallet was connected and no transaction was sent. The probe answer in scene 10 was produced live by the page when the capture script pressed its Ask the contract button for the over cap scenario.
- The delegation sessions read Expired in the scene 7 captures: their proof window ended 9 December 2026, 01:42, before the captures were taken at about 02:45. The figures, the timeline and the refusal badges are the live contract state, shown as they stand.
- Narration is synthesized per scene with the Magnus voice (avocado_v2:magnus) so shot lengths lock to the measured audio, following assemble-v3.py. Captions are the narration text, burned in, with the same captions shipped as the otto-demo-v4.srt sidecar.
- The video is not uploaded anywhere. Upload waits for Godson's approval, and the DoraHacks page link is swapped only after he has seen the file.
