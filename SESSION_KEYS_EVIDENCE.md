# Otto Session Keys and Smart Account Evidence

Live proof on the Aevum testnet (chain 44005), run 2026-12-08. Every figure
below was read back from chain state by the proof driver
(`tools/session/session-proof.mjs`); the full transaction ledger is in
`tools/session/session-ledger.jsonl`. No figure is taken from transaction
submission alone.

## What was built

`contracts/src/SessionKeys.sol` gives Otto real session keys enforced on
chain. An owner creates a session for a dedicated session key address with a
hard scope: the key may only settle Otto bills through the existing
SettleCheckout contracts, only to sellers on an approved list, only under a
per payment cap and a total cap, and only until an expiry. The owner can
revoke the session instantly and permanently. A payment is authorised by the
session key signing an EIP-712 PaymentIntent that binds the session id, the
exact SettleCheckout, the exact quote hash, the amount, a single use nonce
and a deadline. The contract checks every bound before it moves funds, pulls
the exact amount from the funder under the funder's own token allowance,
approves the checkout for exactly that amount, settles, and returns the
allowance to zero. It holds no balance between payments.

The seller gate consults the payee identity adapter: every seller must also
return true from `isRegistered(address)` on the PayeeIdentityGate, which
fails closed for unregistered payees.

`contracts/src/OttoSmartAccount.sol` is a minimal ERC-4337 v0.7 account in
the canonical shape: the EntryPoint alone may trigger validation and
execution, the owner signs user operations, and the account pays its own
prefund. It is scoped by the same session mechanism: the account creates and
funds its own session, and the session key can only spend inside that scope.

## Platform checks

- Chain id from the project RPC: 44005.
- `eth_getCode` at the canonical EntryPoint v0.7 address
  `0x0000000071727De22E5E9d8BAf0edAc6f37da032`: code present, about 16 KB of
  bytecode, with the EntryPoint v0.7 function selectors. Step 2 was
  therefore in scope.
- `eth_supportedEntryPoints` on `https://bundler.qday.info` returned exactly
  that one address.

## Deployments

| Contract | Address | Deployment transaction |
| --- | --- | --- |
| SessionKeys | `0xf16E620D4372EFf291f179d39f47a91783FFED88` | `0xfada6112a4a56c3a66c087067f650caefeab2bed42bee38dfce1735c0229fe33` |
| OttoSmartAccount | `0xDbe6353e4CE2Fb109cce59BC78299eD3326900bd` | `0xf281aa950d8c4c4200f08bbead493cca0abbb35ec8ebfb1d4a3b6de8420c943a` |

The smart account owner is the deployer wallet
`0x3EFe17e855fD3D76EdD06BA87D84a9D5C7D26D9C`.

Identity adapter integrated: PayeeIdentityGate
`0xB5B4726F096245aC75056E7649d72bed5587f763`, backed by PayeeRegistry
`0x1988838d0a4432df9c38f7d4c0e4aea71af28fc8`. Gate answers read live before
the proof run: merchant one `0x14B1aa000Fa304A8CCB1eBCEa30e7284d936E7aE`
registered true, merchant two `0xfa4686f316171bc65FD5d86F22343A594F0d2b63`
registered true, the unregistered test merchant below false.

## Tests

Full suite after this build: 256 tests passing, zero failures (135 unit,
121 fork). The pre build baseline was 233. The 23 new tests are 17 in
`contracts/test/SessionKeys.t.sol` (settlement and accounting, plus every
refusal class: over per payment cap, over total cap, seller not approved,
seller not registered, expired, revoked, wrong signer, replayed intent,
wrong quote payer, amount mismatch, stale intent, non owner management,
missing funder allowance, creation validation) and 6 in
`contracts/test/OttoSmartAccount.t.sol`.

## Step 1 proof: session keys (Session 1)

Session 1 was created by transaction
`0xa9a8d8a9264a892b1da3e24d744d8c91eeb8cfdd1663bb22db8a26c4b27a2b68` for
session key `0x44d78A100Db624026a8d3F865E171d0C80018D95`, funded by the
deployer under a 0.10 tUSD8 allowance (approval transaction
`0x3cebbfb0042d4fa4bb4e3052178f599c92dc6f8a17a4b60d508f5b0b38e3b0a4`), with a
per payment cap of 0.03 tUSD8, a total cap of 0.10 tUSD8, and one approved
seller (merchant one).

Genuine settlements, each verified settled on chain afterwards:

| # | Amount | Transaction | Invoice |
| --- | --- | --- | --- |
| 1 | 0.02 tUSD8 | `0xe8088a6c256ffeb60bf807a8c38d48ffb978de79d360eee11faeaa1283c113ae` | `0x881f0fc7c14cb153258226e58f0710ed709d8ad97bba88d1c2230e7fa44704cb` |
| 2 | 0.02 tUSD8 | `0xab93394026399457b6a9d548573902b1898050d557d8a4f7d84ac25b7f4b1257` | `0x26d8184da3e32d34774283d1c25e602c1756bfa90d82a7e987174abb23249353` |
| 3 | 0.02 tUSD8 | `0xccb1fe8edea20cc5a0908aa097ee626d3e95e12afa056aea43fa15603a3136e0` | `0x5bce9b5b40cee56f1d9633d478893b9ba7177cd08c06ab2abd71ed39fad22968` |
| 4 | 0.03 tUSD8 | `0xf50aae34ba38b6c097de16c155841f1166ed65eaacf5e7e996c4cf72a235e6cc` | `0xbaa4e2a5cfb45a98c5fb5b4ebd745fe184138482bf632516c8cc6edd1c7cfa8c` |

Session state read back after the settlements: spent 0.09 tUSD8 of the 0.10
cap, intent nonce 4.

Refusal transactions. Every one is a real transaction that reverted on
chain; after each one the invoice was read back as unsettled, and at the end
the session accounting still read spent 0.09 and nonce 4, so no refusal
moved funds or consumed an intent.

| Class | Transaction | Why it must refuse |
| --- | --- | --- |
| Over the per payment cap | `0x3246c1e56c7e26433531eccc5cfc63794fe1f67ff6c414d824695ddf167b5e42` | 0.030001 tUSD8 against a 0.03 cap |
| Over the total cap | `0xd980190bc56f630ffc91d191f793fdfaca7a129be0f68111df58593c75b01722` | 0.02 tUSD8 with only 0.01 left of the total cap |
| Seller not approved | `0x888a756967cc84514d5184a8d4ccfa8f5735b2146e83c2ced162df71a94420a2` | Merchant two is a registered payee but is not on Session 1's seller list |
| Seller not registered | `0xfc826881c06f720da1e42229efab0448a2564b4553a0c88b662d4ab564b73853` | The seller was added to the session list, and the identity gate still failed closed |
| Expired session | `0x838c7d33fbbad7c4b2bcee69b8f803e87b48235e3e18e697fc6b5378a8081216` | Session 2 was created with a 25 second life and the attempt came after it lapsed |
| Revoked session | `0x1b4e967656b7aa71503b1b6d10bf00652f39b62e93889949566ac25d17dddd00` | Session 3 was revoked by its owner before the attempt |

Supporting transactions for the refusal proofs: the unregistered seller's
own SettleCheckout `0x8229cf8ff78137bd1ec658b107bc68a7c8027fd1` was deployed
for merchant `0x714514Fbd550C1A26E72E1D75EB25Ce65Bab15A0` in transaction
`0xe9967f98cb1544c7ef884e44b8ff78fc2943ab09a61d08b44c60a3b63a3d7459`, and
that merchant was added to Session 1's seller list in transaction
`0xd1532873e0162b536cf22a57ccec26a51d44ec31fe9d4ebc64f51447a6bec25e`, so the
identity gate is the only check that could refuse. Session 2 was created in
transaction `0x6e2d946dd38b7ab25ddc6344c9cb1dee54336fdf909f4110857759f1fffc1ccc`.
Session 3 was created in transaction
`0x67b87c3e37611fc21129c5ba2be89b849b7e27bc37db39a2663a9ec864982da9` and
revoked in transaction
`0x9b5f84c464ca38a4dc55d1747704a8a2374e029affc407903ef24ae4e1b23f4a`.

## Step 2 proof: smart account through the bundler

The account was funded with 0.02 tQDAY for prefund (transaction
`0xfa656642f1d79d1770eceed50e78f7e07daccab0e12c2bb9ae56188e9fae8a05`; a first
attempt at a bare 21000 gas limit reverted, because the account receive path
needs 21055 gas on this chain) and 0.08 tUSD8 (transaction
`0xb2d4e8dd0ef153cd7cd6cde4c63d411af17282854b69584ee514765396df6350`).

User operation 1: the account, acting only through the bundler, approved
SessionKeys for 0.05 tUSD8 and created Session 4 with itself as owner and
funder, session key `0xCE1bC5F6E1E2e423c614Db318D87939a9024025D`, per payment
cap 0.03 tUSD8, total cap 0.05 tUSD8, seller list merchant one.

- User operation hash `0xca09b6919252e3e0d9607a2e04351ff0c127e0dff52d7c2419c664656880088c`
- Transaction `0x2e91115effebce22d204bd4009f70697eddf0da015a64d3d0e70a2dca95d16ea`, success true in the bundler receipt
- The hash computed locally through `EntryPoint.getUserOpHash` matched the
  hash the bundler returned.

The session key then spent from the smart account inside its scope: a 0.02
tUSD8 settlement to merchant one in transaction
`0x733a459f2f6d7ae208fd9270ccafc0fa08cf1a9fab0f7aa90d6f2cd0c111ec5b`,
verified settled on chain, and the account balance read back at 0.06 tUSD8,
exactly the funded 0.08 minus the payment.

User operation 2: the account paid a bill directly through the bundler, an
allowance and a SettleCheckout payment batched in one operation.

- User operation hash `0x190c4d10fa628cd48c7111572340f79b37fffbd4cc6aa40b66e6b7de4b29fb2b`
- Transaction `0x939cd7d669a5f3a144929edbfec1c1a7e46c6a30a2a279b786a628424691fd72`, success true in the bundler receipt
- Invoice `0x11b5612f6b94838858479f84e626eb882e3183b441427cf837ca0550d11de4c9` for 0.02 tUSD8 verified settled on chain afterwards.

Bundler notes: the service is Rundler. It accepts only the v0.7 RPC user
operation shape (split gas fields, no initCode or paymasterAndData for an
already deployed account with no paymaster); the v0.6 shape and the packed
on chain shape are both rejected. Its `eth_estimateUserOperationGas`
returned an AA23 validation revert against the placeholder signature, so
both operations were submitted with fixed generous gas limits and landed on
the first attempt.

## Reproduce

- Contracts and tests: `contracts/src/SessionKeys.sol`,
  `contracts/src/OttoSmartAccount.sol`, `contracts/test/SessionKeys.t.sol`,
  `contracts/test/OttoSmartAccount.t.sol`; run `make test` and `make test-fork`
  in `contracts/`.
- Deployments: `contracts/script/DeploySession.s.sol` and
  `contracts/script/DeploySmartAccount.s.sol`.
- Live proof: `node tools/session/session-proof.mjs` from the repo root
  (phases: setup, settle, refuse, revoke, account). The driver writes
  `tools/session/session-ledger.jsonl` as receipts land and re-reads every
  claim from chain state before recording it.
