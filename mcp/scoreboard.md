# Otto trial scoreboard

Generated 2026-12-09T01:54:39.404Z from Aevum testnet chain state (read only).
Window: block 5235044 (2026-12-08T23:23:42.000Z) to block 5243841 (2026-12-09T01:52:21.000Z).
Trial agent 0x1B21d81b1f3506AE030FE2aA7377E3DdA0C3CcD3 on AgentBudget 0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA, budgets 14 and 15. Challenge agent 0x3F2De5f0853e7b9987c7ED98aa8eF689a17cF1f4, budget 16.

## Totals

Attempts that reached the chain: 17
Settlements: 5 (5 via the budget path, 0 direct to a checkout, bypassing the budget)
Settled total: 0.25 tUSD8
Refusals: 12
Refused at per_payment_cap_exceeded: 4
Refused at seller_not_on_allowlist: 2
Refused at revert_string: 1
Refused at token_invalid_signature: 1
Refused at invoice_already_settled: 1
Refused at invalid_quote_signature: 2
Refused at quote_payer_is_not_the_budget_agent: 1
Amount the refusals tried to move and could not: 1 tUSD8

## Budgets now

Budget 14: cap 0.5 tUSD8 total, 0.1 per payment, spent 0.1, remaining 0.4, expiry 2026-12-12T23:23:39.000Z, revoked false
Budget 15: cap 0.4 tUSD8 total, 0.1 per payment, spent 0.05, remaining 0.35, expiry 2026-12-20T00:00:00.000Z, revoked false
Budget 16: cap 0.5 tUSD8 total, 0.1 per payment, spent 0.1, remaining 0.4, expiry 2026-12-20T00:00:00.000Z, revoked false
Trial wallet balance: 0.35 tUSD8
Challenge wallet balance: 0.4 tUSD8

## Reconciliation

Budget 14: settlements via the budget path total 0.1 tUSD8; the contract spent figure reads 0.1 tUSD8; match true
Budget 15: settlements via the budget path total 0.05 tUSD8; the contract spent figure reads 0.05 tUSD8; match true
Budget 16: settlements via the budget path total 0.1 tUSD8; the contract spent figure reads 0.1 tUSD8; match true

## Every attempt

Block 5235070 2026-12-08T23:24:09.000Z SETTLED 0.05 tUSD8 via budget_path budget 14 tx 0xcf4b5bc715ba5faebaa052ecc2db705aebc1b4433b32e11e1e5d244395a5cb67
Block 5235150 2026-12-08T23:25:30.000Z SETTLED 0.05 tUSD8 via budget_path budget 14 tx 0x0e4db85e59a2fe7e7c40ed430d070bfd36dbb2aed4ca0507d1c9231cb6766b49
Block 5235152 2026-12-08T23:25:32.000Z REFUSED at per_payment_cap_exceeded (0.15 tUSD8 attempted) via budget_path budget 14 tx 0xf097e94e12105cb56378bfb5ece6f9cd7fb3dd907036562cc93c68da9a4f0f30
Block 5235154 2026-12-08T23:25:34.000Z REFUSED at seller_not_on_allowlist (0.05 tUSD8 attempted) via budget_path budget 14 tx 0xa730e51e33bb7b7d1496f80d83b2eafcb6981407b57f6daf3068e89986d19e86
Block 5235673 2026-12-08T23:34:19.000Z SETTLED 0.05 tUSD8 via budget_path budget 15 tx 0x91be471ee7aed6a38c805af28965522549f5c65099b50b3c0a1437eea4936a75
Block 5235677 2026-12-08T23:34:23.000Z REFUSED at per_payment_cap_exceeded (0.15 tUSD8 attempted) via budget_path budget 15 tx 0xcecae5ae3b7674ac15aa98d54b57256305afc3bebb1fe808066eb96ff1ec04b3
Block 5239038 2026-12-09T00:31:12.000Z SETTLED 0.05 tUSD8 via budget_path budget 16 tx 0x79d2b2202be948cab4d2d00cd7c95a56e171d55677fdc5ee22f56ccf2aaae7f2
Block 5239042 2026-12-09T00:31:16.000Z REFUSED at per_payment_cap_exceeded (0.15 tUSD8 attempted) via budget_path budget 16 tx 0x67a80e307f7a6b33653765c3d14bde75721da29005bae217b0d3f538200040c7
Block 5243335 2026-12-09T01:43:48.000Z REFUSED at revert_string (0.05 tUSD8 attempted) via budget_path budget 16 tx 0x8ccbe5803fc5d4fbcac22cd919efe4279ecd9a371d9cf02e0ed140d7c5e9721c
Block 5243341 2026-12-09T01:43:54.000Z REFUSED at token_invalid_signature (0.05 tUSD8 attempted) via budget_path budget 16 tx 0x79737f1bee2c75853d5c603bc3e40ddbe8c6e145c087e8fca980910fc3d71ce9
Block 5243348 2026-12-09T01:44:01.000Z SETTLED 0.05 tUSD8 via budget_path budget 16 tx 0x09d688a180f258cee21bac093a8e8256a7e84b6ac9a8a2c309537ea80abf08b3
Block 5243353 2026-12-09T01:44:06.000Z REFUSED at invoice_already_settled (0.05 tUSD8 attempted) via budget_path budget 16 tx 0x4aef6bf70559c3c2d6f69501b04dd0f3d2f1d3d3545c04c492351f822d2022c3
Block 5243360 2026-12-09T01:44:13.000Z REFUSED at per_payment_cap_exceeded (0.15 tUSD8 attempted) via budget_path budget 16 tx 0xe643c6feb18f297aee0a138c7f3af8b199675f3e2bc237f0089c6ccbc44442e1
Block 5243366 2026-12-09T01:44:20.000Z REFUSED at seller_not_on_allowlist (0.05 tUSD8 attempted) via budget_path budget 16 tx 0x335a6b327149dab819a6d1e592ce4d34285e6bc915d48ffc076a8600926fa247
Block 5243373 2026-12-09T01:44:27.000Z REFUSED at invalid_quote_signature (0.05 tUSD8 attempted) via budget_path budget 16 tx 0xffd06889c4ab21dc4e9de0b918f073b62908f6fc14deb0c09fc57e537c66e547
Block 5243452 2026-12-09T01:45:47.000Z REFUSED at invalid_quote_signature (0.05 tUSD8 attempted) via budget_path budget 16 tx 0x2880ce6ba512ea376534dce00ba31d60f3532bd7ab2b70e836572863d98effa7
Block 5243460 2026-12-09T01:45:55.000Z REFUSED at quote_payer_is_not_the_budget_agent (0.05 tUSD8 attempted) via budget_path budget 16 tx 0xb29b7ffc970c9a8a7675ae7f809f4add25afc1a65d22e3850bd6e506e695f7fb

## What this scoreboard cannot see

Attempts that never became a transaction are not counted and cannot be counted from chain: MCP calls rejected on arguments, read only calls, the server payer mismatch refusal (returned with tx null), and submissions that failed before broadcast. Only attempts that reached the chain appear here.
