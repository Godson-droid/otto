# Explorer source verification

Recorded 9 December 2026. Every Otto contract on the Aevum testnet now shows
verified source on the chain explorer at https://explorer-test.qday.info,
instead of bytecode only. Verification used the explorer's Etherscan
compatible API (module=contract, action=verifysourcecode) with the standard
JSON input taken from the project's own foundry build info, trimmed to each
contract's import closure. Compiler: solc v0.8.24+commit.e11b9ed9, EVM
Shanghai, optimiser on at 200 runs, exactly as in contracts/foundry.toml.
License recorded: MIT.

Before submitting, each deployment transaction was re read from chain and
its input compared byte for byte against the locally compiled creation
bytecode: all eight matched exactly, and the constructor arguments below are
the tails of those deployment inputs, not reconstructions.

| Contract | Address | Constructor arguments | Explorer |
| --- | --- | --- | --- |
| SessionKeys | 0xf16E620D4372EFf291f179d39f47a91783FFED88 | token tUSD8, PayeeIdentityGate | https://explorer-test.qday.info/address/0xf16E620D4372EFf291f179d39f47a91783FFED88 |
| AgentIdentityRegistry | 0x2fFBC0cD1bcB74022cDc5Ee478ECf92547D2033F | none | https://explorer-test.qday.info/address/0x2fFBC0cD1bcB74022cDc5Ee478ECf92547D2033F |
| PayeeRegistry | 0x1988838D0A4432Df9C38f7D4C0e4AEa71Af28fC8 | none | https://explorer-test.qday.info/address/0x1988838D0A4432Df9C38f7D4C0e4AEa71Af28fC8 |
| PayeeIdentityGate | 0xB5B4726F096245aC75056E7649d72bed5587f763 | PayeeRegistry | https://explorer-test.qday.info/address/0xB5B4726F096245aC75056E7649d72bed5587f763 |
| OttoSmartAccount | 0xDbe6353e4CE2Fb109cce59BC78299eD3326900bd | EntryPoint v0.7, deployer as owner | https://explorer-test.qday.info/address/0xDbe6353e4CE2Fb109cce59BC78299eD3326900bd |
| SettleCheckout (merchant one) | 0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf | token tUSD8, merchant one | https://explorer-test.qday.info/address/0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf |
| SettleCheckout (merchant two) | 0x91ABE344F88c312362bB9DE5a1E71B1461971b67 | token tUSD8, merchant two | https://explorer-test.qday.info/address/0x91ABE344F88c312362bB9DE5a1E71B1461971b67 |
| AgentBudget | 0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA | token tUSD8 | https://explorer-test.qday.info/address/0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA |
| DelegatedSessionKeys | 0x74fcfd6f91f821c51076bd8b972b2a0c35491679 | token tUSD8, PayeeIdentityGate | https://explorer-test.qday.info/address/0x74fcfd6f91f821c51076bd8b972b2a0c35491679 |

DelegatedSessionKeys was verified later the same day, by the same route
and the same pre submission bytecode comparison against its deployment
transaction (driver: `tools/delegation/verify-explorer.mjs`); the
submission returned "Pass - Verified" and the read back shows the
contract name, is_verified true, and the full source. Its full record is
DELEGATION_EVIDENCE.md.

Every submission returned "Pass - Verified" from the explorer, and each
contract was re read through the explorer API afterwards: is_verified true,
the contract name present, and the full source served for all eight.

## Correction, 9 December 2026: DelegatedSessionKeys is now an exact match

The first DelegatedSessionKeys submission, made by
`tools/delegation/verify-explorer.mjs`, returned "Pass - Verified" but the
explorer recorded it as a partial match (is_partially_verified true), the
only one of the nine. The diagnosis, established from the explorer's own
API record and the local foundry artifact: the deployed bytecode and
every one of the twenty source files were identical to the local build
(the on chain metadata hash equals the artifact's), and the deployment
input matched the local creation bytecode byte for byte with the
constructor arguments as its tail. What differed was the submitted
standard JSON input. The delegation driver rebuilt the input by hand and
sent only two of foundry's three remappings, omitting
`openzeppelin-contracts/=lib/openzeppelin-contracts/`, and omitted the
explicit metadata settings and viaIR false that the other eight
submissions carried. Solc records the remappings inside the contract
metadata, so the recompiled metadata differed from the deployed
metadata and the explorer classified the match as partial. The same
driver also sent licenseType 2, which the explorer records as
Unlicense, where the other eight carry MIT.

A corrected resubmission was made the same night through the same
Etherscan compatible route, with the standard JSON input carrying
foundry's full settings: all three remappings, optimiser on at 200
runs, EVM Shanghai, viaIR false, metadata appendCBOR true with
bytecodeHash ipfs and useLiteralContent false, the same twenty sources,
the same constructor arguments, and licenseType 3 (MIT). It returned
"Pass - Verified". The explorer kept the original verification
timestamp, and the read back now shows DelegatedSessionKeys with
is_verified true, is_partially_verified false, is_fully_verified true
and license MIT, with compiler settings identical to the other eight.

Final state, re read through the explorer API on 9 December 2026: all
nine contracts (both SettleCheckout instances, AgentBudget,
AgentIdentityRegistry, PayeeRegistry, PayeeIdentityGate, SessionKeys,
OttoSmartAccount and DelegatedSessionKeys) show is_verified true,
is_partially_verified false, is_fully_verified true, compiler
v0.8.24+commit.e11b9ed9 and license MIT. No contract was redeployed;
only the verification input was corrected. This file's update is the
only record change the correction needs, and it should be committed
with the freeze record.
