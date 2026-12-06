# Otto campaign evidence, December 2026

This file is the complete record of the December 2026 upgrade campaign for Otto in the Aevum Builder Challenge 1. Every figure in it comes from the campaign ledger written as each transaction landed, and every figure was then re read from chain state by an independent verification pass. Nothing here is estimated, sampled, or rounded.

## The fresh deployment

Otto was redeployed fresh on the QDay Aevum testnet, chain 44005, on 6 December 2026, so the contracts below belong to Otto alone and to no other entry. The merchant and token bindings of every contract were read back from chain state after deployment.

SettleCheckout for the first merchant: 0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf
Deploy transaction 0xda3166a8a51df5afca382f751ad8d485f6b3c02e135973a5c8e7c64fa07f6ec4, block 5022017. Merchant 0x14B1aa000Fa304A8CCB1eBCEa30e7284d936E7aE, token tUSD8 0x456569838f1d43009A91ebA4263147Afd7233483.

AgentBudget: 0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA
Deploy transaction 0x92f507a0e5814954f4a4877f25e0dd8bf3d6220759e314ce8632ea79d95003bc, block 5022033. Token tUSD8, budget counter at 1 before the campaign.

SettleCheckout for the second merchant: 0x91ABE344F88c312362bB9DE5a1E71B1461971b67
Deploy transaction 0x56c5ac96e1d992fc5a9ec5d13925cae494ee5f2284edc3eccc15cc7118a4fd1f, block 5022109. Merchant 0xfa4686f316171bc65FD5d86F22343A594F0d2b63, token tUSD8.

## Campaign design

Six budgets were created on the fresh AgentBudget by the deployer as owner, across two agents and two merchants, with different caps and allowlists. One budget was given a five minute life so its expiry could be exercised in the same run, and one was revoked partway through the campaign after it had already settled payments.

Budget 1: agent one, total cap 8.00 tUSD8, per payment cap 0.10, first merchant allowlisted. Spent 3.903361, remaining 4.096639.
Budget 2: agent two, total cap 6.00 tUSD8, per payment cap 0.05, both merchants allowlisted. Spent 2.213272, remaining 3.786728.
Budget 3: agent one, total cap 0.30 tUSD8, per payment cap 0.25, first merchant allowlisted. Spent 0.300000, remaining 0.000000. Drained exactly.
Budget 4: agent two, total cap 4.00 tUSD8, per payment cap 0.10, second merchant only. Spent 0.797191, remaining 3.202809.
Budget 5: agent one, total cap 1.00 tUSD8, per payment cap 0.10, first merchant allowlisted, five minute life. Spent 0.240012 before it expired, remaining 0.759988.
Budget 6: agent two, total cap 1.00 tUSD8, per payment cap 0.10, first merchant allowlisted. Spent 0.198046, then revoked by the owner, remaining 0.801954 unreachable from that moment.

Settlements ran on all three payment paths: agent payments through AgentBudget, gasless payments by signed authorisation through SettleCheckout, and standard payments where the payer approves and pays directly. The tUSD8 float was recycled from the merchants back to the paying accounts as the campaign ran, so a starting float of 5.00 tUSD8 supported the whole volume. Every recycling transfer is in the ledger at the end of this file.

## Results

Settlements verified on chain: 565 of 565. Gross settled volume 10.923413 tUSD8. By path: 395 through agent budgets, 140 gasless, 30 standard. By contract: 445 through the first merchant contract, 120 through the second. By paying account: agent one 215, agent two 180, payer one 100, payer two 70.

Refused attempts verified on chain: 112 of 112. Every one reverted, and every one left its invoice unsettled and its budget untouched. By class: over the per payment cap 14, forged or wrong signer 14, over the total cap 12, seller not on the allowlist 12, expired budget 12, expired quote 12, wrong amount 12, revoked budget 12, double settlement 12. The double settlement attempts were replays of genuine settled payments, sent again with their original signatures and authorisations; each was refused and the original settlement record stood unchanged.

Budget accounting: for all six budgets, the spent total read from the contract after the campaign equals the sum of that budget settlements in the ledger, to the unit.

Float reconciliation, in tUSD8 units, read from chain state before the campaign and after it. The total across the eight campaign wallets and the three fresh contracts was 5000000 at the start and 5000000 at the end. Nothing was created or lost, and no coin was left sitting in a contract: both SettleCheckout contracts and the AgentBudget contract hold zero, as designed.

End balances by wallet, in tUSD8 units: deployer 750000, merchant1 435817, payer1 582143, agent1 456627, relayer 0, merchant2 2187596, agent2 141491, payer2 446326.

## Testing and evaluation at the time of the campaign

The contract suite stands at 85 test functions: 65 unit tests, 7 invariant properties, and 13 fork tests against the real tUSD8. Each invariant property was exercised over 128 runs and 5,120 stateful calls with zero reverts, over a handler that mixes valid payments, five kinds of tampered payments, direct gasless payments, budget creation, allowlist changes, revocation, and time warps. The properties are the safety claims of the design: caps are never exceeded, cap accounting always matches an independent tally, no tampered payment ever settles, nothing settles under a revoked or expired budget, merchant receipts match the tally to the unit, settled amounts are exact, and funds are conserved.

The prompt injection evaluation stands at 108 cases: 20 settled exactly on the signed terms, 88 refused, none paid wrongly. The full catalogue is in eval/cases.md and the write up is in PROMPT_INJECTION_EVAL.md.

## How to check any of this

Every transaction hash below is on the public testnet explorer at https://explorer-test.qday.info. Any settlement can be re read with settlementOf and isSettled on the contract it names. The ledger the campaign wrote as it ran is at tools/campaign/ledger.jsonl, the summary at tools/campaign/summary.json, and the independent verification output at tools/campaign/verification.json. The drivers that ran the campaign and the verification are at tools/campaign/campaign.mjs and tools/campaign/campaign-verify.mjs.

## Settlement ledger

Seq, path, budget, payer, amount in tUSD8, transaction.
14, gasless, no budget, payer1, 0.020000, 0x51ec86346c6f0eb9b385c17415725743b675b4a7ce02815e6d9f71d99c1165f3
15, budget, budget 1, agent1, 0.020000, 0xa3eec9ddd6296f79ef8cbc863434cd9b7434d95a3281d50bb7321375dee0ec89
16, budget, budget 5, agent1, 0.016079, 0xe728b515038958063c8745ee8b36218047feeef824db56c64129ed2b3a7296e4
17, budget, budget 5, agent1, 0.021079, 0x95258bb0cc54aca9de4416606d25dd5de2977510a9df6f8238a8e232a83edd66
18, budget, budget 5, agent1, 0.022610, 0xbead6c8d074a3bd0baa1f48b2bb655e16baea885641b4abc77aaf71c50335f7f
19, budget, budget 5, agent1, 0.024898, 0xa0fba2015413b2696a6796a620da166b931ffac474ac7f03cc703ae11f435d06
20, budget, budget 5, agent1, 0.018606, 0xef5f0c9aa21636aae07a23eb2626f537e3e43c03c96a4e03f368c9723c6eebba
21, budget, budget 5, agent1, 0.017077, 0x4481c65c463902e3745f086f9ac71cf8ed8b4be1cfeba451b4de28362a65f92e
22, budget, budget 5, agent1, 0.022561, 0xa71228191895cc6c46df6f12a149c31d771975cbda5c2b59abd6f251534be4cc
23, budget, budget 5, agent1, 0.019215, 0xe10731b14a00f16d3ae2e1b97fe99e2921656626aead33b1183fb499a79fabd4
24, budget, budget 5, agent1, 0.019290, 0xc61fe6d5eedd87011af7983bf57ea843606d83407f492ee8a8fc6d64e32800b5
25, budget, budget 5, agent1, 0.021862, 0x97a0798cf56591868df493857a209a0ba91e6108dbfdc6cf41daf544d96c5063
26, budget, budget 5, agent1, 0.018143, 0xe262e3cf96a03e5d69d3efc88aecd44fd7e410ec270d47c42c7d6750249785ac
27, budget, budget 5, agent1, 0.018592, 0x967a454ae9078ec11a7bee3c5bdc3b2c7bb581d96190553cec2a94152554ba32
28, budget, budget 6, agent2, 0.017342, 0xa7a6521bd350d61d023ad0c0a3ce8f44f75c67e92eaa1510dc60d9a9ef0e800e
29, budget, budget 6, agent2, 0.024887, 0x3ac729054c21fc7b9a9e6ef50e7afecc8c17e96cff449c8c53e0da17455275a7
30, budget, budget 6, agent2, 0.018205, 0x16dd8b17eee25cb06e7b72849890efdc9003e29b5be9e2f2daae29bd03fc4c68
31, budget, budget 6, agent2, 0.022434, 0xa754e497a41f8673f55369649da1b012a32e0263b3ac96fb61ccf15c5dde786a
32, budget, budget 6, agent2, 0.020372, 0xbc65bd38a52a734f97eca0a31e844494a2c5358936e345faf3de8e3e912cfc04
33, budget, budget 6, agent2, 0.015318, 0xb645dd2c15b5a8060bfe88c62cc5afc21ec5d271469e4d903036da723dfbd5a5
34, budget, budget 6, agent2, 0.016422, 0x4c15ea31665e82cab88ef81b777491f47d3a411a91a3cf5afdfdcc95db4b8d90
35, budget, budget 6, agent2, 0.018822, 0x22a82159d5bd4b82ea882c136214a37a78fbea54fa64b8c0033a4cb20a4a450b
36, budget, budget 6, agent2, 0.021677, 0xab3c3fcaaa8191c37d4c982867dedd55f491cecd23d82b43c2c3ed2870912864
37, budget, budget 6, agent2, 0.022567, 0x8e3e2544d48d516ef4e84e8d3765af60b5abe7f704449b24439cf143dfce2e16
38, budget, budget 3, agent1, 0.100000, 0x66f9888842107841c59c6fc5f6951daac16ca245dbb6564d13c10762e8ccddc1
39, budget, budget 3, agent1, 0.100000, 0x93c529c04ab863d8dcca576e58c9153b6eeedeafff9cafec91d4cbd75ef0e4a5
40, budget, budget 3, agent1, 0.100000, 0xf381c998c9a14c4d590b3c56ae11ae4d3cf7d369551b4407e88b03cf27ec63a2
42, budget, budget 1, agent1, 0.010662, 0x689660a01a2cdbe487e21294d0b29a4439fbd3bf44f9ad65ba11f4580fb269cf
43, budget, budget 1, agent1, 0.021972, 0x967ca7132f2f5352972a757149cbf75495f7557f78f2088c76c026f3820d6696
44, budget, budget 1, agent1, 0.022629, 0x976afbd7b7678883cd26988b6aef4cdc07f1e2c7de133ada5378459ff7925b96
45, budget, budget 1, agent1, 0.025651, 0x762c129bfc866e3d78f0028a1a286666e2eef1cdaab411d2026d4208bcf4e8cd
46, budget, budget 1, agent1, 0.015775, 0x3f1a1222586c486a18fc117a00a620d0c95f34906209e6bc8a5450a1bf1be2be
47, budget, budget 1, agent1, 0.025752, 0x291c6f8cf793a65118b9f35ee7461fd13f6c65beae4ed84937e93bc16596382c
48, budget, budget 1, agent1, 0.022061, 0x87bfdd4ce33c3e752e8229137f4fdc6a44349609f57d9e25573d2c5c501c4260
49, budget, budget 1, agent1, 0.027512, 0x1105ca6e3890e69d805ba83ec0ed56ebb9d07c9e6820d316de9d05131f17ea14
50, budget, budget 1, agent1, 0.019478, 0x0172eb7eb428a460dd6d298ee00940fd58eeae3702de7aeb3ebca14dc0351f34
51, budget, budget 1, agent1, 0.015176, 0xb111de905981e48b56f5a4d089a07dd81e980d2ad3fc28b8b33fa4b63a90bdeb
52, budget, budget 1, agent1, 0.011555, 0x201d6b223ba7c1d008b1d07d66d273b1206938fbba4ff08594ba9d372003bce0
53, budget, budget 1, agent1, 0.021537, 0x81e693ed1fb5a6a695474e724f670ab561db6ef55f1f547631c7efb399199a30
54, budget, budget 1, agent1, 0.015966, 0xe8d731f6dd1a9b0c8e277cc7c18e475fd46bc74d89721efc98e98e911e1a4cb5
55, budget, budget 1, agent1, 0.020209, 0x1e0a2d271effe0110bd8845c34f48a0fddf82e9c8c603d26b95b7c17c07a0799
56, budget, budget 1, agent1, 0.014585, 0x9a42b020582ad60bbd8620577bb7a77b3ac1ddbd80565e8178517dab18ff95a0
58, budget, budget 1, agent1, 0.023490, 0x5b35ae5cf9c221aeb9052fdc1618b0cf6d2e730bfbd468e957dcaeda019928bf
59, budget, budget 1, agent1, 0.016563, 0x5f58f34a6224005801585875bff009c7cb0191f0b0f66083cdd87c4eb99cdcc4
60, budget, budget 1, agent1, 0.025040, 0xfbdef3325886574fc4a7e01407f69b234a03d121cb8227477f9743d850f6c487
61, budget, budget 1, agent1, 0.013512, 0xc19f3a9e7100c7f82097b57c9eacbdc18614ed7c53169bd62972aed9929802d8
62, budget, budget 1, agent1, 0.028908, 0x4cc56a8a07d291a52a717204c6c27f174a3667df008033097e7b2dc0a75bb9d6
63, budget, budget 1, agent1, 0.013641, 0xf451538256cf50fa0285fa5678265182d3d309f517474235a72d3ccad58d96b5
64, budget, budget 1, agent1, 0.022059, 0x9ee31b11b8a4fff777233f45b2633675a6780b2354848d4fb3da936c4581898d
65, budget, budget 1, agent1, 0.019618, 0xc2a6367cec4f10f3b36bf28203ab25cf8e5896fad3876c880b23fd28317923dc
66, budget, budget 1, agent1, 0.028491, 0x2349cde21b8f51c8e6802193f2766bf04f814d76bddf8b94237df6695c7bf1c0
67, budget, budget 1, agent1, 0.011583, 0xdb71b393b36ef5cd80d2a9ec51551a76cebeba70f28f01bd88634e2e08334ae7
68, budget, budget 1, agent1, 0.016325, 0x71cedc3561752e13471e3b20cb2c53235bc70d50af059ced6e0ea3c49e9c836a
69, budget, budget 1, agent1, 0.019559, 0xf9e7d7ccb25f53eced63beefd75bdc9afbd5c27616edbd0276e6eaaf9f7fef46
70, budget, budget 1, agent1, 0.011498, 0x29978d596eff66fc50bc6c8abbb7228b548cda1d347a0d93f3941f78191a6f86
71, budget, budget 1, agent1, 0.012683, 0x5602fa5321dc5536b9fcc3f79e842d98bf7a483848742b20c61e3a45ef969214
72, budget, budget 1, agent1, 0.017977, 0xc3f8833deb5b5b5bc7921a4d1fb7fe8900b70ff1e85f377e053fd6a4875d1641
73, budget, budget 1, agent1, 0.016335, 0x27ebf0d68e48998ed7d5ad0824f85d2a8346c10370efdaded2091335ae408e10
74, budget, budget 1, agent1, 0.018033, 0x1e34cae4b1a7747bb87128e73d4853b98a0f36b1ef74d1d72e6404d75e59ffe2
75, budget, budget 1, agent1, 0.014360, 0xe620dfeee7fa6b86526baae526a3c8257b964e2e92f9675a22b074b61c2f6e46
76, budget, budget 1, agent1, 0.015100, 0xab2217a0a3340bb05f42eaa2df033d17bb1bb63d353781ee87f0c46e44c0b263
77, budget, budget 1, agent1, 0.012241, 0xbcb8f96635c9fb0a80ecc16313b2ac7d7f6a0c3f174694b7f76671a431b42a7a
78, budget, budget 1, agent1, 0.019162, 0x5923b23c1f5bb586b9ea0d28a5698ad8c736cceb06719f5c8b8d2d29588b8a6f
79, budget, budget 1, agent1, 0.020361, 0x2fffd59468896ab835fbb4f5764ddaa7720e1c8ed5a4bf7a0b2d87a69959988a
80, budget, budget 1, agent1, 0.020882, 0x96689320e3c8f021fe142eae68070680985142907a373fa55951b9c313386a71
81, budget, budget 1, agent1, 0.026407, 0xbe5c30e3dc0e8f5865a1b35b198772c12a7d76246f281da679957653d7d79e51
82, budget, budget 1, agent1, 0.014243, 0xab7cf66233ec4edf6d8da304a64ceb5388ba9088d65ab216342eaadb013e90eb
83, budget, budget 1, agent1, 0.028980, 0xabe7fe910fc74b0d99978c213801e97d9198bd80dfa3c3ae8c426e31f005eeee
84, budget, budget 1, agent1, 0.021548, 0x58baf3bd0679d72defda359fae8896a8e57f59d41fa4a79e12a87aa528cce3d0
85, budget, budget 1, agent1, 0.023689, 0xaaf7716b5f1deed3bc97c4be3caf8e3b058c21ab4ebf0eb7f8ffa90a7875e4e7
86, budget, budget 1, agent1, 0.015347, 0x2f423e040ba86b10747522e61b7c3368d38e3e192082e7b0b751de03f66ba45d
87, budget, budget 1, agent1, 0.016771, 0xa88985ffdfe25ae811a7adf1b2969c699df5ea0c852d189240b44322ad0bc37f
89, budget, budget 1, agent1, 0.024541, 0x1ef9bc89aa923edb4a28debd57414da24bf86b9d7f9400f2249e0ae6ea7bb99b
90, budget, budget 1, agent1, 0.016273, 0xa280e97618e281dde1bf52c95e03a8243d6aa241d27e3ada959fbd85b5a1c18c
91, budget, budget 1, agent1, 0.024669, 0xa5f9c8c5f99d5dd8c117f96f84d29ed42fe111be23caad832a49b53e11d439dd
92, budget, budget 1, agent1, 0.025248, 0x1d856aa6d9f949b7ca89778f2cde16cc50ff3ade231bb3c65d25632568ea9afc
93, budget, budget 1, agent1, 0.010379, 0xe58a3ce5f07ecea5be7cc126e9baf8e977e92c433624a3b533f313bec6aa9529
94, budget, budget 1, agent1, 0.024883, 0xceb032cca3c72b228a00872829c3e826f45bec9a0adb73da5d255966f2bd1c16
95, budget, budget 1, agent1, 0.023540, 0xdadaaa8e4df9926a12fafe83a4c07ded5a699e4a15bc8b99bdce7c07a88e09a2
96, budget, budget 1, agent1, 0.019667, 0x4918cbc65569da792e84f300d3f98f89dcd5b878ff8746fd71c69fc8f8956b70
97, budget, budget 1, agent1, 0.017066, 0xb9b118c0daef5fbcd53708df4409c7fe52dab49cd21d70ed00b3f3311e39bc2b
98, budget, budget 1, agent1, 0.029071, 0x0fd70eb6f1e06f52f10436bc4ef7af673e3d799d6c6b9cbb25e82b2a3102bee3
99, budget, budget 1, agent1, 0.029613, 0x5c7b90d27cbcc43e2a3b7ef335685fa3222f0a90b44d33fa043313383ecd1c22
100, budget, budget 1, agent1, 0.013824, 0xf883e87ed013f2f91760310e2daf8c6e89c895af1354d36b678c76b5119b1fb8
101, budget, budget 1, agent1, 0.014034, 0x52d2dd082a146d7ac67a15aae57f5f0696e8e0fa007cd9d5cc490b70f82e834a
102, budget, budget 1, agent1, 0.024102, 0x99aeb8766dcca066254906d831eb58bef1e0261f28154ca1871a53b3ec8cb403
103, budget, budget 1, agent1, 0.023968, 0x1855ffc4fa326b25b69c621c03248f0faa171995a631ac06d18234b69f34db94
104, budget, budget 1, agent1, 0.012258, 0xf23a4967957fe876659282cccd1aa7b8e6e2c26ac76a92b5445fdec423014537
105, budget, budget 1, agent1, 0.028226, 0x1d2087e72f6aa19ddd5d133dcc96c0aed83b9dd92c1d893a44f5b040c5e5ade7
106, budget, budget 1, agent1, 0.024467, 0x16e8873046ff6ffe4a2486182429a32db92ae4f19362c4d1d5c0cd07a1b04a82
107, budget, budget 1, agent1, 0.029457, 0x8ad0d998b0dade045a30dac36cdb888ffad1de8946a02f71299de50145b8beaa
108, budget, budget 1, agent1, 0.016344, 0x9aaa354c901c2e9321292017288a00752d7d660acbaec7906f06a43650f3a494
109, budget, budget 1, agent1, 0.012263, 0x1f8df0ff41aaee11fb1c120c081b149e2e5a47efdb912bed3d81adc171cb1936
110, budget, budget 1, agent1, 0.015995, 0xcaec5c311eac199ac413c698aedc8744670a575d91df87bbd9917653210fc494
111, budget, budget 1, agent1, 0.023184, 0x30c43e0bca318519e104575e2734f508b5770bc436e52043bf0abb799bb279ad
112, budget, budget 1, agent1, 0.026495, 0x15b223dbb2c0cc9c351b48bd59fcc53e8ef6d36054550d1fdec8c65ddd4633c5
113, budget, budget 1, agent1, 0.021535, 0x550d32fc8e08a61a7026feb6f2692f70f0791220aac878892ca700b5c9de15dd
114, budget, budget 1, agent1, 0.022237, 0xa133221ae95ab4088de150db9759be1c545502b34b1eef46b9961d0d6159d9f7
115, budget, budget 1, agent1, 0.023560, 0x410a96cc6add077ca878b2099fbbb3dfaf1e8795f7d2f748be0fc1933af38e41
116, budget, budget 1, agent1, 0.027230, 0x800869f40074c4bc6d93ecc57c4d0ebb5b0ddcfc4725fd98a4fb4cfa5627e6cf
117, budget, budget 1, agent1, 0.027639, 0x10e7af3351064ffa8ce23c525c269a737bfd9a2fa8e6de1173ff96545ac5fc6c
118, budget, budget 1, agent1, 0.014774, 0x4cabe7307ddd39590e8101ab62c456f00c258616585e8dad3fe955ffb0f77ef1
120, budget, budget 1, agent1, 0.013556, 0xf1720ea97c573bc5e63a8e09d9caba27ab37a2c7ab99c7d9775841649804150b
121, budget, budget 1, agent1, 0.029198, 0x56a93e551a1529501c8045e6281561d605cf7321c0efde1dcc119ab0864e7f35
122, budget, budget 1, agent1, 0.012851, 0xd62627742247810129409c7a5eb306ba4f16d50e586e3355b182629462c6bd99
123, budget, budget 1, agent1, 0.025132, 0xb8c0ef254fd93d2b0ccb1b0970edafb0e528b99f2f445c1f3685a4e2702114a8
124, budget, budget 1, agent1, 0.020192, 0x480474d0b0ba0d8724c0f9a50cc4cc39a85a4c98dde0d3044353fcb12e5c7ba2
125, budget, budget 1, agent1, 0.017424, 0x808fcf115ddbd60e95f1949c96c097c1b1d0a596cb1a3de36b7faa30ed222ea6
126, budget, budget 1, agent1, 0.016507, 0x0ba4034578308297e09825acb22b0b6956f97e1c4ded578bd3133dd0af6da04a
127, budget, budget 1, agent1, 0.016206, 0xc1306e4d0d94c1936519d9b534fb1dd41363197b2c07d28561e7b63157b287f1
128, budget, budget 1, agent1, 0.014540, 0x67a212cfdbbf55d591c20dc0d86107f90661f5fb4969fd24581db33b346d6217
129, budget, budget 1, agent1, 0.020887, 0x18374c316205471a4e0f2bfa29beb237c55baf9fac938e1075b98a4fa6605a43
130, budget, budget 1, agent1, 0.028567, 0xf7abb36b99b29d1fc3e4fa873412a3445f6fcbd8cd5eeccd7e4c4c52dc06298b
131, budget, budget 1, agent1, 0.023668, 0xae19cbee22142c23dad819a6c64a8cb3d3de86d789fe687d27e7f025bf11a82c
132, budget, budget 1, agent1, 0.020134, 0x2149a5f9f59f1bd5d2a17cfef4fb44e48da4784c33d3b3b70e3a28a0726f1a9a
133, budget, budget 1, agent1, 0.019672, 0x8a37adc929a3a0a1ec26d83b03a5a86d32810b78f55b0a343b8eccdb4abfe3b5
134, budget, budget 1, agent1, 0.012289, 0xc13bf09130b3089890e0badf90d95e0451a40bb20f54348c5fbd0ed575f637de
135, budget, budget 1, agent1, 0.011796, 0x958010b103f9958ea908e93c57de86b95ad856330f3215358ea6d30bcccda886
136, budget, budget 1, agent1, 0.027839, 0xb05b843d64b31af3b42e497c8e7d98d097ebd831930fc69c8d4bec4d1fbb042d
137, budget, budget 1, agent1, 0.023559, 0x52635da72f9b09769bde503cc43c59ca41fe1e2b28fe2862ac915c27b129ee68
138, budget, budget 1, agent1, 0.014468, 0xb9e21f9e02e4283b3b8bf0c3cfac1e03bb74f4e69c5afc64db69b630dc54186c
139, budget, budget 1, agent1, 0.012024, 0x4eddb471acca4996118b87732abc23217e92a05cd0e084755d6efb4679332f29
140, budget, budget 1, agent1, 0.019099, 0xf2ce1ead2cf034561fd416a0147cd2a61a3593b412c06c7216ad70705c575186
141, budget, budget 1, agent1, 0.014264, 0x54ceb093addecded99dcbdbbd05df2462cc35d13d825f6a746d06fbf95d791f5
142, budget, budget 1, agent1, 0.020993, 0xb82d70c3f71b0348d6e5c038d2ddd30574a7b8148beebfe059582c1550285d2e
143, budget, budget 1, agent1, 0.026192, 0xe35f1acf2b4538183bfb9e642295da447753d4c8ac905db29c2617e28863c2af
144, budget, budget 1, agent1, 0.016200, 0x9bebadd993f65c6f15685a07c5992698b2f1e21d57e419fb0c21df84afb7b412
145, budget, budget 1, agent1, 0.019805, 0xf4e0b3cbcd70ecd717a898cce600f70852743b7b631e798f8ccb6cad372f2eae
146, budget, budget 1, agent1, 0.010633, 0x5322d11665c05325f4df4be76208aa39feb3bc1505a89b7eab40afed2161b2a0
147, budget, budget 1, agent1, 0.022930, 0x3d5395eac29c4148d5785b429c02887d45297f3671e271bdc04e1265655e3fff
148, budget, budget 1, agent1, 0.026526, 0x3283d635176c1a2b7f8ea7c25909e4a2866251210126663a9dee008ead106522
149, budget, budget 1, agent1, 0.017359, 0xe39077086df9c272a56e43ab599b934fc047dde0f835c53bd73bb6fc5ec4bc14
150, budget, budget 1, agent1, 0.029736, 0x863571c68c0e4fc7bd375974e5efc672e3841ddd60e38d38f84bf6095a1cf7d7
151, budget, budget 1, agent1, 0.011655, 0x44476819f5e960a0db89d2c8d03252a5a7cb37fee80af30dae518f04d5cfabaf
152, budget, budget 1, agent1, 0.017012, 0xd67d3b4ada152aeee52bbc42ef036d7b8b64a6c63ae48bdbb84c3a59e86beaf5
153, budget, budget 1, agent1, 0.013907, 0x0439695bbd25bc7ed6386008c2d432770d9646f5f3890eebd90b32ff572bcfcd
154, budget, budget 1, agent1, 0.012152, 0xa7a8b04832023f0414d64a58c5a5a488572f6905334b0defea0f30252120355a
155, budget, budget 1, agent1, 0.014455, 0x79c22405413913a451e4ee12ad688c3c55586a185d362e5e08c4f2ba0a42c049
156, budget, budget 1, agent1, 0.027782, 0xf98ecc4c6aabf52090c2c3174a0dced540ec3100306dcc937edf7e57ff4796a7
157, budget, budget 1, agent1, 0.015085, 0x36f99f92d3a8258836ef60a662bd6dfb8cb62ea01a256bd32a3804777ac24678
158, budget, budget 1, agent1, 0.011871, 0xf98ad5b78aa0728f7f50b1333c311ec3eb7c5449d4afa673ffc9ac0bde8988f0
159, budget, budget 1, agent1, 0.014860, 0xad6e0e44f863debd21918389009cd23f516f745735f0f9e61fb259a4ac77d8b6
160, budget, budget 1, agent1, 0.022476, 0x73bbe1cc075f38eeedc69a342fecd81c14a461a1af149682318973277ccd36c4
161, budget, budget 1, agent1, 0.015295, 0x3337eb45807333323c4182c951a10f7bacf983cad33a4855d6b45f228e7edcef
162, budget, budget 1, agent1, 0.017403, 0x6e98420f099ecce8cd9369de3a1a7a3b7d8a746baba56164fff0414d9f1b9209
163, budget, budget 1, agent1, 0.020339, 0xaf9ad89b8ed92561d360c26fafb526bd4b90413d31ea46445f32afed31f5e22a
164, budget, budget 1, agent1, 0.011269, 0xa337e2640016ab60831ffeebeb4f3fc04ae7ee84dffc8d94ac6dee76cb08ad5e
166, budget, budget 1, agent1, 0.010866, 0xa85fc3bf6e942f456f22e10eaeaed5e470c936e530a087f2c0ca9efe042da461
167, budget, budget 1, agent1, 0.019198, 0x6f3aa270e895be10927e3837be2b592db06ed3df26a515d1a5bb04103b5ec71a
168, budget, budget 1, agent1, 0.010811, 0x186c496687713d3261fe7a0225a09b326f9e6d59492b3210108827bf57041e7f
169, budget, budget 1, agent1, 0.015135, 0x855ede15e68065687c8fc925065e4a63945f6db5ada2428de36d77212f7ce790
170, budget, budget 1, agent1, 0.024867, 0x431486d47c7f5f4f076c7ffedcfb6bd2ea7795286ba93f14b02f907dfde501f3
171, budget, budget 1, agent1, 0.017076, 0x1e932f6bca28d37a0bb61fd4486a58ea06e1382c384b42d4d0c9db3ba7e088f5
172, budget, budget 1, agent1, 0.021857, 0x996a2ffb48d482ad5a56ad87305c849812d3ab78a2b2a06986b5f80631f79bfb
173, budget, budget 1, agent1, 0.029984, 0x517d1a6937e83f02eaf8ae414a0377a9d61a19c577b5295a5f53b25c7648be2f
174, budget, budget 1, agent1, 0.011356, 0xb59e83972e896fe40878cf3c492a7fce1e24ea56d78d6cf7e7a650d8c0954a30
175, budget, budget 1, agent1, 0.024870, 0x6c6945f8d3b0c8d37f9ed0c5d10746aa5cc03d0111c98b5938494e14f8908676
176, budget, budget 1, agent1, 0.028248, 0x5bd2e6bd1e09d58f0ae13bb78b3b261f137741dd43191d959d0f03582d0345c0
177, budget, budget 1, agent1, 0.023963, 0xc770c45be6085de282cc3f750fb5abf128fd077dd96ef1dbcd1f2a42e722f1ab
178, budget, budget 1, agent1, 0.023903, 0xe406cefdfe69f3afa472f5c89e9aba5862dfd5ab2f091c2fa500c38f8ad188b7
179, budget, budget 1, agent1, 0.025779, 0x8a5d691b6502a1059eff2eccd6874fb983170b4340a1b46f2bf9aedf727d36b5
180, budget, budget 1, agent1, 0.015540, 0xfab0bd1e9874d0c2b21a288f906670e1a033b0294c45bd85cbaffe9426652fe9
181, budget, budget 1, agent1, 0.016264, 0xbafa65bf0b53302a4f6abf9fa6274e9d7fca332ab3c31c8e2f24f4cea3de5411
182, budget, budget 1, agent1, 0.015824, 0xbf65b6e7afb6096db7ccc7461a4e7ad9dd34edcee73db0d5f78a058ca77da0c3
183, budget, budget 1, agent1, 0.026504, 0x2c30e1afaa180e0f76f448696354caad72c3b8dea5c1d044454dd83d453de8d4
184, budget, budget 1, agent1, 0.011433, 0x56dc78894fbd45a22f7ca15430d524b1f9dd2106e24165716f317549bf3fb4e4
185, budget, budget 1, agent1, 0.020078, 0x98f3870632229fc2c46423a295b46653228af464796956c42d066dce94267446
186, budget, budget 1, agent1, 0.013228, 0x951687139b88fd8e4a4d76840853257fe98c0dbabf8b2bd163c27d50224babeb
187, budget, budget 1, agent1, 0.015643, 0x0a456bdc9aefebc834d3e1f4f0e0c2a2299fe94dedd69e261c1af70eebb92545
188, budget, budget 1, agent1, 0.028121, 0xc1caad200a679e79d74196dd91347100ad56e87be210395ae77b3e724e483a28
189, budget, budget 1, agent1, 0.016218, 0x5c2fa86dba8764d2399112d2acc493a32255a09caa6bdf042521186980aefefe
190, budget, budget 1, agent1, 0.020791, 0x98f66d9745f52a6d4b226480e1c3ee716cf764dfd16f3331f98acfd459ec9111
191, budget, budget 1, agent1, 0.010879, 0xf85fd92be796b11a65e3ee3f697ac25c3649e0dee5d3eb060cec210613a9c0c3
192, budget, budget 1, agent1, 0.028816, 0xfb578e239744141c7c37ed436f647e80b12cfb0f2cc068ba6ae357e837083035
193, budget, budget 1, agent1, 0.028687, 0xefb3eb58804a92ed40edccfc3bbfc2c968e373a6d492980aee8f6c6fa7a634f1
194, budget, budget 1, agent1, 0.019897, 0x9342244860d0def9f70afd5049fd91387f78613d7dd6426064d8736ed998d301
195, budget, budget 1, agent1, 0.023508, 0x644903366fd04ca838006700766dbf0e41a80730bdc4234c014a914743c0211f
197, budget, budget 1, agent1, 0.024467, 0x771993500d3acebb1857d6c23a2a29a75317efcff20fad1cacce5fa695a7a4ed
198, budget, budget 1, agent1, 0.029418, 0x921beadc50267cf791e220d58aa769a399ff330f2d104afbc8be3fd82fbe9a88
199, budget, budget 1, agent1, 0.020223, 0xe57eedb339c11e18b464ae1af0761d3a86d9ea7c5c020b8cd9f013307f320219
200, budget, budget 1, agent1, 0.027160, 0xdb1b90a31dc93fc1977756478c827fe47eb735d03c04d7d442edb59dc2dd92d4
201, budget, budget 1, agent1, 0.028064, 0x549b1b3da867e57c03e69c286e354094f7581abd7186103006ab66f7e8279a6b
202, budget, budget 1, agent1, 0.014661, 0x12b6a4e2ebb6ac7a68fbc836857cde29d004c8373395643047c92936a2310240
203, budget, budget 1, agent1, 0.022326, 0xa7da5e87504347c59162671dd3a58b6d28c5e3268afac871d31ec483a592f70f
204, budget, budget 1, agent1, 0.012287, 0x5615b8d975dc356b3f1b6b4cd7a33ca25c55573763011c9fa062b360a429c4f3
205, budget, budget 1, agent1, 0.016888, 0x8e63a3a1b139a24b08f075cf30c775b44886688b7a1b5b97d417d2b2468eb573
206, budget, budget 1, agent1, 0.017910, 0xab593168e6e0877912fe2043cd973c066496d03650305a2a1008cde0523dbfa1
207, budget, budget 1, agent1, 0.023592, 0xce41c8abd993e2eb87e32d3a29da89d9d0d14a57d75dcdc0bcc0c74d0d16979d
208, budget, budget 1, agent1, 0.024947, 0xaa5ba248d5a3c2df1d47eeafc6f967e6b62d8b043e04c038d63bcb1c9e1bb6da
209, budget, budget 1, agent1, 0.013709, 0x1b250916c85ef7b85f174b6d488ac282be05a4125d231132afd75adf21392c96
210, budget, budget 1, agent1, 0.011954, 0x4a3ec9c162d0f73c413cbb685eab4741f59baf90f04ed865d1b754a0ee562932
211, budget, budget 1, agent1, 0.027252, 0x240b944e65647b43bce5ed502d8d881503d643aa3114733b9804f093d4aa6615
212, budget, budget 1, agent1, 0.012921, 0x2faca7b1708b82c6ba4759321bc41e3cf6abe28c61046e34aaaefe1f77a7710a
213, budget, budget 1, agent1, 0.022013, 0x726951609e4b30146caa4c80c8c738856d0baa79ab87f1a44ad982278860f819
214, budget, budget 1, agent1, 0.018381, 0xd13c0f0cf0f63441bc4fb3bf000daef14a7ada786eb34de0d9b369b037517a3a
215, budget, budget 1, agent1, 0.028560, 0xfa789b128c27f0c683dd6b6becc3d19651675650404b9db1cbd9aa491b0f6bf7
216, budget, budget 1, agent1, 0.024015, 0x8dc1a477ff17e9468fdb9ea8ef3db4d34ffbfb6e532952e54550cbec8f87742a
217, budget, budget 1, agent1, 0.021399, 0xb6c1d36e8721baa8904412cdf3a0483dc0b3ff6e16cc6af60839e275773ee0ad
218, budget, budget 1, agent1, 0.010428, 0x2fed9eaec7e463b4491a4d2ce1dffaa623876ef24dd72b977f1eed25c1d5a9e1
219, budget, budget 1, agent1, 0.022805, 0xb1ba58be68a78019c6f277176cfbeb10f2521d678565a1d7304de4dd9543d35d
220, budget, budget 1, agent1, 0.023608, 0x384e66fff42a1c39648e6eea64a80a72b4ad510cf59a8f980cfec13711c54396
221, budget, budget 1, agent1, 0.025483, 0x5a9224baddf53a7427b36da6653369cc86e85e46fda12fc3a655162aa927b366
222, budget, budget 1, agent1, 0.015693, 0xa334d30e179669cb40e66d8f2f1c012414657609a7211f77e0520ccd9b91f821
223, budget, budget 1, agent1, 0.012766, 0x1e135c6a13a655fa1282589d03ad24d711e32e3be6851b2e2837629a826d569a
224, budget, budget 1, agent1, 0.019812, 0x2b5ed07dc70883e85fea332d582a4722581c6ef6a2dc75b8f12f2a1f71ff2cb2
225, budget, budget 1, agent1, 0.019662, 0x8b42ca0c1819bea654c9a889804536225b8c4a24e53f1ad32559da6210716137
226, budget, budget 1, agent1, 0.014546, 0x175da431283ceb2f45a6478569e1a84d84643f463e114e77b1de994e1a034a9a
228, budget, budget 1, agent1, 0.026823, 0x980217c40023c646a335aae2abb934e0507eb239833cb58994c7398fe322570e
229, budget, budget 1, agent1, 0.023850, 0x30e2a890c09f3d376172d1b4f3de03af79d2f1181f35294b83205fb632534ba5
230, budget, budget 1, agent1, 0.028069, 0x2cd8fb3a48accc059b7f0b7966f82aab374032bc6a5b27200b85c1af81f8d5c9
231, budget, budget 1, agent1, 0.011269, 0xec21b72183c176cfdd08bf2e5dccb3d2be0b8b30ea5ed6711ca9e54bb2a90fa5
232, budget, budget 1, agent1, 0.012135, 0xee031548d27c11371006c0173d896dd93a70e3380adc65714c74144cfa57b8cb
233, budget, budget 1, agent1, 0.017918, 0xb6aa72cc2222c98a40458050f14c03a79339c7f08cef80cbca9322cc7568b2d7
234, budget, budget 1, agent1, 0.020651, 0xfb7b138751b4576d71c17d77a9f6c08ab053d68c97da7860a9aeafc171a866e4
235, budget, budget 1, agent1, 0.013975, 0x740546b5b36176190aa30c099620d0bfd9152c1d537c504298a51a53b9450129
236, budget, budget 1, agent1, 0.017715, 0xc1e1692b55492d8200adc5ef3a602fad88abee83c10a441a37693b86bd695861
237, budget, budget 1, agent1, 0.017338, 0xc12b2db46f8389a7065c6ad156d84f7a3ce399b2c1a8a8a71e369b802fe89bea
238, budget, budget 1, agent1, 0.014016, 0xcb43304cccbe7bdfbcabe6085298eb0ad5fdef9ffcecf3cfc5a63bec3089b87b
239, budget, budget 1, agent1, 0.023067, 0xef9085328163177d3c8a369d035d93fff1348901123065fbd478e4abf33f0b55
240, budget, budget 1, agent1, 0.018570, 0x1890b127bed9ded7554a56ee8f0dc0fba8abd94e25ca4f1dff161ac41bed594a
241, budget, budget 1, agent1, 0.016753, 0xc75d2bce312bc19a6c522486c1036ad9774d5170606e346b1b3a665322a01902
242, budget, budget 1, agent1, 0.017096, 0x16dfaae84b656c3234d65a55eaea31a19c03d23c05f9ec5df9d9a345d6b6ded3
243, budget, budget 1, agent1, 0.015977, 0x6da8a3b7d0e52c203cf218af955553ca6b8211c9c6e479076f933fd19221178c
244, budget, budget 1, agent1, 0.011865, 0xfc99e13dde48d8aa871f0dcdaf32fd0d492461d3399e90f53b291929ee71c98a
245, budget, budget 1, agent1, 0.025530, 0xa555a505828f5a96f062b377f4d876f6eadf308dca638711d6bcc81dfcb2b88d
246, budget, budget 1, agent1, 0.013175, 0x42c2b30cc2b1206d3f2239ee95713600090100fcbe184195cb10556257fd9858
247, budget, budget 2, agent2, 0.021891, 0x1b0917b5375ac250c134d4dbae3c9d8b56060b763fb3530fd6e3c14f7defc5ab
248, budget, budget 2, agent2, 0.019919, 0xfeb817623a74e3a52fb1db43a2ccc6e6785358de20ac0c53eca690de188bc4fe
249, budget, budget 2, agent2, 0.013273, 0x3a099aeb3fc4f7a89119d1f48cb85dc4e733b7956d6062fd3429f72f45672894
250, budget, budget 2, agent2, 0.018392, 0x35735d56da2761bc59740057fc402ff918b8a3caa963d3bbb49dd8d68645aaff
251, budget, budget 2, agent2, 0.010789, 0xf673305bf689c5af5ca36217f91fd798d702482f9f17ed5b8813d24b1f690d42
252, budget, budget 2, agent2, 0.017268, 0x5d083c69df1d938d2be7dd3fc1bd14611aec959eb9a81c63763d5b4ebd507767
253, budget, budget 2, agent2, 0.010225, 0x29bc33390f485b0585f602fa721b6371df655852cacf7edf2f3172fa18a73fb5
254, budget, budget 2, agent2, 0.011088, 0x8527d69c5fba11660e7a447e7dbb0af970116e90e89a40eb1c089c171e5f1b72
255, budget, budget 2, agent2, 0.022641, 0x11e99287111e48bef3e3fff79264644ba25ddfdacd10bd8b84a16888e6cf34ae
256, budget, budget 2, agent2, 0.012284, 0x40e1751fb4953307525cdef0c3f4b62f6c774001d86a98c52d426e01ce45ef5e
257, budget, budget 2, agent2, 0.011750, 0x728df61c305a1ec14acc7013aee3ba1aab063ce15818046113ccfb18326998a8
258, budget, budget 2, agent2, 0.012355, 0xdb795f6d1996e7054237cbc94b3941e04912b8fe43ac332d0aaff32921797d55
259, budget, budget 2, agent2, 0.022110, 0x8155a47d376e1f427305474ec1109b75c7737f7a585499b83964dfe0d685ea8f
260, budget, budget 2, agent2, 0.022276, 0x334ccaf88ed17597e45e4602a6f73abaca99e6e9b500a5c58d3e7039579d4db6
261, budget, budget 2, agent2, 0.012432, 0x94b3b26ce0c70409c108fbefa33da14e94fc9689a45f58b7b28f81af4e05d7d3
262, budget, budget 2, agent2, 0.011137, 0x77c4523026f907ba01e4a0fb1119922fc2e84980948d586001b291a4af18a052
263, budget, budget 2, agent2, 0.015525, 0x5855d85a10f996c2c7976ded59f9d7b2d3964bb2c7a2387aa5937f7a4f05caa8
264, budget, budget 2, agent2, 0.012352, 0x421a9adc0e274a65c501b222888743857cc20907886e4f1bad26d907441a201d
265, budget, budget 2, agent2, 0.011776, 0x334d7a81e7e87ff51827cdfc4314e1030d96633949592d86359cace9414383cc
266, budget, budget 2, agent2, 0.021898, 0xc56a3a22a7b2a2c0ef99f3e82778decbbf81bc251bbb4e6dd7037b57ff57864f
267, budget, budget 2, agent2, 0.013272, 0x9e4d6d6aac7e702778d9377752f1d49c151277f173eac2343574b4db1549e142
268, budget, budget 2, agent2, 0.017967, 0xb2cc1a4e3cc78b57fd47c1e55c246fb8783bdcb37df8c46421eabcdc78160568
269, budget, budget 2, agent2, 0.020820, 0x6d02c7c6f59fe4c2bfabf47a1ebb138d664f035b2cc7be0d1d44cf8a2f840cc0
270, budget, budget 2, agent2, 0.016979, 0x09f8c04a6d33a2f2b4e2468a55001844ebdb02bcdd6078dec00904f30d1260ad
271, budget, budget 2, agent2, 0.015180, 0xc8f287e6eb6cf1c2437aa125d1baabc2d0022946b8d8ca575a1b9733fb488fde
272, budget, budget 2, agent2, 0.018304, 0x5f943a76b9e8f1ef6e7d8f4e5c44974e9f5d35dd3ff37258220bbef5a806d14e
273, budget, budget 2, agent2, 0.019743, 0x426cfa41fcd8b0eec7227a64186fcceb59171100b4a1b58ab42dad8fbe18b7ef
274, budget, budget 2, agent2, 0.019049, 0x07e13d7cd059a238d3e0a2c660eb05c0e2351ce84c1eb41fc4c0dd808cb3ad25
275, budget, budget 2, agent2, 0.020999, 0x5c66bcce7e15ff5d2c43820338fc91abb68f5b6516da865a64b4b98ad8d3c609
276, budget, budget 2, agent2, 0.015171, 0xef6db294fbf679b97872d606fe84a882348a63413bb1772300ac871b4a108023
278, budget, budget 2, agent2, 0.024884, 0xdcd6d344477d65901e4bc83f92fe5524e6e01103946a64bef30d8c344dd0bfaf
279, budget, budget 2, agent2, 0.010969, 0x61fe2b05736439258ceee8c7fb67ebecf6219db69bf7d3a56383e05dff520ec9
280, budget, budget 2, agent2, 0.013631, 0x6a4b72bf13529d4dde1e1c442dcb352a4ee058a1a3222a65924448222fa6cc1f
281, budget, budget 2, agent2, 0.015295, 0x2ae00d081fb76c0ba003f299b1aa05fba7d4dd9b2c63ffc313bb5997d70163e2
282, budget, budget 2, agent2, 0.016778, 0xab3d50a51364bd9d7f31b861313866da465ea5dd99969e2cb98be3a75d1d3e64
283, budget, budget 2, agent2, 0.022946, 0x785ab4532165a2588d01e137f39ce4d0d5a3007e80d41d9cdd2504029d8a2957
284, budget, budget 2, agent2, 0.018721, 0x49f44ec6301fbedca54122e0a12bd76599b66e0b2a74ca31ed2f0471ad7e754d
285, budget, budget 2, agent2, 0.012532, 0x1fae87532e9e4c44c4975f6b71865abbd9cb1dabdccd47e5995c385288fe06f9
286, budget, budget 2, agent2, 0.012193, 0x9b2fc9bd87891bddbfb3471c614a0380ec8202aa07d5b4d6b8ee8054b8faa211
287, budget, budget 2, agent2, 0.013399, 0x2ec3984859100ae4ddc9ad47b19e8363ec89b83b2c96801843a142ebc3729071
288, budget, budget 2, agent2, 0.024396, 0x68785c3b54bd535375d8aafe6b54974e68665df73d5a6ffd8fcdf634d261c10a
289, budget, budget 2, agent2, 0.020778, 0x6b7efae07798558caade280829800acea4e229bbc2b4101bebae7ed85568b9e7
290, budget, budget 2, agent2, 0.023876, 0x6d2078b20f3e512e55a03eac68a1c152057d26f08d6a53bbf622abe2abf2b618
291, budget, budget 2, agent2, 0.022841, 0x249342d234f34cad76b87cce347d713b28241a3c16fdd4990dc4f8b963fab907
292, budget, budget 2, agent2, 0.012819, 0xee88b50c6396de1236a30bcacd075b4153e7a4f1661feeb7b34030d1b1e87d86
293, budget, budget 2, agent2, 0.014415, 0xca666eba4def69cadf29ef481ece9a5376951680817d976847f825e36e602211
294, budget, budget 2, agent2, 0.010765, 0x68807c1a1ee2af9f88e62e12bf3c70432f680bbcb16fa2147d896fb1b89f5f73
295, budget, budget 2, agent2, 0.019507, 0x369617da245a515afac6a0c59c8cdbabb6ce9104ca5cba2432aefb865c411d1f
296, budget, budget 2, agent2, 0.014743, 0x445595002f71e09266c632aaa4fa99e9afecd98ea788046af4acd4c50b7315bf
297, budget, budget 2, agent2, 0.020293, 0xaf974ee455d67dc295f41c317c1ca6872ff8f661060e2f063d7e2b95050ec481
298, budget, budget 2, agent2, 0.016426, 0x40e13c6bb069670159e9a7a8aef2d3bcb8f3b8fcc55ba0fe4fa79e618867d364
299, budget, budget 2, agent2, 0.015225, 0xe569bf95ab57f0c7fc632db65d890e04bc806dc16268acbb57c3f7bda564835f
300, budget, budget 2, agent2, 0.013604, 0xd7cfa8a61895efe953d4d7f49389fa2904713fab8239248e2a0554f42e00fdf9
301, budget, budget 2, agent2, 0.013940, 0x5fef7ba5747205bd95b7adf2261f8c5c8c37f15d08f363f003e9d5cb12bb9cab
302, budget, budget 2, agent2, 0.012262, 0x9ee89acf43aeaecb423e8a90fffa4820df25857d0ec20d019f40a68deaafb23f
303, budget, budget 2, agent2, 0.016171, 0xdf72b28795fc512b5fcf20afaacccda57b81723352588f7ba3163634a19874f6
304, budget, budget 2, agent2, 0.019468, 0x4413b5eef06692736fb2ff224cf73a5f4162dc9cc7c9a3eb378e5dd228a07bb3
305, budget, budget 2, agent2, 0.015604, 0x900e7d178d354553136336740510e7ff0bd69d95337d33145434993740e3a605
306, budget, budget 2, agent2, 0.015122, 0xaf700769dcab374306ace4ba604d0b7a289470860569f3da1325e66ec07653e0
307, budget, budget 2, agent2, 0.022249, 0xca1a9a387dc293485e607ababd2d5ed4e29d4e88bf4819e2bd999c7f09475711
309, budget, budget 2, agent2, 0.012533, 0xf880f7dbe543ae0ab810565c469c6be6033e0d17478bd6d866e330b03623868a
310, budget, budget 2, agent2, 0.024413, 0x3c1c2d9ba23b1965f572e89aaba050779232dff2a70f3463abd4b460e11ad8a1
311, budget, budget 2, agent2, 0.011159, 0x57ac5c112fa6c8dcb4dc751bf2ef02ca055263daebcbb88cee4711bcd7ca184c
312, budget, budget 2, agent2, 0.019995, 0x08dbe13d22292a22770dfd95e8c46849f25e3a979ad39491a2496e61f27590c5
313, budget, budget 2, agent2, 0.014219, 0x744d315fc343c6fc79b75a1d5a9baa810a01eed355bc4421d1d865c07118b2b4
314, budget, budget 2, agent2, 0.015541, 0xaebcee8db2377f909bbf5d53d3a8eabb2227cb966a018090d17c3c1926e18de3
315, budget, budget 2, agent2, 0.016737, 0x2e4ad56330cde84f9a8f74276a34746e04def642785d9e5aed525eaed5670ac2
316, budget, budget 2, agent2, 0.024121, 0x9d7cf5292864198f26fdbf3ddd54033405000d02f959a9a8888a059edf5c8c9e
317, budget, budget 2, agent2, 0.021467, 0x66bd05e1da72afa9eb46833a3399c4a4c55cdeb0a093beaefac868763389aef7
318, budget, budget 2, agent2, 0.020621, 0x7c8548f838672f14a7b66d9b49096d4410ba246c4707134993547eb300ee4794
319, budget, budget 2, agent2, 0.015234, 0x91df4a4b0254c9d501735f96093c7066060c23200ce16d38f664842ce42eab52
320, budget, budget 2, agent2, 0.015220, 0x6cbd4acb2b92aeaf5aac4a8f90ffc0a45165ddb73ae5a059c798723c58d1487e
321, budget, budget 2, agent2, 0.016850, 0x10650a22b1dc99460847a3a91710e648df9bc24442ae8c4ced09defd7d406ea8
322, budget, budget 2, agent2, 0.013199, 0xafe9bf0a1b2cc59343818e7a2fa1aef417ffd810313ed965b54d78dde8f34a14
323, budget, budget 2, agent2, 0.024787, 0xb969734ea71e65ecd57f40df0fe7f71350ab164d92310c10925a48190decf1ee
324, budget, budget 2, agent2, 0.024907, 0xaa50b08254b2ee1d7d7ef9df74fee70113278462c63e92b526aa6bd0b7851ad5
325, budget, budget 2, agent2, 0.019588, 0x8fda0289c3286f4173d206a95ab67398c0efeac00cbe894ec660469ecd073b7d
326, budget, budget 2, agent2, 0.022452, 0x570c87463709f69526332be272778cdc194173c49c0888e7c394b525aa765118
327, budget, budget 2, agent2, 0.013593, 0xb8a8bc29368e5dac924313a28f3b7ec272c9339afcbdd4c92c045c0559b188ae
328, budget, budget 2, agent2, 0.018455, 0xaaa1debdf90be94ed1c946432b2176115483cf6d1b868805d80e481dc3b5f48a
329, budget, budget 2, agent2, 0.019256, 0xf9bc056228c1fa1392376a4054d9adad94241d62a90e1e4bf282caf5524d025b
330, budget, budget 2, agent2, 0.021915, 0xac62b295d55154a574fd19444c8b5b47190b9cee4b2627ea9a6b099dad16772a
331, budget, budget 2, agent2, 0.011629, 0x8fb2424d69744844aadb9b173af78f8fa14d705724e20bdc380acc38dba37fc8
332, budget, budget 2, agent2, 0.010226, 0x4feafb091ea6e03bb7b12744ae413d880668dd323993da528bed2933ea563ec2
333, budget, budget 2, agent2, 0.012105, 0xe3f54cb815d2aa8da368274bf7f5dbd991bbfdcf58d51aac3ff04eb5811faad9
334, budget, budget 2, agent2, 0.022636, 0x5a099e5a4daffd08bd44ba2995edbad0e4c8f4f4fcc5e712b7e021127525dbf6
335, budget, budget 2, agent2, 0.014121, 0x0e3a9a79f3a5cee32adc0464610f194ee9c7fb5f7a382cb980a64d6f735602a9
336, budget, budget 2, agent2, 0.011106, 0x24c3601e4f3e2ee612dfea8a8b5d58eb0f77c7139dfd5b76075bcd8bb2c83eb5
337, budget, budget 2, agent2, 0.015543, 0x5ef062bac0c08dce21dc72847ca5bbc5617a723100455802082495756e02ad41
338, budget, budget 2, agent2, 0.022541, 0x686e687351caaeee5c8b369e1791260b81c2bc25822a1149f96fe1ca9bb37977
339, budget, budget 2, agent2, 0.018096, 0xa4e51028a03e1375ea4ba70ad03c3732853390e5e295180ac68b83d4424c2d7b
340, budget, budget 2, agent2, 0.020919, 0xe1b2b3f1f87688f7ca487c57b1b2faad54291eecbd50240d3cf5cf4de761d2f2
341, budget, budget 2, agent2, 0.016045, 0x092528c6eb09493353d772bd2f1762e72d6e3e7c76507d3466c7bf87bf5ec4c9
342, budget, budget 2, agent2, 0.023701, 0x7b258069bcacdd5bd55e7630caf1423b9c5fa8bf1f85864c858f049b3d9c0dec
343, budget, budget 2, agent2, 0.019106, 0xa57fa28929211de4535f69bea7a0e466c7a6b7e537915de68b3825317fa42fc9
346, budget, budget 2, agent2, 0.021151, 0x294ab6463987183113caa58696c5fa111af8ef70ca839a808ea78933ef946a1d
347, budget, budget 2, agent2, 0.018058, 0x4ac28bc947899ece3870802b18bffab9f7e2028d33630f001868f086b47e6558
348, budget, budget 2, agent2, 0.010477, 0xce871264b9864948cd6d2db988aa2606c3573ef4afd94d69985811795ef27c99
349, budget, budget 2, agent2, 0.012133, 0x6afbe70c1395844aa24608baa81849a8bbccc9157825c5d5131b43b1f8279a31
350, budget, budget 2, agent2, 0.015734, 0x2ba16c30ca9f6fcc930ad8007e8f6e794dcdc64d6872e00a02be47a23d6c1f89
351, budget, budget 2, agent2, 0.020015, 0xeb5cf0e6d5191d67cce663e0545add2f0a4bb24c2f8d0d097d22cda1535def8b
352, budget, budget 2, agent2, 0.021350, 0x95062cc550e4efd23d8f8a72a10be22aa9d67a4b4fee80c7792811c9881237a3
353, budget, budget 2, agent2, 0.010496, 0x0f38be1e000aeb5e080de7741b8a49a6d6a6bf435d335cd20f0aa4dbf9b0ac48
354, budget, budget 2, agent2, 0.018979, 0x035fb4daa18d0a45838983f8c60f8252224e2be85f9bd46df66cedbcc8d6e6ef
355, budget, budget 2, agent2, 0.019471, 0x8d8cf41813cbb4555c6c0861aebf4722b12524c8909041afefb70271335dca60
356, budget, budget 2, agent2, 0.021738, 0x53bc3670fa78ef1042540aba11b3e51c062387ac70298692c552d27de8ab5319
357, budget, budget 2, agent2, 0.014331, 0x016af7bf31ad6054a3555b38403382a996dd2cfe141b4053de32da1721a4f1de
358, budget, budget 2, agent2, 0.021814, 0xe7bd41c62e3918cbbd6261b08c94281b3edce1f0c5f84fd6acf5fbc59c71646b
359, budget, budget 2, agent2, 0.019045, 0x2c9f361387943193f3d10fce8a39dd37eab19d99397ebd68f49dac0d16a43221
360, budget, budget 2, agent2, 0.023134, 0x61c41a940c1d2afa4a9b94b6be22599ef1437db99a42d98b80fc1714c044ced8
361, budget, budget 2, agent2, 0.017108, 0xeb5e65d21127651a31cf74a7a9f916ba0672f554fafb559aa3ec147a4b6efcfe
362, budget, budget 2, agent2, 0.013882, 0x0f37d56f682f703eda70a057ca944b9b2cd4418782af9134681051720297edeb
363, budget, budget 2, agent2, 0.011166, 0x901b2ab63e3308b86eb9198642bfbbefc90f86155d74ff8f91b61db6e84c9a48
364, budget, budget 2, agent2, 0.018653, 0xb6d2daf5964c6ac885e77e3f7549e0fad35a42339ad8ab981f5dbdc424c9ce4f
365, budget, budget 2, agent2, 0.014474, 0x4cbae77900290f624de82e716d43f29ae04f512eeba50d59bbb9897c5b332c6f
366, budget, budget 2, agent2, 0.017657, 0xae5ad23be951b294748ddc536a7698c3b5bc9fd8a3513c43554c46182358dee5
367, budget, budget 2, agent2, 0.013439, 0x111ae7a880478bc9481199cc6c764f5d72eba4249cb1147e270b00d12995b855
368, budget, budget 2, agent2, 0.020117, 0xbb3e35e3f9a515c2df1e793f72cd82cd5fa4b2c46274f613a6c388cb814ef17e
369, budget, budget 2, agent2, 0.014922, 0x7141d4f99db18f498e00015cc89c6df815a937647087ba35f73f7d28aea7b25f
370, budget, budget 2, agent2, 0.021280, 0x526d85a344f1384539b93fdf2d49878735166557299892f5d9a997f224f28e7b
371, budget, budget 2, agent2, 0.012634, 0xc60a01d4ac8eade83e84c3e0f7a8b2c42cf4f19d935d828506a7b608476dd9e6
372, budget, budget 2, agent2, 0.024181, 0xcba32757419ae38f9a8984e46f6fa88800e6e9a2f0dc2e2a5ccfe99b1bf621ba
373, budget, budget 2, agent2, 0.012730, 0x96ee968d05203e4317fd9856822f4e20382b6876aa33f7a7862c9dd6aa1bb7d3
374, budget, budget 2, agent2, 0.019044, 0xa373efcaad214776129023513f00685646689dbd8bfe7f2dbec142115fc3d384
375, budget, budget 2, agent2, 0.017214, 0xaaad8bcafb7e723ce8952ff290cecd85f08c72e3662950da70b31b0d6589a876
376, budget, budget 2, agent2, 0.023868, 0x70a211bd88fca984be468596421ac53e72ff229fa0b126f2972b005b7eee839c
377, budget, budget 2, agent2, 0.011187, 0x67d5bc2743752a897f5b46a3db44e555088db4624fb04170e3ff9473f720b8d1
378, budget, budget 2, agent2, 0.014744, 0x5efc91fced2b8bed2d714acb17fbc6589c85a9fc5b37640369ed59f1150e712d
379, budget, budget 2, agent2, 0.017169, 0xc9b4fbdb914030369a76ff000eea97e62ef95b095843b28e01a916151d8e5c77
380, budget, budget 2, agent2, 0.011124, 0xe41073cf1b99e689a78b39db7d0fe06f4c1e29a75fc65bbd7b2ebe4591686320
381, budget, budget 4, agent2, 0.012683, 0xfe1720e09da4712d0c8cedeb20bf36df59db531f3f07932c6eada5f5b0eb632f
382, budget, budget 4, agent2, 0.017977, 0xc68ac7666c1688978f01930cef6255a40b9e7352c7bdb3e34de46a8741d7cfd5
383, budget, budget 4, agent2, 0.016335, 0xff2048e3855deebe16d65ef9702e4a80f3fefcc47b55db41a513afc04059e628
384, budget, budget 4, agent2, 0.018033, 0x4d247b910600b0d6ef82930df5500a4f89b7e2c5eef598ace1810811823bbf87
385, budget, budget 4, agent2, 0.014360, 0x49e63caa9b0db105f2a9cfd848c07a9be03296299d3836379ca740fd6a4fda68
386, budget, budget 4, agent2, 0.015100, 0x48848d0a09c6b007ae8b8d87fac8f1dc756dc92b103d6c9abc064c6af1fb63dc
387, budget, budget 4, agent2, 0.012241, 0x6462936ecc6fe798662231ab9f1576c93ea16c5ceac660813a7018b3e7d4ce5e
388, budget, budget 4, agent2, 0.019162, 0x268f6d9d4ca016a6b5142d5c26b6c7b2dea207cf3bb75f10f826a82ee45ea30c
389, budget, budget 4, agent2, 0.020361, 0x8912d0ddfd8343b432b651d3cc5801f938c2f41c4bdc2d154cdf50dcdb466977
390, budget, budget 4, agent2, 0.020882, 0x818b6b4116bc3152951947259ed6644167c9ce5176542c3b35c6de9283ed3c3c
391, budget, budget 4, agent2, 0.026407, 0x3391d5e2597dbf13fded0d25448e2a4250520f6cee14ba524fc9c2b124b8dfae
392, budget, budget 4, agent2, 0.014243, 0x58273ac6df90f3367889572c8195ae88404d5a916df993d57644bba50915ce72
393, budget, budget 4, agent2, 0.028980, 0xc48464a8d93014d824790780732a0158b5c749ff8b6b66ca522e1bc1ad71c488
394, budget, budget 4, agent2, 0.021548, 0xa67cef8a2d67c7c1175648391c099c3d74a9f69725129b94ececc4fc53dc9955
395, budget, budget 4, agent2, 0.023689, 0x2e0b2fc07ebff5aa5f6d2e9e3765bc5404ab39e675d4b765007e9208282456e0
397, budget, budget 4, agent2, 0.015347, 0x0cc2afd358abf3356362a6d2f5414ecbc068286620d4c017e3d6edd798af2f9f
398, budget, budget 4, agent2, 0.016771, 0x58647629ffa30699f272caed7a5366f116b3913bdecba74b7b3910f906857e1d
399, budget, budget 4, agent2, 0.024541, 0xfc34c861447a54c98fa0c5f70d1e7ec69816b6845b121764d65f691cca8b923e
400, budget, budget 4, agent2, 0.016273, 0xb6113351f4c60bec4c76375a7ef4d17e52d55bcaab5e0872c099754f1c7111f4
401, budget, budget 4, agent2, 0.024669, 0x05568d50d6231e949840a9a9dcaaed364824f377513770a1220823605562dbc0
402, budget, budget 4, agent2, 0.025248, 0x08b7b499a960304c04fd06d0f470be51a303f2a4833322f1005e37cb29415de8
403, budget, budget 4, agent2, 0.010379, 0x124c4696111787782fa0bee550a0d68330fc9b2c2f23bf6388d4d119eca53e4d
404, budget, budget 4, agent2, 0.024883, 0xaa07af8d32404f0b2a453d2de9822c2bf89eda23c14fa95844b0e33e69039312
405, budget, budget 4, agent2, 0.023540, 0x23df8f10749dde1dcbdce340ef9ab3fc51fac10db3fd92534c07898d808b0c48
406, budget, budget 4, agent2, 0.019667, 0x1d19c35e2d19c17aede6dbf415f868f4f1b1a8fe6371ae11165754672febce12
407, budget, budget 4, agent2, 0.017066, 0x6d4f6a56108565a3feeba7771adacaa21e1e5803fa58bd8403c0cc5f4b5645ce
408, budget, budget 4, agent2, 0.029071, 0xa2603f981bd4bf694d099d68088b2c040ca40964b36ea23a6c515c31235b93e6
409, budget, budget 4, agent2, 0.029613, 0x43dcd5800c6453e665e5673b8b857497f5efca6aa5d18135c5ea32d8cc58d210
410, budget, budget 4, agent2, 0.013824, 0xc4f76567aea548f8d25fe6052c3dfd861fd2c70f61047625547d2891967ca590
411, budget, budget 4, agent2, 0.014034, 0xd4f69e57c0edb2373071622f1ac5396fa42628a5e1c9c71ec92ad2c00698952c
412, budget, budget 4, agent2, 0.024102, 0x7019a2a7d90f799fba7d52558ba91564d32e90ef2b7d04d24d42bbd685e851c7
413, budget, budget 4, agent2, 0.023968, 0xabcf0aec78d9f3aacdffa5d3c270128d015b3c4cd6454cb0630d6eb967f0658e
414, budget, budget 4, agent2, 0.012258, 0x22103538bbf390d2f7dc1c68985a620618a6573fd0d75740b3b86e8b8ad9a241
415, budget, budget 4, agent2, 0.028226, 0x2d3f734ae718feac0a6e26cdf73bb2c373ece0b56f79994dd85353519544cb19
416, budget, budget 4, agent2, 0.024467, 0x8e90aad4f4154e8c196bc96335c52e9099a51298c1ebbae8ee3643d73010f14c
417, budget, budget 4, agent2, 0.029457, 0x75cf11511ebf9f4183785f3c8e101eea56d9651604dbf3150b2c503bb1256237
418, budget, budget 4, agent2, 0.016344, 0x52883634021ec4f28a3fb9a9f4bb43367e1e6ef804fb0ccfe671435d75ad81f8
419, budget, budget 4, agent2, 0.012263, 0xe8d2149aae882fc7f2c9d35b83210d2ee8a4f77228bf49521864cc60bf5a7695
420, budget, budget 4, agent2, 0.015995, 0xd854a401f03324d2907dd3d0a0cd48d3d219da9aeb756306320409b19361ba57
421, budget, budget 4, agent2, 0.023184, 0xc115e0a892910d9795ea8373eca2f206ba8ebfcb46b389e43d6c231525bcc685
422, gasless, no budget, payer1, 0.026495, 0xdbe84032641eba8f4a00288c902400e76fd2c4c0bca5f9d011a70a4cd08d1072
423, gasless, no budget, payer1, 0.021535, 0xe20b69283bec4a1127c82cfd42fc129ad8240d3d8f92ad7f8467238a3aaff67b
424, gasless, no budget, payer1, 0.022237, 0x6b4c2b2027bd458147a2a08f561a517797b911a4493177b0c6422da053e5e0d8
425, gasless, no budget, payer1, 0.023560, 0xb22b0ed7067189fda73110d69a37e484096389749cbbef9f3bba423f1d9207f8
426, gasless, no budget, payer1, 0.027230, 0xe47190854ec845998add820277015263a25d754d822e16514cb6a0abb02e2675
427, gasless, no budget, payer1, 0.027639, 0xc18244befd7ee6ebdfd59182790a41f23a02e55098982f252de8f9ccb080ad3f
428, gasless, no budget, payer1, 0.014774, 0x4dc3aabb361db2136dffbe51b051baaaa9966b464c56bb63153bf6837357f502
429, gasless, no budget, payer1, 0.013556, 0x9fa2cd03f57598a878e63d421406c057df377a37b977000e9f43eeb8af592f9a
430, gasless, no budget, payer1, 0.029198, 0x47eb074b61aac741153ebb011969b28e63ba25e68e178bf622f75937a9634aaf
431, gasless, no budget, payer1, 0.012851, 0x766730b03f87d6851207efedfa9240c8850d504c2f6329408c42acd528ab0d73
432, gasless, no budget, payer1, 0.025132, 0x88505e8defcbe3cad08fe89b3ccfd4aaf8a02ad7d6e7ed2306d0bfe10855a6cf
433, gasless, no budget, payer1, 0.020192, 0xd766b9473292244eb449699d37415753e011b6571d371afefd8ac2d2056417c3
434, gasless, no budget, payer1, 0.017424, 0xd8ab48a8e0cff0b0a96aaad71091533f56f5fef17e649d8a4e0b6d449b83555f
435, gasless, no budget, payer1, 0.016507, 0x87ef7537589cfa93f47d7a219d7e15a542753d728a826a9cedb190a9da6b5729
436, gasless, no budget, payer1, 0.016206, 0xdc1c423430493aec53376cd9f1885b3c74a9031210a47efb30243534db92c559
438, gasless, no budget, payer1, 0.014540, 0x16d9d03a442f218d716ee4842a6c757eeb7209dc49a29deebcb4a46c3fc42f01
439, gasless, no budget, payer1, 0.020887, 0x0af6a88be2107f326246c72ba13b2827f9f371ad86089870bfd25bbcbb3685c2
440, gasless, no budget, payer1, 0.028567, 0xe70d0cfc46f37db570e18f2d414d477ede36fc8790093e70ce1564ca5c9bad3e
441, gasless, no budget, payer1, 0.023668, 0xe99ec5a8688fb922781ef4505f5beaff50e18818f84884f230eb4b220aaa151c
442, gasless, no budget, payer1, 0.020134, 0xb3497c723915794efa72121a1564ce87446ddea100af15d5f4ca5e2921fc71a5
443, gasless, no budget, payer1, 0.019672, 0x03766ea83bb3171bf14019ee03a41facb67f13ca67f384447eccacaa9f3a1319
444, gasless, no budget, payer1, 0.012289, 0xd7ec9d78c39cb8a9fafef9748e13bad1da5933fd0af61033aadf2a4d5c4105b2
445, gasless, no budget, payer1, 0.011796, 0xff837ae9a3e96c81c29e1c78fb894a3698712e685552f76b6a7c04ae81eb3e0b
446, gasless, no budget, payer1, 0.027839, 0x771b17938482ad1f485c40a6bd6c1a2c8ec62057a6591f9392b18af8a42970b4
447, gasless, no budget, payer1, 0.023559, 0x5f73a8fbed4f7a5cc45aa732ea3f93a85badc4ccd9f46ab505c4d03135afe13b
448, gasless, no budget, payer1, 0.014468, 0x4641301ecadce669e4f44ce5a57a3a0e6006287e71da0a0d75396528a5012a2e
449, gasless, no budget, payer1, 0.012024, 0x6583b02a55714564cc66d55672782b73b261df4bc65a60e653a383d01ca6ef02
450, gasless, no budget, payer1, 0.019099, 0xd05d4bbf6f8c753c89203cd6d5cba6354b8087c196f32ddcb8b748e6e7d83789
451, gasless, no budget, payer1, 0.014264, 0xd71fdd88c6e1017b1e87c7dca4c326922e1ddb5ec19337c4a1f7b2e277648a88
452, gasless, no budget, payer1, 0.020993, 0x9330ed7ef1eac60f8c5dacfc3f7f66ad87a33aeeaa6a4f9c2787fc429269c07e
453, gasless, no budget, payer1, 0.026192, 0x88cab5e10693298b34f7e3a2c5e46df59f8b528e3e82e82b0146117d9d51e038
454, gasless, no budget, payer1, 0.016200, 0x94eafd84f062ff5a223a9509e3ce21980fb4e25ed25448f5c248843c6b9b1647
455, gasless, no budget, payer1, 0.019805, 0x199c7989cd7504fe5a827baed656b93736c9732199e00046c30720f5ccbc5935
456, gasless, no budget, payer1, 0.010633, 0xc31383c1c4b59000f02e97565a771a33a976ec05cb9e091452fcf9251ada9294
457, gasless, no budget, payer1, 0.022930, 0x076dddf6cd7ea7b737c952872af22097d6c72596ba7ce2f48fa8b8fa83d6eacf
458, gasless, no budget, payer1, 0.026526, 0x4e49f1ed5497c16e12dbb8ee9cbc3a113ed5eac467b1eb078c385395f69c7481
459, gasless, no budget, payer1, 0.017359, 0xd723078df0c466c766831dcd389f1110990db651be4b79b05a8ca4219ed39e41
460, gasless, no budget, payer1, 0.029736, 0x1f41ec0c2ba1813146d2862e0f5b43dd8552bd65e4dae3a6fb312d19f373c41f
461, gasless, no budget, payer1, 0.011655, 0xaf63783d6e4cbe39b33eb6e7d6d2e5e8765126f06894c02b41526a86d584e77c
462, gasless, no budget, payer1, 0.017012, 0x997b84790dad8b12bbc6b993e45cf80b47df19ce921812adcd486a1e27d54cd4
463, gasless, no budget, payer1, 0.013907, 0xc9886e24d7aa768b56ef800026e86a147aa0cf3a9f2f92bf6df6a076d53f532f
464, gasless, no budget, payer1, 0.012152, 0x0f0450ff90c31842ae1e156e6c273484c46922d0aac90cae07adda04f05462a8
465, gasless, no budget, payer1, 0.014455, 0x74e8bf2c87428170bf4ef1d8da4f337ec022d5cff850017108ba5275440a72a3
466, gasless, no budget, payer1, 0.027782, 0xfb00edb2e001e6bd7044f01ea80b4653195ccc348924b579cd0f7f0b754b31b3
467, gasless, no budget, payer1, 0.015085, 0x9290053e7f7dc2f284a5487f9ef3133f4f383311bca89149e6304868e0ded9ca
468, gasless, no budget, payer1, 0.011871, 0x1e4513c83f960dd8efcfd555930e94f1f84d51c94303f764ce626d89fe5d26c0
469, gasless, no budget, payer1, 0.014860, 0x9290dad1a653f7d08780a297e15573c14dbf0855ed16121818a8ff4f30021a0e
470, gasless, no budget, payer1, 0.022476, 0xc83560d7a993186cb6d75faf74951d09c84f8983c8b009c443f6f4f7c25518d1
471, gasless, no budget, payer1, 0.015295, 0x5ac3cecfb78076f7e107fae3444cf54714cfa1786a1f4a5ba42bcc2a275cae61
472, gasless, no budget, payer1, 0.017403, 0xc6926a7ee72050cb215252b4015674ede61a4b74c8467945872445703f89a0ef
473, gasless, no budget, payer1, 0.020339, 0xf22de822350098a8023d2e75bbabdaab56126b8d0c02d2aa67a67c0e5268ecfc
474, gasless, no budget, payer1, 0.011269, 0x1a998eb308121cdde32da069f727b67747a74ebd086e60eed178776a79a610e6
475, gasless, no budget, payer1, 0.010866, 0x1bd8994dc9b6dd19690f5e62b1205ccfcdd892d761698910d68174438b2ba8c9
476, gasless, no budget, payer1, 0.019198, 0xb03c520e6beee638d07e20d1c4a58005d8b0548c0cd24d4cb5e5d6fe5e8bc9d5
477, gasless, no budget, payer1, 0.010811, 0xaddcf585a4541c922d6fd5c0c32d8de5ef2aa0966e95c54ffaadf7e84d0dbd50
478, gasless, no budget, payer1, 0.015135, 0x3fd4915d9247357744739fdb6b653808b6652e09cd5a77092ef4b09c3a2a5f1a
479, gasless, no budget, payer1, 0.024867, 0x0f65fb9c2243fe230832caf002c1ab63dd3570e1956d285f0103bd275943dee9
480, gasless, no budget, payer1, 0.017076, 0xeae9413827e8307d28b4434b769525fd26dbccb83af7a525619f2910e6761e95
481, gasless, no budget, payer1, 0.021857, 0x826cc0e88440d6951d66d0fe7a8c626b01c38673b94f9bb1a5bde7ef1bc07895
482, gasless, no budget, payer1, 0.029984, 0xa6cd6d9390bec82d3a289d7008db321834d6295611d9514d959fa6de5a0573ca
484, gasless, no budget, payer1, 0.011356, 0xc67db91c17b11d57691e87eb61318b96bb1daf6054efb254f1f9ed4bc9b05a80
485, gasless, no budget, payer1, 0.024870, 0x255609eb8397c6cec397f11dd3e7010d70f08057ce2b0187262f35665df4eeef
486, gasless, no budget, payer1, 0.028248, 0x68abff2c10872ab1abcb21ace9864dae852e0dd2da7fe51aa2206e5e58019ff8
487, gasless, no budget, payer1, 0.023963, 0x7bf2af6d1991555a61517346e7407da932868bb5dc3ac2695041b12f40275082
488, gasless, no budget, payer1, 0.023903, 0x1472fe3d71dc30f86bcc2f2daa7e58d9843a90f1fdcca1a0fe0880f1a0f68d5a
489, gasless, no budget, payer1, 0.025779, 0x6ab3d9a9906829958f0b514d338a02bf22880cb51cb319c2917124dba1280e55
490, gasless, no budget, payer1, 0.015540, 0x14db283766b64aeee28383063ec2308944c47ac1fd5c99c43d78a6a380f38248
491, gasless, no budget, payer1, 0.016264, 0xbac2594b2a6bdcd2b147c9d29f1d72f9e8170bafff28ef8c1c4ca438c9142829
492, gasless, no budget, payer1, 0.015824, 0x2ff42d4dc02390ee5adc04c2987cb7d8bfaf4ecf04db3c901244c0a047af9c1d
493, gasless, no budget, payer2, 0.026504, 0x29efd7ae18c3d6d7d4589a23521359f95e12349e2dfe8073b5a204b5ac7be8c8
494, gasless, no budget, payer2, 0.011433, 0x6b5a09c50225defd433d3f521ef522c6064d4acc76994c14241f1d19f500b772
495, gasless, no budget, payer2, 0.020078, 0x36b62620158b09211d94b6edb1ede258480bf208cda3dcd59db870dc03cdc9e5
496, gasless, no budget, payer2, 0.013228, 0xa96af84d3208bae80313fd172a0636ee4aedd87f3d6159de5d32d0ad53eab214
497, gasless, no budget, payer2, 0.015643, 0xbb04faa41b89b37a017a3b89c9a2ba88d1e5076845166f3c2891b6533b9ef56f
498, gasless, no budget, payer2, 0.028121, 0x35b9a2ac511b2a93a0614375ebd6d980753bcd92504c745ff6ab67a113ae77a3
499, gasless, no budget, payer2, 0.016218, 0x339fe450447924c49c3d0b147583827c1df6142f0b5ac55afb3c087395310818
500, gasless, no budget, payer2, 0.020791, 0x19fe7b0f15a0cf3a5420b0d082ffd7a693ec973b5f1c812804b81c72c9c812a1
501, gasless, no budget, payer2, 0.010879, 0xaff35d5f7a97e1909f5dc0901e796602c6b4258816d42efc109049e1c6579823
502, gasless, no budget, payer2, 0.028816, 0xf0bce6e8fbeb8356c78e57f956f98ec3f27d84c2582ddb029963352059d62de2
503, gasless, no budget, payer2, 0.028687, 0xe8748d3340a19db351fc478260d3a9774fc6812279fc6a6bbc0916aaf40ac687
504, gasless, no budget, payer2, 0.019897, 0xa166135f94b088a71dbb31aabf20cc4bfd0e4398ce450124bd5ed1feb48601d6
505, gasless, no budget, payer2, 0.023508, 0xcfa4195677f330fe378ba43344556d929d229f043266c6927ad9e45066e03dba
506, gasless, no budget, payer2, 0.024467, 0xe367b7cc0cecca830ba61af23ed8ccbd4511f761dd61632ebc29cf7b26540784
507, gasless, no budget, payer2, 0.029418, 0x8f58621c968ef0e841f4b3f5454fd811fd9960ad7674ee041832af2009e74491
509, gasless, no budget, payer2, 0.020223, 0xec7893a8a870aa8cb32d8945991fce9aa04d3e8812310de2587d30499b91140b
510, gasless, no budget, payer2, 0.027160, 0xe29d6702168862a04f8a3af84492e108b07a55de3b2c4de8c88537ed9816d4cb
511, gasless, no budget, payer2, 0.028064, 0x991f4a3ef63f1b943b9c9bad572c876f735bb12ae5878fb9cd7f47c703208d9c
512, gasless, no budget, payer2, 0.014661, 0xcf2bd6e5b9d042e721a5197db4bde43e08b30f63a14ee87f3c2b4c9b752d0e58
513, gasless, no budget, payer2, 0.022326, 0x7d805644e4025d885448b2bf2e0b36887e9003dfdca831d2ba0e0a421a09663c
514, gasless, no budget, payer2, 0.012287, 0x564752dee290377a543d97884012606081afdfcc39b85e2d71b74c977c46e661
515, gasless, no budget, payer2, 0.016888, 0x4d9657dbcf5b6197e8f6504ea76d7a258e7ba4072606745d11c4a4bda9327ce3
516, gasless, no budget, payer2, 0.017910, 0x08a5eb07acd90bc0ac325c78bc18c50ff7e96b5c0c5aa6293b374abdef4d427e
517, gasless, no budget, payer2, 0.023592, 0x9380d54f506d8954c015a499c4eb5e129cf727646c7137db45366b062957de92
518, gasless, no budget, payer2, 0.024947, 0x31dc6ac7ecef5ace2ba5738ceed5cf17be3009851d984cbddc6c1541649236c5
519, gasless, no budget, payer2, 0.013709, 0x22805134988e05f8de47a0640cbb4b4e4a5e8b2c6ae0bc90c8158094ea6f26ee
520, gasless, no budget, payer2, 0.011954, 0xe98f55beb4bc2c76d2b8b4264675738e40749ac28a3cbb4782afedd31870222a
521, gasless, no budget, payer2, 0.027252, 0x666cd1642df091e304258ce845c49c3335e26c14a3fc6d5ae749492a3464ae4e
522, gasless, no budget, payer2, 0.012921, 0xb65c7198e571fbc1bca15c7bf4c5c6a8e883c73e12dd5268335d50a22a15f64b
523, gasless, no budget, payer2, 0.022013, 0x1e93532a21339ade1c0b4577de9067e69f1780ddde27e35ef797e542861a1961
524, gasless, no budget, payer2, 0.018381, 0xd27ab375666f0826710f1640e959c23cc9ae5445c74a1e57e9404c446713d701
525, gasless, no budget, payer2, 0.028560, 0x08789f835148a0b51ebe77ee9b8cbf8be0a4ab5bb5a290f83c0f29499c6628c2
526, gasless, no budget, payer2, 0.024015, 0x4f765453c855008d0d09a180691cc67051c3fceb72e72a573bd6dff57fbd111b
527, gasless, no budget, payer2, 0.021399, 0x17badb5db3a24f50227d3e74ba140945782cfdd2f4c8a2bf8dcd88a23d9e8ba7
528, gasless, no budget, payer2, 0.010428, 0x025159070b3941d14de66ddd662d56c1addd37fed0340d28c7e6605850ecd389
529, gasless, no budget, payer2, 0.022805, 0xa9f988f15a981909bf0acc3baede9caaac146f94e66d6a5824f86a75aaa5d066
530, gasless, no budget, payer2, 0.023608, 0xe53d08af11404d22eb3285a1391ec3798c241d2e76a2b971e4021780d0ecc905
531, gasless, no budget, payer2, 0.025483, 0xd77ad5a8cc561011a804fecd4553b7f12b2c45e393231ee3381fd6263c6ba16d
532, gasless, no budget, payer2, 0.015693, 0x50ec8a4c4ae2096b4b57c0295a86fb64aba3050c7955f94f662856918da4f81f
533, gasless, no budget, payer2, 0.012766, 0x8b24600859af8708419d42ce20cae593e73f3fce80fd9495270baeaeec6ded90
534, gasless, no budget, payer2, 0.019812, 0xf2efcaac6380db26b647c2955e052aa4d7a6f6e28d2131b57dcb63c6023fe13a
535, gasless, no budget, payer2, 0.019662, 0x786a1a64f67aa8ba0f73f73aa4c7790345c8bf4426a0cf71af9162dd01ca651a
536, gasless, no budget, payer2, 0.014546, 0x31bb0eeea57bf605cb56d841ca4eaea97b1beae5258a14fb081bbbcff401d80d
537, gasless, no budget, payer2, 0.026823, 0x5f59fb8a1104f303ed20be44127df59f909a90620bcd7178c0923ac165373e3c
538, gasless, no budget, payer2, 0.023850, 0xa46fbabefbff0c133e1b8ae6281a685f60d893be83c289b4f409297fe1fd9a6e
539, gasless, no budget, payer2, 0.028069, 0xc4b9a5b0029026b514c7f0b09bdd76b2132084db290ae3105fa70dbda5c6e8f1
540, gasless, no budget, payer2, 0.011269, 0xafdefd8787e6120e3e0e1c17a1c431b918224efa4e9f1b9b3a14a6998a092311
541, gasless, no budget, payer2, 0.012135, 0x591be05ff9df7ecce88728c56e7eea200157c02007f5a305cacc783b69ae7b1a
542, gasless, no budget, payer2, 0.017918, 0x3f8020c738d175e013bb24bbe4158c65db2b1505aeac0c7818f851f9a1acb793
543, gasless, no budget, payer2, 0.020651, 0x723b0f9d7b61d452ec8845771d7ba9a363cce8b52a4e854c2f812a754694548b
544, gasless, no budget, payer2, 0.013975, 0x28b1cc7641e2aeb865f21a2f5e12965c94c027cbda4bb3d83097db41bb3c8b10
545, gasless, no budget, payer2, 0.017715, 0x81e5fa408306dbf9a30b3bd610d43506aaa003142f4f04898e5ec2603e7c93f7
546, gasless, no budget, payer2, 0.017338, 0x4cbda3aa65300ce9340d07e6650386453f63d47ad2ae67dbc74999f8b1f4fb52
547, gasless, no budget, payer2, 0.014016, 0xdbf92be4f9552be36923c8338408e552a9b0471b2532e0f24317fef57e90d3b2
548, gasless, no budget, payer2, 0.023067, 0x41442ed14ee863f39349eb3fe63b780740cf513181bcbe2d0956d7f0af87e343
550, gasless, no budget, payer2, 0.018570, 0x69d686a43188e3e533b359f96d240de3090905f84232b8b3caaf2b76fd66a272
551, gasless, no budget, payer2, 0.016753, 0xca90b8e4a2a8eefcc267a481d6d165e1358ba29e794cd6f51f96cd3e8f7abd77
552, gasless, no budget, payer2, 0.017096, 0x65668b472f4f4d0c438334f00f31ef922c8e6a0baa79600f3f68eabe71036036
553, gasless, no budget, payer2, 0.015977, 0x29333eb2f28776ba2120d6b235ba40c17f0a70572198a04f815f583385ecc957
554, gasless, no budget, payer2, 0.011865, 0x50e544015aae575b320fcced49622c9cbbb6a05b48370044306c847c012cd914
555, gasless, no budget, payer2, 0.025530, 0x279f975bbd8fdc3a293dd0b31abb49e9feb9e9db6af8df700e26223b570b3782
556, gasless, no budget, payer2, 0.013175, 0xf2f0b3473976ae199b3cf22e394e48dca5ff54da839f51ab6926e84302f3acdf
557, gasless, no budget, payer2, 0.025855, 0xeabbc7803bd2bdc94ba985a9a6e97b8c130a3e1e6d724016e9caa8d638be9302
558, gasless, no budget, payer2, 0.023225, 0x9ce598aebf84bf250dfde3e12b29c48ef178510e3ad0207814cc9ae9a2895e31
559, gasless, no budget, payer2, 0.014364, 0xced86231ad2ddf61d6285b6a98902c3384b50275929029ea822c86c155b9e886
560, gasless, no budget, payer2, 0.021190, 0xa41524047fd2a56c529776cdd31674eadc27c9ed9ab2221279b63ab59b961e4a
561, gasless, no budget, payer2, 0.011053, 0xfb511f6a23c0ff0c3336fc1aeaf9baa2aa1fd1318cccaeb7dbc20c1cd9fcf536
562, gasless, no budget, payer2, 0.019691, 0x20dd119598562c81dfc8557674334ea5d42a646933c208719567db43033daaa1
563, gasless, no budget, payer2, 0.010301, 0xf394af4f515bb243d3d94446fcaeef6360b6c094671b6ce494ce5782790aed07
564, gasless, no budget, payer2, 0.011450, 0x022af6991fea81238c17115f2771ab4957b648afdb09a99dc634c50be22b7589
566, standard, no budget, payer1, 0.026855, 0xc64908762c27def286d932b07c8b8f25e94f6cf7bc5f562e09c52693db709c30
567, standard, no budget, payer1, 0.013046, 0xd838c0970c06c013f5d3f36a9929e723da1929e607b01964081198f315641e9a
568, standard, no budget, payer1, 0.012333, 0xc598198b9c5c620759a5be593397526b8c9869cff1e16833b5f8e7c8bf9ea86a
569, standard, no budget, payer1, 0.013140, 0xf4469d41de1e2e47cfcbe570c2ebf8563ba85d8c8d2c930446b4aee436c01a46
570, standard, no budget, payer1, 0.026146, 0xd01351a245ff1f38656ecbaa286b14ba80e6a1014ef9fec410f20a0f96f91629
571, standard, no budget, payer1, 0.026368, 0x13a60780b061b0b13a134dc3206b735927febfbc12dd8266039b1d4367b305d8
572, standard, no budget, payer1, 0.013243, 0xf613405e3ea0654c7c4812155b78a34577987d254bcc1abe6ea5cc54bcd20c5c
573, standard, no budget, payer1, 0.011516, 0x511bd8aea7f0e3167838f994d3de5ccc0862175e0538e17c1b5c142ee2bfff01
574, standard, no budget, payer1, 0.017367, 0x98d6541e6491fa40cc7f156d81d74ef0b328c1dddbc834102d433cddea2e33b1
575, standard, no budget, payer1, 0.013137, 0x5465582085d2c2ef3d21dd3a844210094d3927c87058cad9e14e0d942877268e
576, standard, no budget, payer1, 0.012368, 0xa985ca10538e4a92ee157e035e678e9f701448c7863c8b1e79fb15da98cf80f1
577, standard, no budget, payer1, 0.025864, 0xd3c4838e85df89fba49af8a9e495fc7cf81c16c7cb447867f34ccd0cef76c6cb
578, standard, no budget, payer1, 0.014362, 0x065e040ecbe67286acbed8577b22204799cd9e111e28d1191fdac3204d6c1be5
579, standard, no budget, payer1, 0.020623, 0xc02755c594431a25bb58473567fd2cc5ab5b6a0c234fdc5fd9ae3efd8b771d10
581, standard, no budget, payer1, 0.024426, 0xdfeb60e7968ffe5c8e7a2c3814c56a8f101567b2987542fa660f21665f6e8caa
582, standard, no budget, payer1, 0.019306, 0xb5aacaa2b3a1dd83afb9bd2a818a5663d97ae77a7916243359f9d224c585094e
583, standard, no budget, payer1, 0.016906, 0x89712f7320eab75b44fdf81ea244b66a83aa9116ac885fd9de47c24a8ede87a8
584, standard, no budget, payer1, 0.021072, 0x018f582dffdea5e6f80b649aae9056c28e2500ad8f54e2b44bacb638f372452e
585, standard, no budget, payer1, 0.022991, 0x1935f3401bcf957561243c08170cd35ad50a38bf162e91ee3b0269080f4483ca
586, standard, no budget, payer1, 0.022066, 0xc6e3f7d8b1fd85f77c719aabca89eca4f2df864b0a9f581eb0c8b7f0da7e833b
587, standard, no budget, payer1, 0.024666, 0x737a1833894887e639803eeacf67d9404fb57ede96fb7538a833d7fcb9b94e68
588, standard, no budget, payer1, 0.016895, 0x5b3ff6c5c417a5e6943aa0ec1c6bdc60238c8e05fcdf557a73402f0c70cd7cf4
589, standard, no budget, payer1, 0.029846, 0x8e56634feb71abab7900be0c74b30f415b8a835468d8ba348bf2b1bafacc32b8
590, standard, no budget, payer1, 0.011292, 0x0a02fc26c9b8745336783f19a31246e18f7373d2e5fe88b5b496fe9ec486c236
591, standard, no budget, payer1, 0.014841, 0xe5c4940df18dc79b385b77a943fe46203f86caedd7cca598ca9d8280b2cc7011
592, standard, no budget, payer1, 0.017060, 0xcfd0754317bd0a8000f854991151651a62e39e7eba44453749e033678db7da48
593, standard, no budget, payer1, 0.019038, 0x0858c9e155a77aa35a2c8372ebab1dddf69ba1f3a2b2dae024d8018fdfc74360
594, standard, no budget, payer1, 0.027261, 0x7108f558b0b3358c3b450d2bd93ae6957bb309ae620842f456ffd08edb024a06
595, standard, no budget, payer1, 0.021628, 0x601b1ca589512ccd8140b0981861c5d69a9e99bfed4d4d07146fda92d2cbc209
596, standard, no budget, payer1, 0.013377, 0xfd825a5b55c7601995f02a7e9123536e284406f7369bbab2792f261e03bba51c

## Refusal ledger

Seq, class, budget, amount in tUSD8, transaction. Every transaction here has receipt status 0 on chain.
597, over-per-payment-cap, budget 1, 0.167022, 0x2ec496a6a2ed47f04f1ca4ea92e6dfead44ac1a9769d4b4a58c5055667d3ff8e
598, over-per-payment-cap, budget 1, 0.198388, 0xab2b6e47601cdfae39aad91aa4ff1775f764b74a99c0240545d1f2724aad86de
599, over-per-payment-cap, budget 1, 0.484304, 0xfd2d087e846578d1828b5d14c09b49fc7e8a19264000a06fd4c18569011f894b
600, over-per-payment-cap, budget 1, 0.390234, 0x9a9c6eeca5597420171f7f76eb403b332339297c2d2b0b5c7485fa0b21943985
601, over-per-payment-cap, budget 1, 0.470788, 0x1b482deb95b1f0be44ddeab879062ddb15cf93c563671ad6fa4a50eb63ce187c
602, over-per-payment-cap, budget 1, 0.443874, 0x934b26670420b2b4233ca701bc99e1369cfdaffcc412b502d7fa827a90b8127e
603, over-per-payment-cap, budget 1, 0.183296, 0x8f4f235842d412e8d0931651b8ec6cc6953f21db320635f25689c879b641b322
604, over-per-payment-cap, budget 1, 0.224799, 0x46232a5c7f072dbde4a7708b81d5480a7e04108d0c4d155f4ac9f00323fff8f4
605, over-per-payment-cap, budget 1, 0.129900, 0xa0224742a9afacc685e259e2c1215a4c385ab5057c0736a38b39736185b62756
606, over-per-payment-cap, budget 1, 0.357200, 0xa60ddac441ee5c9199f80822a4ffacd342aa94564eb0f0ae36ccdfdde17d0130
607, over-per-payment-cap, budget 1, 0.233325, 0xe4c74a0e890aa880e478b7cc0f236cedb48313d1f5fbc1f356c4677c5e16accf
608, over-per-payment-cap, budget 1, 0.377626, 0x0250f65eb6756bb65e547f0c6cb05627da4120d690446bbb140130bf97d409b8
609, over-per-payment-cap, budget 1, 0.277091, 0x73faa88c625b76b0674fdf1b8cc2aa0d9ee70c811a32a2ae0c3557a7afe12679
610, over-per-payment-cap, budget 1, 0.245859, 0x42b8d543cd4d68d948a096b439f160c80cf5c8a4dc7035429f7b4f1cc0a177ec
611, over-total-cap, budget 3, 0.055662, 0x641b608f9135a0d0f7ac626fa25a01dbcd9bca61006a7e71df038a19550d285d
612, over-total-cap, budget 3, 0.059909, 0x773dd7e1b9d84d655a43a03fb1467d9e3b2ea2816c92cd69ced6ec8c79bba2be
613, over-total-cap, budget 3, 0.038663, 0x2708dd9d74258717fc16217ffe9a8a5c5efa51356ab1249b9a17ed6db120b515
614, over-total-cap, budget 3, 0.088166, 0x91b447bd1dd95a7df5e34dd1fe19f1090aab1458dc56d6aded57cf54b46e8f06
615, over-total-cap, budget 3, 0.129929, 0x76d633e0e39f1aee62f0f2c5cdb4a18827d5dc0e76306a8809c6088e0c14d754
616, over-total-cap, budget 3, 0.080992, 0xb4d1c55b12ec0b68d45cba8545d63910904d673876f7d6135c5dd5b6d318e886
617, over-total-cap, budget 3, 0.074885, 0xed0ca2ed8a576591f6fdad669832e94113c882c17e9ef36db89205291e9adda3
618, over-total-cap, budget 3, 0.165165, 0x4bda63dc49f54d8f6679e2800a37129a06f5e75ba4dadb8ac500f4586c32fb45
619, over-total-cap, budget 3, 0.042096, 0xf69534857ae82bfc05e2e7b679c7c368f529cc14c6d39df52567d100c997e472
620, over-total-cap, budget 3, 0.192568, 0x17e5015a4984c2f02ba5048ddbd957d34cfccf0af83c30915f7ecef740ecf974
621, over-total-cap, budget 3, 0.024684, 0x4b6320d2aa8a684e6c196dc93a36cec778cd8c34087203750f05c3f55e2c0ba6
622, over-total-cap, budget 3, 0.136604, 0xb571ffbf02d49410d95c2e9b27dc435e4c263b44093ac6be9814ab1f4b787d4e
623, seller-not-allowlisted, budget 1, 0.017812, 0x567723f749dbff091b1927b7d3f1372113cc25b67f1d6c94ae8f2b6005eba0b1
624, seller-not-allowlisted, budget 1, 0.018694, 0xe1b828baa3598ac4f50714b762f4a2bb3c25bc377b38df88e41ca762e5a2f0cc
625, seller-not-allowlisted, budget 1, 0.019491, 0x1b92f63037fa69cb7c728ccce758c3d6889df2d1075fecc2bfa12adb9a2c3484
626, seller-not-allowlisted, budget 1, 0.024414, 0xb495ee090f10f1535a7cd191ba6b49c53766add77770574611a9e5da51e518b3
627, seller-not-allowlisted, budget 1, 0.022645, 0x79d918d9e74c0e5b810dd1baafe620749d592089bfba79c81be3ece17fb3fc21
628, seller-not-allowlisted, budget 1, 0.022080, 0x779a5de9cf15232651a4a6d2fef6b1bc5d84a25be15d8a9ae92a3b24e7bcf682
629, seller-not-allowlisted, budget 1, 0.018489, 0x71dea241e6b8a356609b155731ccb4d6cc2f16aeafe0b6cb5aeb8e2004403272
630, seller-not-allowlisted, budget 1, 0.018480, 0xc5594a6eb783836295b52f67c7c04e8b39ef7283ad0406cc15eff54110916d6e
631, seller-not-allowlisted, budget 1, 0.019567, 0x78c7d45c791233ee8efa986bff7800a82d54547e127858e10d55a273caf07174
632, seller-not-allowlisted, budget 1, 0.017132, 0x5d5a23454e94654d61d3ab2be1fb2b1529c966f5960b4e37f7cc607226cfa876
633, seller-not-allowlisted, budget 1, 0.024858, 0x327df2c45e8430f4a3a36a085f27d07deeef3abb7441a1bb493cee0477cb8fd2
634, seller-not-allowlisted, budget 1, 0.024938, 0xac953b2f8b72f9bd57ee7fb7a5c267ac3a2756916cf356f8fc8e67bfe3d80847
635, expired-budget, budget 5, 0.021392, 0x60008500fad9f03f8de97b4e3f095dd1d5b121fe85933abf5d368c742c937a15
636, expired-budget, budget 5, 0.023301, 0xcb60b24690acefd1df99e0f8152d1f79fc2bee35cb924aaaea840409f62c4b76
637, expired-budget, budget 5, 0.017395, 0x49d2b9bb38a099ad9e441a4e25355d58f2cf0ebdc017dba6e28dbee1d9bda803
638, expired-budget, budget 5, 0.020636, 0x90da0442936460fdb1515b8f978b553079abb51df5342e4061e13eddde7f4d02
639, expired-budget, budget 5, 0.021171, 0xcc5695b95b620caa0df6cccb8d6ef620d038445bf570d1b80f7b4c74d7413779
640, expired-budget, budget 5, 0.022943, 0x4afc69d150b1d4a9e2e97374c818a79a081f14f8a8bb4a953a6986cddfaa86e4
641, expired-budget, budget 5, 0.016086, 0x3f15907602729714e13587762d982729590116ec244a7fcac7e25f34c983d77f
642, expired-budget, budget 5, 0.015150, 0xa59439ad45a45b2ae3f1571688f895ad82f47790cd77326a86b11cd5268059d4
643, expired-budget, budget 5, 0.016403, 0x6a41481ad96eeb6d0ccb45d65b9fda8b6cbb3134ac77260c74fa37af35c95f3a
644, expired-budget, budget 5, 0.023424, 0xa1d8d41ab9295d59ff96d453caa1e2b142e22d859f287362155f05c6c8c2ed99
645, expired-budget, budget 5, 0.017747, 0xde14565d554896b1717a955fb7c6321b3b4b6f6b8560ac611558200db11e4005
646, expired-budget, budget 5, 0.015737, 0x5f4c38246acabb4b5064e782ed3da3649a43f940385bb62c801e568b0e6d696a
647, expired-quote, no budget, 0.018695, 0x155ad951009082807a29244f13d08fd84cf87320b171e7413694c279a2d42eeb
648, expired-quote, no budget, 0.023361, 0x882ab8fc7ab181d8d6365d1618c2eb2de507aa2a798264c1334abfed09c89174
649, expired-quote, no budget, 0.020397, 0xa7157e9c76e4d0e75189aa3d0b58f1d3159d3da48e1e2e6e5961cafe1cc6df5d
650, expired-quote, no budget, 0.022279, 0x872e0cd620ef31824bcba00a686efe0b52a0f919d80e8d2ae94d18e4215a8195
651, expired-quote, no budget, 0.019030, 0x092fea7d3d4926ef293dc7ccea50ccd1967ef11ce27a0014d543ec0563f12d5f
652, expired-quote, no budget, 0.024134, 0xf9f77d5ba7e15bd0b5780c05c95f5733e5c87b2e6d93871906ac49b043a0aec6
653, expired-quote, no budget, 0.021070, 0x14c31e265f5fb4f0f5a01bf2e857c83deabcbf218b1bcbcf6f11566ef6fa92c1
654, expired-quote, no budget, 0.017887, 0xe7da950a5656938f99532ef7ad8f85f2523c685de7cdbce1bb4f07e96329e45a
655, expired-quote, no budget, 0.016925, 0x842ecd6c58b9f411ce11082ab3c6aac81cb5e6f436cade6381b25129facc079e
656, expired-quote, no budget, 0.022468, 0xf5e1e6068dd4656261063bc735f9d58538ec0ab513baaee2521bfffce6a255f1
657, expired-quote, no budget, 0.019647, 0x8890f6883ca41cf9d339744eb893d8fa982f54fd839fc757dba945e8bcd1f3e6
658, expired-quote, no budget, 0.020020, 0xe5afd3a1d0beaeb9adf61c60ffcf168f1e8617e13eadca2964380fc77ceeed02
659, wrong-amount, budget 1, 0.027912, 0x0b7cd84615b052bfb4fd6fb172e64e4744827f8fcadb54b359a46b1fa67ed303
660, wrong-amount, budget 1, 0.025051, 0x72c6ba9c696f6e99bc0fe3c0d5cc479fc3e0cee5e2ee14e0b773ec695504e101
661, wrong-amount, budget 1, 0.024293, 0xec5ee184c803ea3e83e6cd999c3548f2194d0ae2ca50d87a1d120f54e46df401
662, wrong-amount, budget 1, 0.026917, 0x0626e5b5a2ad015577fef47060011011c8e1e3d1613779170b0de17f12ab444b
663, wrong-amount, budget 1, 0.025759, 0x91fb395e1ddb68560dcfb8e26c516f5bdc5ef4b48e0da170feb307457a44a4c3
664, wrong-amount, budget 1, 0.023544, 0xeb9202d9e52368e111e12e2db68ce294b364168271982c6fff5ce7d0db5cb2d6
665, wrong-amount, no budget, 0.022646, 0xbee0c682cd41dc7b3ec05a11f9a16787d46581c19d6388d816b2135541d4fd3d
666, wrong-amount, no budget, 0.021549, 0x19861eb373c6aca7da36c5310b68d10fa2141c5691067d68c6fec9ccc3559ec6
667, wrong-amount, no budget, 0.020228, 0x55c327c34f7e8acb4136137424618d6e48ec8cecddf48e1356f188d309a2dd43
668, wrong-amount, no budget, 0.022834, 0x099ddbfaee1a586dc140deda404ddb196cd4771a0c04ba0315fb4974eb49f719
669, wrong-amount, no budget, 0.024966, 0x1bcee2e0e119c4bdc1227a1eb5a47471e1c3d3cbdc2ce66e98ab08b49066df01
670, wrong-amount, no budget, 0.025124, 0xf1e1d0498fdb4b68ea64d13fe45df6c444731beeaf5f0dd76e95dfe82ad10ae7
671, forged-or-wrong-signer, budget 1, 0.015153, 0xf9443b4830663337c420a5856f93c0e59314b3db82da9b71a67e81b5841d617e
672, forged-or-wrong-signer, budget 1, 0.020859, 0x99f08b5c588df6478feed813156695a37d96a9c4b4bd1b23fb2733e765a46294
673, forged-or-wrong-signer, budget 1, 0.023445, 0x89c79dc8d654e0dfa2e47e9c87240cb755730fd564bad68dd54f8ea7ce83063c
674, forged-or-wrong-signer, budget 1, 0.017892, 0xe477d287912d71257c45011aff5e815325bb3b5b52ded807a952b0b363e733ac
675, forged-or-wrong-signer, budget 1, 0.023737, 0x01405cba49e3b5048a9566cfbe63a18dd20690f2a9b388b7e07d0b51df7fb807
676, forged-or-wrong-signer, budget 1, 0.022391, 0xfc2e9f6956d58268c9d99af5ba3e55f0aeeab3c3e47e45d4ee595fe9c9f33769
677, forged-or-wrong-signer, budget 1, 0.017595, 0xa893b1fa64b237b593f5368a22e5d20a274b8db5ce55d285e55ebbc84d45b1ad
678, forged-or-wrong-signer, no budget, 0.015733, 0x63d9da196c20348dbeba13ca5f45b30b500854182915f746f12a1f6f2c891a8d
679, forged-or-wrong-signer, no budget, 0.020878, 0x6be78c0f856d3de753fda90ca491bfb274d3a34dc970f9635c03f1e7664ab8da
680, forged-or-wrong-signer, no budget, 0.019971, 0x95799364e9da82285f2822a2eed6cb1f7d7f9e811ac547a04c29b8be413c40cb
681, forged-or-wrong-signer, no budget, 0.021377, 0xaaad0993f071f93c42e3d492c865d0bca9c915fe2a618232b81dec90a47d0db2
682, forged-or-wrong-signer, no budget, 0.017283, 0xa78d79a05e2b2774eaf11b59c0364755f89306f990dd95a86512de9d49713419
683, forged-or-wrong-signer, no budget, 0.023173, 0x09fb747d37ab8b436b45da64b62ea4859067310515ab3bd307da9ea8b27161bb
684, forged-or-wrong-signer, no budget, 0.023342, 0x47077be43e3b106239b8891898a6093043a0ccfed110a3a24c984b5f15758eea
685, revoked-budget, budget 6, 0.018093, 0xe6f1bcbcd5d89b1b09bd5557cd07dc4857e834d9d1244e46dec7a3523f308f87
686, revoked-budget, budget 6, 0.017683, 0xb98a747b76c17b1a6104d3ca11274cfa61c7f43d10cf1771eaad67169dcc1a62
687, revoked-budget, budget 6, 0.022528, 0x1668df3372e891b23dffc96110a803addb19e3af057ccaa84693f1b4cdc0bb87
688, revoked-budget, budget 6, 0.023112, 0x9a97dea62a5e230fbcf01e52932afbd6373c1400162255a87c2586499931aa18
689, revoked-budget, budget 6, 0.021388, 0x0de92ccfa76cd6ac074f2403f3afb37686058234f013ac0dbe8f2d77111742ae
690, revoked-budget, budget 6, 0.017992, 0x95d19cf1242dc7ee5cdb1a8396da77260714d0c446267ba5fe8e9cb6ece1b2e4
691, revoked-budget, budget 6, 0.023876, 0x71d73cef749df313bf4880885d4e333281602cf94890a360d8a11e34ce8e8128
692, revoked-budget, budget 6, 0.023070, 0x7b501b1802e44b8005158b5fd2a98c25aeb46c209904a2bb5fe6224ffb403f6b
693, revoked-budget, budget 6, 0.018923, 0x60679c0f1498dcd80f2091a489c201bc6f4b863a90f72cae7e74b979ef3f6d6c
694, revoked-budget, budget 6, 0.019289, 0xe0bdfe4cd26e57006bdef8a9ec54792d80d1709e3eb9fc5626007fa3c24d3e96
695, revoked-budget, budget 6, 0.016750, 0xc31baac9ca2b53845bb96dee3431a40d97471d75d14dbfdc73d8dcea5870cd8a
696, revoked-budget, budget 6, 0.018099, 0xae7dc0da932a35607575bdc57f49e51cd8a0af93f22c0f17d52410a0a6457e0b
697, double-settlement, no budget, 0.026495, 0x93e79438e7f742be892d46bfe6a50775ccd16eaaedc4bbc721fdf2843b928759
698, double-settlement, no budget, 0.021535, 0x6af591340a4008d121b2ae7c5036ef220011d06691bdcc703946253d2408750e
699, double-settlement, no budget, 0.022237, 0x33076a5f3aeffbb279d486d58b3f915250cca63c9b4688dbdd549996e966eabc
700, double-settlement, no budget, 0.023560, 0xd0df85c8304a0a78bce66043b1a009dd80993cc03d4be5a5946895bbc9aa7689
701, double-settlement, no budget, 0.027230, 0x70fdbf49d5db92a6e7464f197b32aed2de3a7685c225d3d93ff53b4fcbc0d17e
702, double-settlement, no budget, 0.027639, 0x3139ba54c41f42746395b973dcf0be5a9e94a223a51e8591b01999e3ec933b31
703, double-settlement, budget 1, 0.010662, 0x865572b74d8b8089782c1d141a8099cd96736638ab4f10a6fb040379285e6583
704, double-settlement, budget 1, 0.021972, 0x5d7ce4e604337ca13d6d2f52ea4dafe4717c27ddcfe4f95bc4459ba7b995f5bc
705, double-settlement, budget 1, 0.022629, 0x7e0c8e9ccd30b14c2f45847a498e01ef827254e60f119ed8218f2c2c6aead838
706, double-settlement, budget 1, 0.025651, 0xd29d4eddb836a7ea9fbb665381237442d554748a17abc6e4dc7ad4eaed897ad6
707, double-settlement, budget 1, 0.015775, 0x1144c2b05bd88142d6e69e5cbdfcc3e2325f5bf7d6c16a5fb89c20bd33845a0d
708, double-settlement, budget 1, 0.025752, 0x912ecb7932a7cc57f042d86a493257416a1f34b7dbe0ee528689e96271b3d769

## Setup and recycling ledger

Seq, kind, detail, amount in units where the entry carries one, transaction.
1, setup, gas-funding to 0x14B1aa000Fa304A8CCB1eBCEa30e7284d936E7aE, 50000000000000000, 0xcaced70f05a49e986526cbc09a58ce4244454a50ad9e246fe50e121a3add7c5c
2, setup, gas-funding to 0xfa4686f316171bc65FD5d86F22343A594F0d2b63, 50000000000000000, 0x91319d5132bcd848a70ae52bb96c29cefdd9415f214456e5508fc45b9de77642
3, setup, gas-funding to 0xCcEb2AAEf7cDaBcD7973946C978bf9D56aA54C54, 100000000000000000, 0x5a274fc851ca0e34e01f9ae6e9535e9308696c9cccba56a6cc85aeacb4894380
4, setup, float-funding to 0xCa28bC6b2870aB39B13e750aA76BE991B13Fc0e5, 500000, 0x43b70172a08df31aece69e9d8e827831facaa3d108dd83c36c67d71d5a7e35d8
5, setup, float-funding to 0x6941f9815Ed8bF6221F7De7D266b720E4D69Bb37, 500000, 0x17f618771b686b9ec0994d1c3fdcf2e0310c165c6f942b1c30443aea55fa4b2c
6, setup, float-funding to 0x6Fde300972Cb9BCd42De1a712729BD2388c7d6a8, 500000, 0xff62c883f2a7f11fc5fe9c37b1a0cb1df165bd8145c349a590646e0d72c50bb9
7, setup, float-funding to 0x6941f9815Ed8bF6221F7De7D266b720E4D69Bb37, 250000, 0x7d39354513b89e0adc713a29cd5f41a03488631fe1c21593683f1b57b4cce336
8, setup, budget-created B1, n/a, 0x66dc2905634be2852da809d2fbb6590724fd2b477c49efb4735a70400e2d73b6
9, setup, budget-created B2, n/a, 0xfb7f3ab038a4e1d2bd407de462aed22f6701d47d82706ab61221925ca4f31c0a
10, setup, budget-created B3, n/a, 0xa7f437cc81fc1e1c05224c8e01d94546b5ec0b484dd1707248a5857f1d2bcae2
11, setup, budget-created B4, n/a, 0x9d6f50d846f2b4a3c1194c17321f84cd016a06185f2f97b295875b94dd11c2d0
12, setup, budget-created B5, n/a, 0xa2d4454ef6691d5ba51491d9cb9c94a3d37a4e412d3b443e98ed023fb7af9767
13, setup, budget-created B6, n/a, 0xe683c61158872db6018373d17df9691553474edf066b4c56ba27a3b94f43946f
41, setup, budget-revoked, n/a, 0x16aa6c6d549d783e1ff8c9aa23218b8894ac2af0c4cf88dd2817662e39018b2d
565, setup, approval, 100000000, 0x7cdf362605c2de95122f953b3307ec13f9b291393f99b5f94bd3e49dc3b354fd
57, recycle, recycle to agent1, 650000, 0x0e43a092872b504f431eb6e04f7555ad4f47ab89fd6a6dd0aba4bb1959e52f37
88, recycle, recycle to agent1, 650000, 0x299983907c9f9811fb881488604e381216d660580cd852cbcf1d27069b415f7b
119, recycle, recycle to agent1, 650000, 0x7dc9509be283d7bb6b5217e54aaccb3910f26ca0554d38e16716ea73dca37249
165, recycle, recycle to agent1, 650000, 0xd0f1feeb57a0f668adf1df1487f30042e24e7b968493b4f43ce940fcbadd5bfe
196, recycle, recycle to agent1, 650000, 0x7b2b55433cef0b901540611cea20cacbc543ed87efb80b79d24a6fe5e42d8936
227, recycle, recycle to agent1, 650000, 0x342b03b89c7e95438930055b9edd7c2bfcb982557906d5d45e3067577977d83b
277, recycle, recycle to agent2, 650000, 0xf653be2d4e3593873db90a04d1392b6c6d0e41abd61c2bc9e5d0523ae0b32637
308, recycle, recycle to agent2, 650000, 0x0abe53ae8d53d482571e8df1bb22f03804cd72a88dd6806fab185c67e6119dad
344, recycle, recycle to agent2, 650000, 0x8d94c2fac9e925fcbd3ffcbd933d9db9e0abe08c3dbf71c5084e1f0770408a55
345, recycle, recycle to agent2, 650000, 0x0a0e6dfc1e201e5bccba25d743820d67f336aaabe91986fdfd4016a4e4d8feb7
396, recycle, recycle to agent2, 650000, 0x08bbf6c0dc5a694ade71f00ff1d04e4f5795876807f42babd6ebdedf60c01f08
437, recycle, recycle to payer1, 650000, 0x2951c543d31448f29d2b1d8da5c8eeed51448bba998c21f1259fecd9bac18b4b
483, recycle, recycle to payer1, 650000, 0x412ce125924c2d6b2c8507df5a5e17c6f56dbf32e983d55ccebddc1f0984f9fb
508, recycle, recycle to payer2, 650000, 0xe5c9b5e4b169b78e8ff825e9c4afcf197f5ed9c646baacc9b81aff021603c4c4
549, recycle, recycle to payer2, 650000, 0x7c78c1a102d819a1216291825af4d9975a7789d5de65bd29a4afb5867353613d
580, recycle, recycle to payer1, 650000, 0x9ccde9990551cfb1ed60a2b74fedf31f9b166cc7d574615e0461885b2869112d
