# Otto Delegated Session Keys Evidence

Live proof on the Aevum testnet (chain 44005), run 2026-12-09. Every
figure below was read back from chain state by the proof driver
(`tools/delegation/delegation-proof.mjs`); the full transaction ledger is
in `tools/delegation/delegation-ledger.jsonl`. No figure is taken from
transaction submission alone.

## What was built

`contracts/src/DelegatedSessionKeys.sol` is the delegation superset of
`SessionKeys` (v1, untouched, still live at
`0xf16E620D4372EFf291f179d39f47a91783FFED88`). A root session behaves
exactly as a v1 session: an owner creates it for a dedicated key with an
approved seller list, a per payment cap, a total cap and an expiry, every
payment is authorised by the key's EIP-712 PaymentIntent signature and
must pass the fail closed PayeeIdentityGate, and the owner can revoke it
instantly. On top of that, the contract adds the delegation tree:

- **Narrowing only delegation.** A session's key (or the owner) can
  delegate a child session to a new key, and a child can delegate a
  grandchild. At creation the child's seller list must be a subset of the
  parent's, its per payment cap no larger than the parent's, its expiry
  no later than the parent's, and its total cap no larger than the
  parent's remaining total at that moment (the parent's total cap minus
  everything its subtree has spent). Every widening attempt reverts.
- **Shared accounting.** Each session's `spent` is its subtree total.
  A payment walks the path from the paying session to the root: every
  node must be live, the amount must fit every node's per payment cap
  and every node's remaining total, and only then is the amount added
  to every node's `spent`. No chain of delegation can spend more than
  the root session's total cap, and the tightest ancestor bound is the
  one that bites.
- **Live tightening.** A session can be narrowed in place without
  revoking it: lower the per payment cap, lower the total cap (never
  below what the subtree has already spent; that attempt reverts),
  shorten the expiry, remove sellers. The owner can tighten any session;
  for a child, its parent session's key can too. No management call can
  widen anything.
- **Cascade revocation.** Because every payment walks the ancestor
  chain, revoking a session revokes its whole subtree for payment
  purposes in the same instant. An expired ancestor binds the same way.

Funds flow as in v1: the contract holds no balance, the funder is
inherited down the tree, and on execution the contract pulls the exact
amount from the funder under the funder's allowance, approves the
SettleCheckout for exactly that amount, settles, and returns the
approval to zero.

## Deployment

| Contract | Address | Deployment transaction |
| --- | --- | --- |
| DelegatedSessionKeys | `0x74fcfd6f91f821c51076bd8b972b2a0c35491679` | `0x9636fd493002df2cb021e237ee0622ed78d13213dbc15edf651987fc8cec30bf` |

Constructor arguments: the real tUSD8
`0x456569838f1d43009A91ebA4263147Afd7233483` and the PayeeIdentityGate
`0xB5B4726F096245aC75056E7649d72bed5587f763`. The source is verified on
the explorer (see the end of this file). Gate answers read live before
the run: merchant one `0x14B1aa000Fa304A8CCB1eBCEa30e7284d936E7aE` and
merchant two `0xfa4686f316171bc65FD5d86F22343A594F0d2b63` both registered
true.

## Tests

Full suite after this build: **285 tests passing, zero failures** (164
unit, 121 fork), up from the 256 baseline. The 29 new tests in
`contracts/test/DelegatedSessionKeys.t.sol` cover: delegation narrowing
(each widening attempt reverts: seller outside the parent's list, per
payment cap above the parent's, total cap above the parent's, total cap
above the parent's *remaining* after spend, expiry later than the
parent's, grandchild bounds judged against the child, a stranger
delegating, a revoked or expired parent delegating), shared accounting
across the three level chain, the root total binding the whole subtree,
the child's own total binding first when it is tighter, live tightening
(effects, its own reverts, tightening below spent, an ancestor tightened
until it is the binding cap, an ancestor expiry tightened until it binds
the descendant, seller removal by the parent key, a stranger tightening),
cascade revocation at the root and at the child, and the v1 refusal
classes carried over (gate failure on an unregistered seller, seller not
on the paying session's list, expired session, wrong signer, replayed
intent, creation validation).

## The proof trees

Both trees are owned by the deployer
`0x3EFe17e855fD3D76EdD06BA87D84a9D5C7D26D9C` and funded by payer one
`0x6Fde300972Cb9BCd42De1a712729BD2388c7d6a8` under a 0.17 tUSD8
allowance (approval transaction
`0x93cebe313e1eda6619df89e78ec74523c1fb5857a3c3b4da28705e5730635d49`).

**Tree 1** carries the delegation, accounting and root bound proofs:

| Session | Id | Key | Per payment cap | Total cap | Sellers |
| --- | --- | --- | --- | --- | --- |
| Root | 1 | `0x936d2e1d180801e761c7Ab88dF6133110B6855ee` | 0.04 tUSD8 | 0.12 tUSD8 | merchant one, merchant two |
| Child | 2 | `0xEBc488D0ACD8349033164CC62764E25f6510EfA5` | 0.02 tUSD8 | 0.06 tUSD8 | merchant one |
| Grandchild | 3 | `0x4Ad32d218E3785A9632c4f5a64eE04A7BFb983F6` | 0.01 tUSD8 | 0.025 tUSD8 | merchant one |

Creation transactions: root
`0xc58e3e5d770b795bba85dd169cdd0af9baf42125600e7f8cd0d09af6bcc1ee12`;
the child, delegated by the root session key itself,
`0x1bf99bfbecd9434cf919432886e29cab39fcaa9a94d8a33fb2dbb71efece8973`;
the grandchild, delegated by the child session key,
`0xb71ec9e21668128c09e9bb265ae946ee1f707a225492538cbd0f58e336a7a7d7`.
Every session was read back after creation: parent links 2 → 1 and
3 → 2, owner and funder inherited, caps as tabled.

**Tree 2** carries the tightening and revocation proofs, so tree 1's
accounting stays clean: root2 (id 4, key
`0xcF23fbe511F52599B9b85dfe7fddd4cAff4cd649`, per payment cap 0.02,
total cap 0.05, created in
`0x4c75b62040f2c877306005b53eb44198fca879431b4197dc8ef6ad9be6c48819`)
and child2 (id 5, per payment cap 0.02, total cap 0.03, delegated by
root2's key in
`0xb73d85359d263ed2664f32a92f3ba1eefe87c8be7f8fee3e4feb6b14a2c1c6d7`).

## Genuine settlements, each verified settled on chain afterwards

| # | Payer session | Amount | Transaction | Invoice |
| --- | --- | --- | --- | --- |
| 1 | Child (2) | 0.02 tUSD8 | `0xad1fb040b294109b9a6cbfb6a41d56e4ce4cc69f5fc9f04d5a4c6fa9bdcbd6a5` | `0xa018cc066a37ab55fbb64fbe49e65a84ffe74d88070ebc1568eeff7365bd5f7f` |
| 2 | Grandchild (3) | 0.01 tUSD8 | `0x086a944257a596ef227bde4b685c92bfc1917b9df6c0c36049fb8b38ca1148de` | `0x8bc4344e841aa68a75158217bb3162c66ca6fdfc1df017ceb11a2c89856ccfdb` |
| 3 | Root (1) | 0.04 tUSD8 | `0xcf9af796bf49b8eb89be9d1bbdc8f8bbb05ecadf71230f4cd953219ccf8d1196` | `0x57fec2fa26fe83313628fcb657ef6652f1e6bbd99f5d7f485a29884af083b4a7` |
| 4 | Root (1) | 0.04 tUSD8 | `0x0c4d64166f678a6dd297ed3123fa95282c5c02ad54b42e0386ab412d9ec0bb94` | `0xd798cd91095212d32e45c5e357980ec1414f49a860cae1f55f6f37fee02ccade` |
| 5 | Root (1) | 0.01 tUSD8 | `0xc3818e3070f455ff0d64a8286ed1c47ddbd7ba37a76cf2554db001808d8c332b` | `0x093ccc91834c89d8171ac6bcc006eafe424e8ee2d36dbb47dc675c13f63f0981` |
| 6 | Child2 (5) | 0.015 tUSD8 | `0x3e7e68d6ddd7d28876dbe8f750c90ab9d4a8f98d72d5cfa4b66dadd7d98138a7` | `0xe56a62970c4551cb0f7c5e08e67587e6616d4d3c4854f05552c2d779f71e552c` |

Shared accounting, read back after settlements 1 and 2: the root's
spent read 0.03 tUSD8, the child's spent read 0.03 tUSD8, and the
grandchild's read 0.01 tUSD8. The child's own 0.02 plus the
grandchild's 0.01 both sit inside the child's figure, and both sit
inside the root's: a descendant's payment draws down every ancestor.

Settlements 3 to 5 are the root spending its own remaining cap down.
After them the root's spent read exactly its 0.12 tUSD8 total cap, while
the child still held 0.03 tUSD8 of its own total and the grandchild
0.015 tUSD8 of its own. That is the setup the root bound refusal below
needs.

## Refusal transactions

Every one is a real transaction that reverted on chain; after each one
the invoice was read back as unsettled.

| Class | Transaction | Why it must refuse |
| --- | --- | --- |
| Delegation wider than the parent | `0xba0a14077f2600d8d75d7a815d5de2b23df3caa1be207e134d6bdd5ff0bc1dba` | Delegating a child of root 1 with a 0.040001 per payment cap against the root's 0.04: creation itself reverts |
| Child over its own per payment cap | `0x13f81e1d8319d5926eda56cb1e3d3073e69def2299b4ed9b8207d82dca4900b4` | 0.020001 tUSD8 under child 2, whose cap is 0.02 |
| Seller on the parent's list, not the child's | `0xb4c545466713bf597c81cbff5ee2111d79309d9d9a4eb0d36bd4a313a2b45205` | Child 2 paying merchant two: on root 1's list and a registered payee, but never on child 2's list |
| Descendant over the root's remaining total | `0x2fa8939b59a7a060b1065c6c3be9a21e63ba7ff63b5bd324a7cb3050be892b0e` | Grandchild 3 paying 0.005 tUSD8, inside its own remaining 0.015 and the child's remaining 0.03, refused because the root's spent already equals its 0.12 total cap; the root's accounting did not move |
| Refused after live tightening | `0x290fce0297cfacc0791b91d42b3d5ea4760f270e51b024c98ad6a09bd985d4bf` | Child2 paid 0.015 under its 0.02 cap (settlement 6), the owner then tightened the cap live to 0.01 (transaction `0x9b784c8c2b1aa8210df58cab30b2edf786974503ff5102640ba00b2d5f3e6938`), and the same 0.015 was refused; child2 was never revoked |
| Child payment after the root was revoked | `0x5fa95ffaee352a77fc1b82621fb62a9786d0df5e40228f475ede9d3d78b5b33b` | Root2 was revoked by its owner (transaction `0x39207a0e8a3bbefafc80e62d2b85acf4e1aff01fe48f5c4b3513acfcd0764fa4`); child2's own record still reads not revoked, and its payment reverted anyway: the cascade |

Final read backs: root 1 spent 0.12 of 0.12, not revoked; child 2 spent
0.03 of 0.06; grandchild 3 spent 0.01 of 0.025; root2 spent 0.015 of
0.05, revoked; child2 spent 0.015 of 0.03 with its tightened per payment
cap reading 0.01, not revoked. The DelegatedSessionKeys contract's
tUSD8 balance read back as zero.

## Explorer verification

Verified on https://explorer-test.qday.info by the route recorded in
EXPLORER_VERIFICATION.md (Etherscan compatible API, standard JSON input
from the project's foundry build, trimmed to the contract's import
closure; the driver is `tools/delegation/verify-explorer.mjs`). Before
submitting, the deployment transaction's input was compared against the
locally compiled creation bytecode and matched byte for byte; the
constructor arguments submitted are that input's tail. The submission
returned "Pass - Verified", and the read back shows: name
DelegatedSessionKeys, is_verified true, compiler
v0.8.24+commit.e11b9ed9, optimisation on at 200 runs, EVM Shanghai,
full source served, at
https://explorer-test.qday.info/address/0x74fcfd6f91f821c51076bd8b972b2a0c35491679.

## Reproduce

- Contract and tests: `contracts/src/DelegatedSessionKeys.sol`,
  `contracts/test/DelegatedSessionKeys.t.sol`; run `make test` and
  `make test-fork` in `contracts/` (285 tests in total across the repo).
- Deployment: `contracts/script/DeployDelegatedSession.s.sol`.
- Live proof: `node tools/delegation/delegation-proof.mjs` from the repo
  root (phases: deploy, setup, settle, refuse). The driver writes
  `tools/delegation/delegation-ledger.jsonl` as receipts land and
  re-reads every claim from chain state before recording it.
- Explorer verification: `node tools/delegation/verify-explorer.mjs
  <address> <deployment transaction>`.
