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


# Campaign 2, 8 December 2026

A second live campaign, run on 8 December 2026 through the same fresh deployment recorded above, to take the combined verified settlement count past two thousand. The method is the Campaign 1 method unchanged: every figure comes from the Campaign 2 ledger written as each transaction landed, and every figure was then re read from chain state by an independent verification pass. The Campaign 2 ledger is at tools/campaign2/ledger.jsonl, its summary at tools/campaign2/summary.json, the verification output at tools/campaign2/verification.json, and the drivers at tools/campaign2/campaign2.mjs and tools/campaign2/campaign2-verify.mjs, adapted from the Campaign 1 drivers.

## Campaign 2 design

Six new budgets were created on the same AgentBudget by the deployer as owner, across the same two agents and two merchants, with total caps sized up for the longer run. One budget was given a five minute life so its expiry could be exercised in the same run, and one was revoked partway through the campaign after it had already settled payments.

Budget 8: agent one, total cap 20.00 tUSD8, per payment cap 0.10, first merchant allowlisted. Spent 11.266900, remaining 8.733100.
Budget 9: agent two, total cap 16.00 tUSD8, per payment cap 0.05, both merchants allowlisted. Spent 6.264678, remaining 9.735322.
Budget 10: agent one, total cap 0.30 tUSD8, per payment cap 0.25, first merchant allowlisted. Drained exactly, as its Campaign 1 counterpart was. Spent 0.300000, remaining 0.000000.
Budget 11: agent two, total cap 6.00 tUSD8, per payment cap 0.10, second merchant only. Spent 2.161762, remaining 3.838238.
Budget 12: agent one, total cap 1.00 tUSD8, per payment cap 0.10, first merchant allowlisted, five minute life so its expiry could be exercised in the same run. Spent 0.240012, remaining 0.759988.
Budget 13: agent two, total cap 1.00 tUSD8, per payment cap 0.10, first merchant allowlisted. Revoked partway through the campaign after it had already settled payments. Spent 0.198046, remaining 0.801954.

Settlements ran on all three payment paths: agent payments through AgentBudget, gasless payments by signed authorisation through SettleCheckout, and standard payments where the payer approves and pays directly. The tUSD8 float was recycled between the campaign wallets as the campaign ran, so the starting float of 5.00 tUSD8 supported the whole volume. Two details of the recycling loop differ from Campaign 1, both forced by the longer run and both recorded here rather than hidden: recycles are checked more often against a higher low water mark, and when the merchant named as a batch funder is momentarily empty the other merchant, or the deployer, funds the recycle instead, because the float migrates between the two merchants as batches alternate between the two SettleCheckout contracts. Every recycling transfer is in the ledger at the end of this section and names its true sender.

## Campaign 2 results

Settlements verified on chain: 1582 of 1582. Gross settled volume 30.524730 tUSD8. By path: 1066 through agent budgets, 396 gasless, 120 standard. By contract: 1247 through the first merchant contract, 335 through the second. By paying account: agent one 586, agent two 480, payer one 321, payer two 195.

Refused attempts verified on chain: 112 of 112. Every one reverted, and every one left its invoice unsettled and its budget untouched. By class: over the per payment cap 14, forged or wrong signer 14, over the total cap 12, seller not on the allowlist 12, expired budget 12, expired quote 12, wrong amount 12, revoked budget 12, double settlement 12. The double settlement attempts were replays of genuine settled payments, sent again with their original signatures and authorisations; each was refused and the original settlement record stood unchanged.

Budget accounting: for all six Campaign 2 budgets, the spent total read from the contract after the campaign equals the sum of that budget settlements in the ledger, to the unit.

Combined totals across both campaigns, each verified the same way: settlements 2147 (565 in Campaign 1 and 1582 in Campaign 2), refused attempts 224 (112 in each campaign), gross settled volume 41.448143 tUSD8.

## Float reconciliation for Campaign 2

Float reconciliation, in tUSD8 units, read from chain state before Campaign 2 and after it. The total across the eight campaign wallets and the three contracts was 5000000 at the start and 4960000 at the end, and both SettleCheckout contracts and the AgentBudget contract hold zero at the end, as designed. The difference of 40000 units, 0.04 tUSD8, is not a campaign flow and is not counted anywhere in the figures above: every transfer in the Campaign 2 ledger moves tUSD8 inside the campaign wallet set, and every settlement, refusal and budget reconciles to the unit. During the same hours the same wallets were also used by a separate demo invoice exercise elsewhere in the project, outside this campaign and outside its ledger, and the 0.04 tUSD8 left the set through that activity. It is recorded here so the reconciliation is exact about what it does and does not cover: the campaign neither created nor lost a single unit.

End balances by wallet, in tUSD8 units: deployer 80000, merchant1 14905, payer1 617985, agent1 899715, relayer 0, merchant2 1736721, agent2 1154057, payer2 456617.

## Operational notes for Campaign 2

Two settlement attempts reverted mid run because a paying agent float ran dry between recycle checks, at transactions 0xf783babcf20be9f3b87d50755bf8ec934a62a1a542302c096b447df6d8a64ea0 and 0x6d7e54035a19f47291bec5ca23a7c23d3516cf7a24c086af6cade9924881e1d5. Both are recorded in the setup and recycling ledger below as failed settlements; both invoices were retried once the float was recycled and settled, and both are inside the verified count above. The recycle cadence and funder fallback described in the design section are the response to those two reverts.

One settlement, ledger sequence 1004, transaction 0x15d46afc41af2a0730b654d55c06fc76a0c57a381a72c043e6dbfba14133e248, was reconstructed from chain state after a workspace rollback dropped its original ledger line. Its InvoicePaid log, its receipt and its settlementOf record agree with each other, it is marked recovered in tools/campaign2/ledger.jsonl, and the verification pass treats it exactly like every other settlement.

## How to check Campaign 2

Every transaction hash below is on the public testnet explorer at https://explorer-test.qday.info. Any settlement can be re read with settlementOf and isSettled on the contract it names. The ledger the campaign wrote as it ran is at tools/campaign2/ledger.jsonl, the summary at tools/campaign2/summary.json, and the independent verification output at tools/campaign2/verification.json.

## Campaign 2 settlement ledger

Seq, path, budget, payer, amount in tUSD8, transaction.
12, gasless, no budget, payer1, 0.020000, 0xb71101dd8c1820b43ace8a683c4443debaaee9f5b7599edb36cbd121a7f87fa4
13, budget, budget 8, agent1, 0.020000, 0x725d74ebf5e40bd80a99c449a051414609c19ca677a38bef660b60e37c12e744
14, budget, budget 12, agent1, 0.016079, 0x755cdc11eb081bd20af3d1a9f964f09f4cf8dee1365f74a4cf49ae6d42eb4122
15, budget, budget 12, agent1, 0.021079, 0x4934ffef46cf2942111917827839a2e0c377c89f179c360ad2b6baac651d128b
16, budget, budget 12, agent1, 0.022610, 0x4150538cbef68a4a4aac604b43e3a791a1fa0a4290b89ef1abfd14164352eec0
17, budget, budget 12, agent1, 0.024898, 0xb9c522ddb6a7cb495bcaf6cea4446d089ff58d9a4adfa82b7630fe29fe799a21
18, budget, budget 12, agent1, 0.018606, 0xd1634ddde2b45aa6050cbe9c4affaf16c15c5793a60aa75253a5ee5bedc243e9
19, budget, budget 12, agent1, 0.017077, 0xa366e9bfdec75456b507ea9a9093998b2750e9be058e56c04e996d2593bf0ed7
20, budget, budget 12, agent1, 0.022561, 0xf1301b6882934cde37bcf9f971b305cb534c76b517e41e7bdf0f8c063d6ede3c
21, budget, budget 12, agent1, 0.019215, 0x00a1439000854108972120d50d1347ac7235c0b68a2633e17224b6293ae660e4
22, budget, budget 12, agent1, 0.019290, 0xb191a15b063b152ac7e25e043f8fe5f5828b87ed42a4d90952a019a9a6cc8ec5
23, budget, budget 12, agent1, 0.021862, 0x929a80c16b73ae264ebfefbcc21cf5020e50489a895e3394325867f619a94225
24, budget, budget 12, agent1, 0.018143, 0xd18638f9665182dc1ad4fb95a40a0f9ba9ceb1b13c0a0eea496ac37a26b1128b
25, budget, budget 12, agent1, 0.018592, 0x342d27927dcb0e61efd9c568b13b93e1d8a0f1d5ac04c2a1ce9f1e76df53765d
26, budget, budget 13, agent2, 0.017342, 0x107a878955fdffd9374cafe9f98d00fbc2bc2a74b44378046f0aa5b3f93b4166
27, budget, budget 13, agent2, 0.024887, 0xca5dfd329ed0dd65fa40441b8bea19bb2251a9a18d06dbc4f4070520015615b8
28, budget, budget 13, agent2, 0.018205, 0xf611ce2808e1f60ae0a08bbe239131de6bd5f96d1acf1d8a329b37bc09236868
29, budget, budget 13, agent2, 0.022434, 0xb8927d1476f9df92781fccc1365a0b1407357c77daeff3d79989e7b8fb7b60ba
30, budget, budget 13, agent2, 0.020372, 0x957b31f4772685661d7a9f7cb78eb081ae7af35f35fec61dfdd815fd700a55f4
31, budget, budget 13, agent2, 0.015318, 0x37acbc1a88cd79fe3e18fd1fed6f9ef8190a8ee3b9fad2ef3f617cd0cf894eb7
32, budget, budget 13, agent2, 0.016422, 0xb7459508b06450de51b45d995b483ce4b9e5e56029268b26d2dad3f1bc716cf3
33, budget, budget 13, agent2, 0.018822, 0x193ed67b1886720e75e454f4f61baa591626bd3623602b018b37c6dee62163a6
34, budget, budget 13, agent2, 0.021677, 0x1567d59a1b09b2de88db9d9db64a4bf23d669e42b8d37a297dcb2d0cb7e5c9f7
35, budget, budget 13, agent2, 0.022567, 0x4889dc3f7012fd0f3f24baf6a2f37573bae0e1ad16d6aef38001b0e2765cdfcf
36, budget, budget 10, agent1, 0.100000, 0xc455dbcdaf60134ea7bd8c820a39dd393f895c69ca721b847c4b0eed101f617e
37, budget, budget 10, agent1, 0.100000, 0x1eb72db53fa7c292b7363a1758a419b1eb1716bd9e819624135901bbce84d631
38, budget, budget 10, agent1, 0.100000, 0xd555eb394c544696dca6b4a6cea8c0c3901e0ab05f67f9e30d125e704a66c010
40, budget, budget 8, agent1, 0.010662, 0x8cd32f0a152bd682d652ac05a289b2bfbcf761b0ca011d884613c0b1460f392d
41, budget, budget 8, agent1, 0.021972, 0x968dd870f926da9f473c883ccc4287b51d48314e6535e03145190833326f499d
42, budget, budget 8, agent1, 0.022629, 0x7a57f93f0dd275f2bad98255137d37285579299ff2846b1e10e0848182ca0a2c
43, budget, budget 8, agent1, 0.025651, 0x84a178ce9f984967b974ff3747f5447ef09fc7dbfb03593976e8f502ef924158
46, budget, budget 8, agent1, 0.017213, 0x3d361daedc3f075172e40a5c972da9a28fc20757286311e47b571348ff46ea73
47, budget, budget 8, agent1, 0.014155, 0xb16acaa7387f5f24f6e7c1da84532523bf71cca0a3ee806bbb3774620d47167b
48, budget, budget 8, agent1, 0.025122, 0x2fb95da5ad5698db51cd2c7994759c4f6aaf81a8a24bf09cac6d1cb0c4f785bd
49, budget, budget 8, agent1, 0.018430, 0xfb69bd8d68aee97a75711e6e2aec31b8f1fbec03765f0a6d8ea262fcd52805e9
50, budget, budget 8, agent1, 0.018581, 0x8e0d6faf5c2b425d000944cf24daa4aabe137b35495f79645e90c8cdb606e04e
51, budget, budget 8, agent1, 0.023725, 0xde5fd5c4a85b73a2d193716dd2ef7a4c4eb5b411c4d068647cc41331be69a899
52, budget, budget 8, agent1, 0.016286, 0x6b9f487d83ce3235670105d210e67b53587874ff5717a168de14380f8d7024d0
53, budget, budget 8, agent1, 0.017184, 0x03613c2c2325fe72f21e0943ec09d5d33ad83051a92b6ecacb28c1c7eae66d6b
54, budget, budget 8, agent1, 0.014684, 0xb75fb8670e8e8cc29f0d1182c0fcfc0553b50cc512e8bdfd0f10f32da0ebfe81
55, budget, budget 8, agent1, 0.029774, 0x5b4c4ac3594fe1a1d5fb79cb4215ef9abd1b1bb81a3d89912e3bafec2777abe2
56, budget, budget 8, agent1, 0.016410, 0x6fca2a15d5b024fbd666fe24b1cffb4be5ee84095bba65e9bce2680727dcf563
57, budget, budget 8, agent1, 0.024869, 0xe774d40149c20f718fa476388920d8913367a3df143f6c85329f8474b3b2bd40
58, budget, budget 8, agent1, 0.020745, 0x0a724fb8ae2cadbfcc976d85b222b0c43fda1e9974e6c6ce1604e5b6182955a8
59, budget, budget 8, agent1, 0.010636, 0xcb29a9437ce0a647fc4c40aa39c4d7001345353aa41f9b86087f09fb553efedd
60, budget, budget 8, agent1, 0.012844, 0x0545d27a19943e6198d92d7d59f795ea023d83d5a6611c592fcd40a0738a21c6
61, budget, budget 8, agent1, 0.017645, 0xae4d224679eaf30398cae8a9c3410d10d68dba3b5ed437cb17a48f232f46dd20
62, budget, budget 8, agent1, 0.023354, 0xf9d9a9613ee8a4923d9d2ac2f0316c623d5084b37a307417aa7f595a18c5df39
63, budget, budget 8, agent1, 0.025134, 0x333638b262789005e700796122591380ee4c603b0bfe73381acb3337ce98af79
64, budget, budget 8, agent1, 0.010662, 0xf7990d8ea0824686aec8a0a5f7e5db7b24ff11091d103698b256aef8476613e8
65, budget, budget 8, agent1, 0.021972, 0x358b65de21eefe0ed1f94db6bde22f97e95725cbab726881eac46560982fd56c
66, budget, budget 8, agent1, 0.022629, 0xe75f9f54f2ecc76610278160c91b030fbe5fbce3e3344ac7ec09d60151397850
67, budget, budget 8, agent1, 0.025651, 0x55b1d7dc79d3360df7074e98c63400c5c9eb72e1b95bfaae4b36e8832873392d
68, budget, budget 8, agent1, 0.015775, 0x9cdcf3981269b15ec48f5929cf20b6ad3a1d16dcd28329aded15333a2a7c5eb6
69, budget, budget 8, agent1, 0.025752, 0x1b3ac51f420423cc4639680c17afd49a9d407957ccb311d39d1a9a749ba0b950
70, budget, budget 8, agent1, 0.022061, 0x5e83c299f3da5358791230852a1925f25f6e43062ccd6de1d39f27092f8c5b72
71, budget, budget 8, agent1, 0.027512, 0xd4d109febabe3d353169ac18825657d958690f867a9f00b506390299854eb0c4
73, budget, budget 8, agent1, 0.019478, 0xfa864ff6e7d149b1bcd711bb35550cec05d369ebf64f438cfad499a18fc94f9e
74, budget, budget 8, agent1, 0.015176, 0x95020c28b7399ba68e4c256b33dc04c4257d6491666c6526e6d33daa9ea0b2a8
75, budget, budget 8, agent1, 0.011555, 0x4343f936fd9e67df3e87426ecc2b9abb88ecd51f279a743807c830a20fed1acb
76, budget, budget 8, agent1, 0.021537, 0x633e9be88d3cb0ca9b7deec78758bb3d59d037853b956805982f68de9463933a
77, budget, budget 8, agent1, 0.015966, 0xdec66ea8a2bfa2436c45e14f67056b33e466447f23ea400a259674c95059593b
78, budget, budget 8, agent1, 0.020209, 0x40ababd3c4cb3819ef72a14ddaf1bcb88f9642f761b3f7e9036386a4281b46ac
79, budget, budget 8, agent1, 0.014585, 0x301d033778c641d2e6228d8a935d979ff86575e0e5f7a86b6a3c10e920d91f11
80, budget, budget 8, agent1, 0.023490, 0x6d8c41005ee269e81cbb996d57d9e613eed51d682349c45b346b46da6c6b3a64
81, budget, budget 8, agent1, 0.016563, 0x23dbf765060da89e7d6c7fe7ea96ece7ad837cc9f37943da228dcb7436147f68
82, budget, budget 8, agent1, 0.025040, 0x893b776815a92c70a63cb0e1f9f9b77481d032bb16ced1e222fbc4a42c73bf26
83, budget, budget 8, agent1, 0.013512, 0x41cec822bb3397a24e82a39645aa9489ddfe7a79fa6621341a52b40bf8c315e8
84, budget, budget 8, agent1, 0.028908, 0xc4841b0b564082856240125a1d5933e06cec5dd5f22ec53815ecdc9a24fbdf4b
85, budget, budget 8, agent1, 0.013641, 0xc9028b68cb0ab5ed8e59c8bcc16dd8a8ee07613bc3aebca6cd42a2affc870d05
86, budget, budget 8, agent1, 0.022059, 0xff4e48b808eb968067530e64dfc77c33810a33686d74b22533eb3854cbb9eb55
87, budget, budget 8, agent1, 0.019618, 0x89a495f02883e7a99be936d4d46350e302de3f80c2d327206cfb7b81ad570de3
88, budget, budget 8, agent1, 0.028491, 0x5960970ced7dece1730d263356f2c18401a141b1ad05b53c2905321c503eba8b
89, budget, budget 8, agent1, 0.011583, 0x1dd6b3df5d785867e1ec571f892787b31020f695987a1922263e61ba418b42df
90, budget, budget 8, agent1, 0.016325, 0x21e41fb397a492aaa9c6837679364c9e702277e5c8ea0e2464cb5a1034643115
91, budget, budget 8, agent1, 0.019559, 0x5446edae041a8e51135b680c47153f49121c3738241fe6dafc68366ae1bb9aa3
92, budget, budget 8, agent1, 0.011498, 0x9f1a57a42997f71c77aa8c7fb31e8369691bca197f64256af361c8961dc24f39
93, budget, budget 8, agent1, 0.012683, 0x4deba1bd9bacbeefea1f6e5c6f8dc9edf8d495531c54b80bbb9d1111ad122c15
94, budget, budget 8, agent1, 0.017977, 0x9830f99fc7d3dca161e6b4b0e846ecdec99f6aac85811aff21084747a30ccdc6
95, budget, budget 8, agent1, 0.016335, 0x34cd34eb3c169dc81b8de5e738ea7f7d133e8f1a4491962a12640f4496b1504c
96, budget, budget 8, agent1, 0.018033, 0x332c50df2b3abba673bbe7c7fccd6f5ad2a6c642a6c139aa734fa8ca69081613
97, budget, budget 8, agent1, 0.014360, 0x539b4cb7a7264d4cf7a2c290be343171bfedbcf4223d1c1faef5e6e1c01da225
98, budget, budget 8, agent1, 0.015100, 0xc6dd2f28cb34db7ef27fb4ae1511325fdbb49668453002a42f9e2538f90b1dc5
99, budget, budget 8, agent1, 0.012241, 0x035ec1e3723b755b1d2e0247215745cac4ab942bcc395cc5a4801d03239cc699
100, budget, budget 8, agent1, 0.019162, 0xece9e058452a4adc7a967fccb49b57439d738c7e397dd2c687ab708c8c88ff85
101, budget, budget 8, agent1, 0.020361, 0xc94a01214163a512ecd7ca928313627d79c83a03555c5d3e0580a164d6e98f2b
102, budget, budget 8, agent1, 0.020882, 0x583367954458cf995882a241b71b5acb815e887a16c045f94facaf1138c30bdf
104, budget, budget 8, agent1, 0.026407, 0x634866a79c588dbac7b307a6f0f13ad5296b11abb992f5a4bc28ca48fedd68db
105, budget, budget 8, agent1, 0.014243, 0xdfdfd345555e099ddeb8d9b351d17d44672f886a02cabc458d20b98c46549b66
106, budget, budget 8, agent1, 0.028980, 0xea7b287710903770029c173b2bc22807b189b4251156326aac0550c70b88de44
107, budget, budget 8, agent1, 0.021548, 0x3ddaf60da14e33a93fa3dcd2d3365dba293dc8661a5eabf255cdd9b8ad7307f8
108, budget, budget 8, agent1, 0.023689, 0x33fb6ece3caf7bea79d0771a3bad2b4c1c88de6769b374d1e3e0414a0f2db039
109, budget, budget 8, agent1, 0.015347, 0xc8a0687a13876a441679fb3e272653628ead61b3ff8968c5c41c29160c54457f
110, budget, budget 8, agent1, 0.016771, 0x3eef2ab42104094753906847d2279e7b8c7e759a3e337c473d81f8e33a850b1d
111, budget, budget 8, agent1, 0.024541, 0x0ec1005762e3b0842e6c21074ceabf1ade7b7f625f9d511f7500a157ec36be71
112, budget, budget 8, agent1, 0.016273, 0x32beb185f3e9cc559666982f41bc41ea7253f61dbafeccc2f4045c513bb42c82
113, budget, budget 8, agent1, 0.024669, 0x9b7dedfd52c899291dcb4455cf2f86014043514e46b78a030b2b93a11fcf2233
114, budget, budget 8, agent1, 0.025248, 0xe4efe0b0535c310d8650e01117680203fd0fd205f304a7c60f75f48fd55c9b63
115, budget, budget 8, agent1, 0.010379, 0xc97ec5fed2aa7c62ce98d50ba21d0826aeda424deb9b86a67383e39959f47c2d
116, budget, budget 8, agent1, 0.024883, 0x443a674c648b9cb618001efbe39156ae22c7eb222c57e1f873cb3c631bc126f8
117, budget, budget 8, agent1, 0.023540, 0xbd148f379cc582bc3e07f194e618c01d04a0d88e97bd829573db5871119a7315
118, budget, budget 8, agent1, 0.019667, 0x0f22304ab4fcbe761c23ab32e3f7969d0f365a094741091aef0aca050293a9c4
119, budget, budget 8, agent1, 0.017066, 0x2ce54378fe3651c8950b8eee1c562aff69d417bc9fedd4f7ec07ce29eadbec7a
120, budget, budget 8, agent1, 0.029071, 0xe21ede8ae2bfc2f06e73fa85ca5bd311bbeb84c9e2f33e44b9b8a68c88a1b353
121, budget, budget 8, agent1, 0.029613, 0xbeeaae43672d3c460389964ad315848e4f097618794423d05a8af078a39b2b71
122, budget, budget 8, agent1, 0.013824, 0xfa9c5b355f38940c9dfcd324ee174c61c7a3b0fc6368795f1a7491b250316662
123, budget, budget 8, agent1, 0.014034, 0x2e226bcc1b3d899eb50b0b85514a3263834e1720dbb2c994188a6a25a5f334c6
124, budget, budget 8, agent1, 0.024102, 0x2577221eef9895768bb84b7212a43bc76c99de2c7351adee00bfaa12d84e1a19
125, budget, budget 8, agent1, 0.023968, 0x9f8f493a3d7156d7aab3c195ff3bc69b5b6074719f99200e968f0d0fb469ba20
126, budget, budget 8, agent1, 0.012258, 0xae53cef3c7e1653c7242a60f8e354e7c0823a7e7d5889bcf79e60f76b2217b5c
127, budget, budget 8, agent1, 0.028226, 0x9b6d19a383eb5b3d2a5e8917b6f062279f525e9d40559ab5f0df3fa1be16e3a1
128, budget, budget 8, agent1, 0.024467, 0x37aa7d7941b8d95a852ea187eb4d46585ce4760be970211ebc8d7efd8b061194
129, budget, budget 8, agent1, 0.029457, 0xb31df6bf866831e8d7935bb9201d4f93a0a07532c54f74b72060b642794d1e7e
130, budget, budget 8, agent1, 0.016344, 0xe3e668a916160a3e647eab2bc90fa73bb2f6edf51567248ef7c03f9fdd365718
131, budget, budget 8, agent1, 0.012263, 0xa847b6a73761d559515b2bcf2e205413c479f371f53495313b05d8b330472543
132, budget, budget 8, agent1, 0.015995, 0xc554ead3e1bed84589862cde50411a22d172eab52fd1f936c1d1ac7771c92718
133, budget, budget 8, agent1, 0.023184, 0xcd3d88ae0d17451b1e0a6031b03d4d71c93a83e34793ebaadc2b0bac3920b019
135, budget, budget 8, agent1, 0.026495, 0xac837da62fdc7f50dcd780336e018ee20b837e4ab9dec93a240f58c4fc6319b4
136, budget, budget 8, agent1, 0.021535, 0x14af5cb3342b82298af0cface89309cb39d2a0db544fa24c1b53f28fcc43ce85
137, budget, budget 8, agent1, 0.022237, 0x78d5abf1824a02f6c14ab2e01fdca50ff98c09c293885c2b17138989384a53b0
138, budget, budget 8, agent1, 0.023560, 0x1bc1f8523dfe3e311e90d03c3b4468aab63b9ff04d8c055e378f624f4c7cca4c
139, budget, budget 8, agent1, 0.027230, 0xa92e38e9972f85c38be317d6741f2b5884799672b352e9d31e00456a657ce414
140, budget, budget 8, agent1, 0.027639, 0x88b942ba3cb0d7d78bc57419c1d76e635068dec21626e6651db73207127864a9
141, budget, budget 8, agent1, 0.014774, 0x49e9b34819ae2aebee7743283d7b7c91c8744dc76c2822386e6be98d0b4e6dc1
142, budget, budget 8, agent1, 0.013556, 0x4bf87e5102fed381a9b200f9b870f1d3682efd6afd7a242e4f96eaaabe2e95a9
143, budget, budget 8, agent1, 0.029198, 0x2a396e1abd3cb04afdb72a4e849b7fae3279a86f3dd44dfeb9d0bb9381dab65a
144, budget, budget 8, agent1, 0.012851, 0x68210871b62e6a6eb5732f30e6468274a921eefc8e2faf58a8c857d733a0310e
145, budget, budget 8, agent1, 0.025132, 0xdccbabfc12b84537b5317153683b38da41473af49fa354e7a491ba783c8b46c4
146, budget, budget 8, agent1, 0.020192, 0x69f130a710cefe64dfa6872da1c67941e086de991552e6e02d99190b18966980
147, budget, budget 8, agent1, 0.017424, 0xf2ff380235e82b328f2d2041156fac67126d2f3eda8591c0f68e3dbf0e86d1da
148, budget, budget 8, agent1, 0.016507, 0xa507d78bcb7d2230243889bcfb15be429d0f93e37a645523666e72a5f3fabcf9
149, budget, budget 8, agent1, 0.016206, 0xac26cecf80ae484949498270d6c9ba11dd304b933a0cdf0d7f8801f5a43ea202
150, budget, budget 8, agent1, 0.014540, 0xed2a7929b766a0cebc3c0215660b5906922bd90417a265af4fea4c25c00dcafa
151, budget, budget 8, agent1, 0.020887, 0xcf17c073e61791555750ca3ff5aba25235b5b38be2ddc728ca9e0df98d680b60
152, budget, budget 8, agent1, 0.028567, 0x9ee43d7351a0ce4a55390f98d0df544865da075c6cbd6d2d290b6479061693c2
153, budget, budget 8, agent1, 0.023668, 0x38afddd2e8219e1092442fa6466785b669ab7ea45c20f6f405306a1977b723e0
154, budget, budget 8, agent1, 0.020134, 0x2bfad8d3a8fe35113b1dee5ea0f96d354dea4a758f95f3de02ed9787de79258c
155, budget, budget 8, agent1, 0.019672, 0x7fe5387c13f00ce895baa8730794b21fd3d7b4dbc28ee0847c30204b591dc3e6
156, budget, budget 8, agent1, 0.012289, 0x7a084ccf0bbf7200b5fd580a87eca1977439524188424f09f560e2b0edfe17ec
157, budget, budget 8, agent1, 0.011796, 0xe86fe9e4f2c8f0c66c025492b884b15fe3d6c91b2a71a1af6e324f8174d10fa2
158, budget, budget 8, agent1, 0.027839, 0x3732a3480a97d100d36779f79cf64bedcac9705f0c9cefce8f2ef6b88ce43522
159, budget, budget 8, agent1, 0.023559, 0xe996d4373cb39aa1bb662aa73b4b85e502dd72d17d5e769dc9bb87dbba6e1b30
160, budget, budget 8, agent1, 0.014468, 0x3f77a4d496fc528df08c47af53f2c3f58e2a762f25248a782218a3bc3ecffbdd
161, budget, budget 8, agent1, 0.012024, 0x6017c2ed31920414c08396c6c5cf44c867b840fcf9c490abed1a5d92411230d5
162, budget, budget 8, agent1, 0.019099, 0x9cc03b00c5a9eac59d193d68197fa08173bdd7a5e6bd85974d601b8bf307277c
163, budget, budget 8, agent1, 0.014264, 0x4aaf3e84f5645d95541ac5a786f1d5f3114f2ace81cd58a8ecd9acdd3884b511
164, budget, budget 8, agent1, 0.020993, 0xe0b4b6f80d4dbf20b85151d65751850dc1030f8c023068d2dd8f66879ed6a847
165, budget, budget 8, agent1, 0.026192, 0x2343389e1bb71064c15c0438e2216ce2a9f4c7e1db221f4e9659eb4dc5f4109c
166, budget, budget 8, agent1, 0.016200, 0xd91e7a534d87e67df9a17939df8486e907c371d28944af6d1545653a3146c02e
167, budget, budget 8, agent1, 0.019805, 0xa09c0d559695f4ae9ceb7f5e826352e523ae48ccedf3c0536c1ad67c864f4239
168, budget, budget 8, agent1, 0.010633, 0xe10b8f4f51e830ecdecd250addf34b570278db8d9a84c89cccd39d601529228e
169, budget, budget 8, agent1, 0.022930, 0x05934a48e6bdbff5e41929cd232c1dcee9d8318dfd347ebd8170d20e479267fb
170, budget, budget 8, agent1, 0.026526, 0x902d8d124f864cc4521bce705e53edbe0982df78a3999d028db31f5c94ee1e84
171, budget, budget 8, agent1, 0.017359, 0x5bde4e517da41afe1ad161c08e0db53c4256401c3055033f52e4211f1a365aae
172, budget, budget 8, agent1, 0.029736, 0x6e306b7eb4e97cbb71a66f9d54234bf6a9214110c7818191be541f1f56a88fbe
173, budget, budget 8, agent1, 0.011655, 0xb5167094f4e4ef006591ef4c89ff5f43d07806d84fd2ed4a8b7c82fd3a51b025
174, budget, budget 8, agent1, 0.017012, 0x7d22fbd1921ad7016a8acc470b0f49f9832ccbcaf9963b7da40d74b53542f57f
175, budget, budget 8, agent1, 0.013907, 0xe01aee24d58fcb5d9c076b4dc34421985b0333a2c748b21e11548e6934daa64e
176, budget, budget 8, agent1, 0.012152, 0x80f969eb9f68b9a0413a4981d486b4e11a9dcb212c80136d978481027cce9323
177, budget, budget 8, agent1, 0.014455, 0x15d8c7c93089890c68b250c5a95d68204f525924b984ea042f1c7b54150b79cb
178, budget, budget 8, agent1, 0.027782, 0x4faf2ae68cdb4ee070bd1985935a933b9c6caad26c9573e799a21626f3d6aff1
179, budget, budget 8, agent1, 0.015085, 0x3ea362ec951b19ce4f9ddad1d741d77ce29650b57a2f4250ff83b169ebf82ad1
181, budget, budget 8, agent1, 0.011871, 0x6b573c9ead1aa2d43a0965e6d1ecdb4aef6aa065c762c2a31fae1d5b7b4351e4
182, budget, budget 8, agent1, 0.014860, 0x6ace6adec4848f69548814dae4a8f7cb20be105a7fa6a079888f4673d97defaa
183, budget, budget 8, agent1, 0.022476, 0x8a2e58877b105a2c02e1f50a93fe1e18214e036547743498ed2ed95926a78742
184, budget, budget 8, agent1, 0.015295, 0x95b6baa1faea5a971a109ab5433621f3b52265c787f93da7d403f166af331b64
185, budget, budget 8, agent1, 0.017403, 0x80a418fbcbbce5b6170db9cd322c77b51d22d79e48ddd23ad162617cce502513
186, budget, budget 8, agent1, 0.020339, 0xd70203dc08f4edf7c9dfd05ac33086fe4d6d2c31857b913b4a5b48f27b00f345
187, budget, budget 8, agent1, 0.011269, 0x2b0cc21aab21902dba01ade1e27ceba697cb7a5bbaf4012fd5d672d07815b9bd
188, budget, budget 8, agent1, 0.010866, 0xcbcf0d4d39aa09a14afb06de4995f3954ba45d5b2ef421dad9995a5e11f3661b
189, budget, budget 8, agent1, 0.019198, 0xd8d2bcbdfb4b8db5765c86390c48dc36b2d013ff8fb03f1952fa69dee0d50ed2
190, budget, budget 8, agent1, 0.010811, 0x146a48d15bbd0b8bb92004cf6af1f71a9780c9ab1912ae67511fe9424dd5d6aa
191, budget, budget 8, agent1, 0.015135, 0x8684e3c6979e22d1a0ee63341a48aac521a5161dda97fd8a3af62257d6471d22
192, budget, budget 8, agent1, 0.024867, 0x2a0cfdb94672a2ddbda301fd15b44d9187be4cca9c36789dfb350eb451dcc1ca
193, budget, budget 8, agent1, 0.017076, 0x5dcd68c713592b5f7853474743ee84471a08a4386aa52dd831d2e0c02c32aabd
194, budget, budget 8, agent1, 0.021857, 0xdd82428e2553e51a4bc218648fba15ee16d00512bc5309d51ece1130026703ce
195, budget, budget 8, agent1, 0.029984, 0x4f69d9755c68f8dd02317d2ce62c62316375df48b745b9c38ba279b2f66ea35b
196, budget, budget 8, agent1, 0.011356, 0xf894867877c134d439c16865cadd9c1aca7ff448f631bfb012eea9b97d6dab22
197, budget, budget 8, agent1, 0.024870, 0x9b6a57de77acdd49fef3be2aff554aed67e103670ed5b3af75884bb2ccb656a4
198, budget, budget 8, agent1, 0.028248, 0x045800ddaa5716c2ec81c7bd16e6f8ea5fc2b77b7cf966086bf4b4702a568851
199, budget, budget 8, agent1, 0.023963, 0x95dd2bb6ba8782889e0d2dda46f1c66a3e795354c4ac62f2e9481d32e050773e
200, budget, budget 8, agent1, 0.023903, 0x8b3019361c698ec8a0d71541d95602d95ea691426755792c84e6053a091b115d
201, budget, budget 8, agent1, 0.025779, 0xb46bd137abf7931a3670c7ad190ab868697e0a2e6f7a7bb71c0b5b15fc02cd4c
202, budget, budget 8, agent1, 0.015540, 0x4a353da1990192028d40764d0979ce2cd0746dd2c977721a8c678fb5eb9a0be9
203, budget, budget 8, agent1, 0.016264, 0x03f0e178a35710be5d59424bf08fe9b0de764312fdca1852558ddf1bb0e3fb10
204, budget, budget 8, agent1, 0.015824, 0x6c0670b79280a548c25f44518a4702029df822fadc0472e9b2831eeee0ffe3dd
205, budget, budget 8, agent1, 0.026504, 0x4f2dcd3c6b0bb796981eef2214455b9f33b21a3a3e99ba4a21a05735650a3cab
206, budget, budget 8, agent1, 0.011433, 0x22ba814d84791e0c72fcfd238bf5e43921108d2b929ebc3bbfe8c8540049e016
207, budget, budget 8, agent1, 0.020078, 0x256caf8bdfaef559686ee69a67e4749e0a838b98f0623643690905338bf0501d
208, budget, budget 8, agent1, 0.013228, 0x145a6b71f967d298a48d50d4b30c4633bdb2d48b99e669d98982a638d9db2a72
209, budget, budget 8, agent1, 0.015643, 0x6ca11dad06624d3fcb8c5258a29bdadabfa1e9735c2a3bdca87530febe649b79
210, budget, budget 8, agent1, 0.028121, 0xaf20e08d981eed0fede6f3206ded10c59680463e7b8ad4eef23e24746b13d48a
212, budget, budget 8, agent1, 0.016218, 0x27691c8bde76d5e206b966ba35145e4ebd8aa9a63990eb1c31f92e3e3c429153
213, budget, budget 8, agent1, 0.020791, 0xa12fdb57e1d644acae66a6b3027481140b1107fe55038c917fe0da1b80a95285
214, budget, budget 8, agent1, 0.010879, 0x92a8109bc31921c694fdec48e2a6053ae4766d269946cf649075943c2d9c37c7
215, budget, budget 8, agent1, 0.028816, 0x215a8c34e37403f543e096cc4e8fcc4c27d30723f6b3ef64c3a067ae550fdab1
216, budget, budget 8, agent1, 0.028687, 0x7ce935a1ddd01b101984ace1dd2bc1eeda5645ade90f8a48c9b5e011de2bcd4f
217, budget, budget 8, agent1, 0.019897, 0x568135a4b9c1d90e41ef723714b1c1aab0a18fe38acfc9ce6c3a066b241e83b8
218, budget, budget 8, agent1, 0.023508, 0xeb60cfeab3b5943826420d5a7c9e372bf12d168a960e9830832432ba8c47af08
219, budget, budget 8, agent1, 0.024467, 0xaa66a65eab68e5d14973b6efa933399c6f36c5ce98de60d65434c97bcf9ce537
220, budget, budget 8, agent1, 0.029418, 0xcba91333f50903038ff33c83a5389c4ac3f8b998a85ce011bc9c7131761b1b9a
221, budget, budget 8, agent1, 0.020223, 0x724f83be14f1721c8ec3f89143b19ccf0eef57ca17f7f6767fcc58e98cc484d1
222, budget, budget 8, agent1, 0.027160, 0x63d0b045b13de0c2d6b1cd44fba98b51c2f76cf02a542678c10dd84657475163
223, budget, budget 8, agent1, 0.028064, 0x23f0a1722729566b8e142d391684eb799cac3127438de82657d68612c061295f
224, budget, budget 8, agent1, 0.014661, 0xf98782ca02860e8c8f813ca613cda1f032af7b4247650bfc927abdbb9acd6d08
225, budget, budget 8, agent1, 0.022326, 0xdfd6a0c99fda7733493fc0ded15403996a690e99147386331a27c9b8947472d2
226, budget, budget 8, agent1, 0.012287, 0xf6f09a4fe0e109404b64fecc3eb565d98defa94b89766f1f9419b83703d1b1a6
227, budget, budget 8, agent1, 0.016888, 0xd20f907ade0b58db49546d37e16cf7391c70f5ad6d5ad5dda379c16fa379080e
228, budget, budget 8, agent1, 0.017910, 0xeb72a47e39c2ee962c4ca798683b277b8b35e73cdce903132674ade860343a40
229, budget, budget 8, agent1, 0.023592, 0xf4a2f3dee01f5f5c2cd09bf05e1cc039c70170f015892105ecda39665222e02a
230, budget, budget 8, agent1, 0.024947, 0xf890644f181cd8626a437568b2ecb6559cef7435af2c5055a7677874304977ce
231, budget, budget 8, agent1, 0.013709, 0x1bf3253d9b1829f69a32bf114dfe1230bf95983ffba01ac4348e6fc9f368d423
232, budget, budget 8, agent1, 0.011954, 0xe4bd1594ff32b4f68c94e622ca5842c25941702950565f5aee68ee7f03e62a98
233, budget, budget 8, agent1, 0.027252, 0x26fd1c07b66ab397e2f63876d303070b23c3fd2440949c5dabe03ef3a5d08fc1
234, budget, budget 8, agent1, 0.012921, 0xafa8c51dd08610eacb2676f7d06e860c9ffc1f989c6b60daf48a80442c76c25b
235, budget, budget 8, agent1, 0.022013, 0x485c63ea3362ac120d74d8bb462282f778c620c5a8c5ebf21156b4be7c7cff39
236, budget, budget 8, agent1, 0.018381, 0x09e739e090190001708a53014d2002e44354c33955ae78600c589eed7d862489
237, budget, budget 8, agent1, 0.028560, 0x7d9e4aecd9f7c4ca0e898e274e2411d9ce8d0bb0eb2c1fe7d6f674e437f6d452
238, budget, budget 8, agent1, 0.024015, 0x7510d933a3b9c0f027233406d9102058390a48cd7a301f1270eeb739e7506bf8
239, budget, budget 8, agent1, 0.021399, 0xbdbbc68d1d2650914883befebe0c19dc7e8a02ace2dcd38092860ab6a492a15c
240, budget, budget 8, agent1, 0.010428, 0x55140b4527f9e497c72b2ba97a6a55e28706a01eb7abc1d5d6f73e2694b9a198
241, budget, budget 8, agent1, 0.022805, 0x57df522b70cfecec1874b7383e62ac21e10b5d044b9aebc590f110ac7b175d9a
243, budget, budget 8, agent1, 0.023608, 0x6879959db3a087cc6c1ac5c0414251927c4c575aadd6c70dfa281285f99ffdd5
244, budget, budget 8, agent1, 0.025483, 0x3a9cc457df3118a0cb500b049af43ef23c5a90ed39751a0f5a073b77722e50ac
245, budget, budget 8, agent1, 0.015693, 0xb871196c227365ee2cdf208b84eae425bea110bf13a76a68802c65eded86b842
246, budget, budget 8, agent1, 0.012766, 0xbe1551c64ace504522b5103e1343fdd569ad81f0889bb8d135468c48d446f43c
247, budget, budget 8, agent1, 0.019812, 0x9d6a570169b0b07dbb7ec78d0c140c8ddf408983146a3c57b6af8793fbd229a8
248, budget, budget 8, agent1, 0.019662, 0x47c674911a762c38214b0f6580bd9cea0ce1eb7f2735d461ceb6be0813ed5d8c
249, budget, budget 8, agent1, 0.014546, 0xb764a0598692b926ecdc13e60d78eadb759f2f7f51726de523a78ab440f11dea
250, budget, budget 8, agent1, 0.026823, 0x9658c5ce07f0719e2caee025c4e929786bc14094e1d87bea3b9def9a7af9da0d
251, budget, budget 8, agent1, 0.023850, 0x01b3d5817d662a576e523718b15490aee9dfaac42e0b1399c802a583a1ec2f84
252, budget, budget 8, agent1, 0.028069, 0xdd820663c92b546e14817c4c6596a3185e90d3f9c26eddcc34dee0627921de58
253, budget, budget 8, agent1, 0.011269, 0x18bf006a0cd461168e227ea42527b7cf0b79375b1cc700c4ea4f058ae40c8fd2
254, budget, budget 8, agent1, 0.012135, 0x4ef9788acbf0e4a3c952f375051de7c82b71199a9ea53bfba57af1cd44227209
255, budget, budget 8, agent1, 0.017918, 0x0f417b392ef1636e5708b7b73c4401b87318f2d9c90aac0eac39c71f3bb2db66
256, budget, budget 8, agent1, 0.020651, 0xa80109d8c17459110ea4004b196342df5c3b9b1f2089d70db42527fea070e2f0
257, budget, budget 8, agent1, 0.013975, 0x2e9c99e9166cbd18910dff4db8e3a73856fb4da6b1bd0a5dced3a61b7f4c539f
258, budget, budget 8, agent1, 0.017715, 0x333e9ca3de608482c2a09942db4cc75f68183dc0a8589f7efd1dba476bd7000e
259, budget, budget 8, agent1, 0.017338, 0x10d8bc84d3dde4f86d04b50bd172b6a482b6f71fbe22138ee73cf57190e56454
260, budget, budget 8, agent1, 0.014016, 0x7f2b2ae9e61b9acdef6f41067efeb4c9fd98d636e0dc99ae93339100e33b98ab
261, budget, budget 8, agent1, 0.023067, 0x6dec5fc721ccb67487dd6c59d9139da07da239aa474d94b4cf8f1abddcd94d18
262, budget, budget 8, agent1, 0.018570, 0x0e7baebb37c0e645020c38babed241564957b3cf6b57404eccc371f9df71e8af
263, budget, budget 8, agent1, 0.016753, 0x4484bd3c2d545310ad0b07bf29dc56a8ef753e1f0ee2f10f61f89ce1a7f5997f
264, budget, budget 8, agent1, 0.017096, 0xd059c14c51e6163648111c439a9d3f6804614aa087ff280cce25a2db0516c016
265, budget, budget 8, agent1, 0.015977, 0xa735a39f142031e6a888fd09fbb2008254f097d3484777547f21daff67ec8c9d
266, budget, budget 8, agent1, 0.011865, 0xfe148ce7c4c82c6c990ee1531c65079ad0c934bab6beb1fcdcc31a145ace6eb0
267, budget, budget 8, agent1, 0.025530, 0xc5d38ae79de8653e7ef224fce64557b194e047b6c7d814dfa53895733ee1c227
268, budget, budget 8, agent1, 0.013175, 0x7ff00460133ae6f4443a28e151afba0d98577dff07eca598223a1f17fad3dcb5
269, budget, budget 8, agent1, 0.025855, 0xc7e3b9ceaad332cb77d877eda4015a131189d6474e4d459eb45bcbf8572d7fbf
270, budget, budget 8, agent1, 0.023225, 0x88991382bc8fafeaf9947e80a6b330c1f8f13d9360f0b447f91a7455f94ea523
271, budget, budget 8, agent1, 0.014364, 0xa83702378b34b4b727a71a730fa02331eaa0b0c146d20676b88a171cd767ee1a
272, budget, budget 8, agent1, 0.021190, 0x19a0f69d527897b399cba7bdec5a684e6e3efb0507f4f8fdc47d4c526a8cbf97
274, budget, budget 8, agent1, 0.011053, 0x79cdf60ca7a595bba27e510470fb7007752cc64eb945cd49be29990e20e101dc
275, budget, budget 8, agent1, 0.019691, 0x0c618e667320b6bdaebfc8abc72a8b1bf353e3d920890c44bd4791b0ac8ea414
276, budget, budget 8, agent1, 0.010301, 0x668647ca7b96532c46ae0d3a29654921cd30750075608663b9fdc185f85fb900
277, budget, budget 8, agent1, 0.011450, 0x0384e3ea632ef7cdc7800abce8a563c466e6a763b7610f34a1c2bd530be544ad
278, budget, budget 8, agent1, 0.026855, 0x2d7aefa1986df9abcc58d5b0a7fbdfc5f0f6ee06535e4bdc73866b217ea57991
279, budget, budget 8, agent1, 0.013046, 0xd39a03624a7af8d781e8f8880edba429ba80a65a8631820c5e5b894959d49bc4
280, budget, budget 8, agent1, 0.012333, 0xffa95f91fe42bdb4c22841a9d08c528514a943a727611b2269a563df36e5f9c6
281, budget, budget 8, agent1, 0.013140, 0x5ec675a9bb9017f2bf34993455ef235a311024cf798334095525a68958f2a81f
282, budget, budget 8, agent1, 0.026146, 0xc8d8463d227171a619d6bc0b9ff94e0b813850850873b4c81f4b692ffe4e931d
283, budget, budget 8, agent1, 0.026368, 0x38f9845c3909ef6ee74c8ea21caa53e7250f84467c89b3ca79ae0d377729ebc7
284, budget, budget 8, agent1, 0.013243, 0xcf418c3b9048cff9486a526e7b5504d743ebbb850654a505d0e573d4e9b02a7e
285, budget, budget 8, agent1, 0.011516, 0x8db6cb2e4e97fb83d79105e9d6de88a949435162a36b269932a2c6e14b2e76ab
286, budget, budget 8, agent1, 0.017367, 0x9fc4183c75d28efb6fdd48f692db5345a9cb64d0256544f726200f5e0a809fa2
287, budget, budget 8, agent1, 0.013137, 0xebcc5cf17dd0e0dc088e71ce5b8cf2d40d1e38af9a702e7c335d94cc5d6b2e5d
288, budget, budget 8, agent1, 0.012368, 0x3cec2db83fc3db6111d9eb134f652d4430c85eadb1f5678ac84c2416e8a8e7ee
289, budget, budget 8, agent1, 0.025864, 0x5431a13839f85f1fc355f427a80a6a55bd95e60e4eba8fe484fa8a3598adbcab
290, budget, budget 8, agent1, 0.014362, 0xf28864dca5afe8e08b3bece15e70fd4bd08a6938fbb5564cb2548b8d9b22418d
291, budget, budget 8, agent1, 0.020623, 0x6425c26268f34e24803762c9a918f61e9228b226aaf630a3aecf059e8f8eae46
292, budget, budget 8, agent1, 0.024426, 0x541a319dd0154548aa71f0ad9115724ec2a192501fab86b571ac80139b6c9a42
293, budget, budget 8, agent1, 0.019306, 0xe22b476795d700678833f6501d18a29efd4e9bbe75e586b7c580177d9e41cfa2
294, budget, budget 8, agent1, 0.016906, 0xae36cd075a5ca983fc0a2c9665a8749950b773f25afce63bf57898e1333c22bb
295, budget, budget 8, agent1, 0.021072, 0xbc6905ba02e5a9d8d4c75919fc436a9f160d25cb608d88ca94a94a80e72ad4b4
296, budget, budget 8, agent1, 0.022991, 0xfa002265fbb2e896bdce6ec2299b97d0f4c9589f4e05c3e36a3b44430420c8ed
297, budget, budget 8, agent1, 0.022066, 0x21f4a713ea61b4b6c7fc7375dc47853aa8aec6456ab551edca53d4f20550a43d
298, budget, budget 8, agent1, 0.024666, 0x3548857d14e304251afdcc9952a1dd1cc8db84d659b26681292755344c92a446
299, budget, budget 8, agent1, 0.016895, 0x50848879402c0d0c51bf71756a2483e94cd2e01454ad6b9ddc60a9aabd344386
300, budget, budget 8, agent1, 0.029846, 0xcf7ee6cfd4199f1ed9d610d59a402a403772e526222c0b91ef6634b2158d83dc
301, budget, budget 8, agent1, 0.011292, 0xda16afaf9a6e6bbee5473c31cbaf20630727f9b6029cf5ca58177c96beb706ef
302, budget, budget 8, agent1, 0.014841, 0xcf3284b23d3033ca369838b1cede62969f052b7d794a8211385f31d44c72707d
303, budget, budget 8, agent1, 0.017060, 0x62a516c5fd56728b9db628a5f2d2643acdc707cb48c4180dd24d50cbddf92a21
304, budget, budget 8, agent1, 0.019038, 0xc8eeb26ccfa6ccf0845c0345c9c6e3c004a6928950709c0ab63fb9e396e41410
305, budget, budget 8, agent1, 0.027261, 0xbd6ff0e7990aada12f54de605ac0add0c15a6da60dc3a050361d8948d040ddac
306, budget, budget 8, agent1, 0.021628, 0xc20a351393beab595b67b9ff6f485e9312af3d311c2c4978211591b1f907a69a
307, budget, budget 8, agent1, 0.013377, 0xb1fed432781f7f721dd119a0425df8085016ff12fb685f16285511bccc8ae0e7
308, budget, budget 8, agent1, 0.012924, 0x62b01078ff8dc86471d2a48142c442a4044050c3f3f24ae057a0c4da31bd8cb7
309, budget, budget 8, agent1, 0.014532, 0x44bdba5bb09c29ec108c31ba829849719af0dc87803dca7e9fbeb9330699050e
310, budget, budget 8, agent1, 0.029195, 0xdceab12ae2d8aff06b8cd9ccd0896b2b09aea3e0d0d601f022ba6ed38de92f50
311, budget, budget 8, agent1, 0.024370, 0xa9a88444dd7ec732d3e131faf5026da5dd540ed080a4b3617faebc09470be1d9
312, budget, budget 8, agent1, 0.028501, 0x0e2d2675e6874c68423ce284d5eb658136e18cea731821f2327cacec58d0425e
313, budget, budget 8, agent1, 0.027121, 0x95bb91cfbedcc91b4f3e468ef0bf1c2836beed029005e31b92a20d42a8af88d9
314, budget, budget 8, agent1, 0.013758, 0xe3250a3ad12afcb67901ef5541ee16ce542bf8431967ccb0aee0074cb8d8707b
315, budget, budget 8, agent1, 0.015887, 0xb42cc9844b7c831985341d33f1efeac2e02ac94f959e5d1aace2bc512724fe72
316, budget, budget 8, agent1, 0.011020, 0x186ab5acf3b298d24304c4c2f1b986f0c608e3ec720d352e7e369699e5f8360d
317, budget, budget 8, agent1, 0.022676, 0x7e1e353e303cb74e5884e3474ae7a3ad23186950649b8476af750c321b47dfac
318, budget, budget 8, agent1, 0.016324, 0xafad8ab137bf096983b47ab2a9fe16d25e3793cd9cf812893798b07eb3a944aa
320, budget, budget 8, agent1, 0.023724, 0xc3804a76cac82d1ba539d571bf4b07c0fcb5b30e3aa269499429ade03dd98614
321, budget, budget 8, agent1, 0.018568, 0x858e75312795a3b68b9232ff8d9851bfb9995a3576e247d6650114916627660f
322, budget, budget 8, agent1, 0.016967, 0x0889b8ea31b52486d1ba47bfd4d8d277058c03149bea9a82136f93a0b276e98d
323, budget, budget 8, agent1, 0.014806, 0xff469ea7dc9f964b5c3f1cb77c86d82e8f4a9b8cb69308392fa45c6282bd4fa6
324, budget, budget 8, agent1, 0.015253, 0xf47e57b4e54712cd12741a834114a4996ddbeb9b04c1af3c0beb4ad8363800f1
325, budget, budget 8, agent1, 0.013017, 0xe214ed88cf944f78acc26c6de7e4c0333197ff12268bf7f7387751656055bd83
326, budget, budget 8, agent1, 0.018228, 0x8e3bc2a6bcfb4e12f7e76a8bf0718d97cb71367b120ae420bc1609e1618673d7
327, budget, budget 8, agent1, 0.022624, 0x9dd6cb0342bbb75090a381175648d22b154780ada615ebc30b779df47491016d
328, budget, budget 8, agent1, 0.017472, 0xfe2a6e459c4be238203af62cdc36c971bb1a450a895866cd4bcb52473ec0a278
329, budget, budget 8, agent1, 0.016830, 0xef5a15d02da4c06280687f21116dcf326cec0b8d5306b827530ec70c683f9664
330, budget, budget 8, agent1, 0.026333, 0xb54ef4cc2e87de2312aea38b3861801e7cbc95909ba39892cc15869efaa16821
331, budget, budget 8, agent1, 0.013378, 0xb0147391c3521ac1ce66c418193e1888567865a57211ab6856678ff45ecfbe14
332, budget, budget 8, agent1, 0.029217, 0x2c7301b84bd62fef38bc5421771d1508ffb2009ae99222f97cf3d7771c5ba7a8
333, budget, budget 8, agent1, 0.011545, 0xe33e05ee76b769b7db5623dea695df268a6d42d0a548581cf41027d624dd3922
334, budget, budget 8, agent1, 0.023326, 0xa2c3c0a9271f0b42c3a12a7e97547a5848028a0099d4a3efa24f1df9f8db9328
335, budget, budget 8, agent1, 0.015625, 0xe8020d5716c31a20f822896b7bf448e4d7c46cf70173c520f864cf8a3aa11eeb
336, budget, budget 8, agent1, 0.017388, 0xad7b89293d8a062eef1baa211974b682848d73d629719783a82b42bbd24647e3
337, budget, budget 8, agent1, 0.018983, 0xcad2004af0bfacb891aa81f8be5b98985b36d2fb7338d22964baf04296a1832e
338, budget, budget 8, agent1, 0.028828, 0xcb34b922ec48612bb705b01c28b77d6c1acbafd591a1d528469216a1f3d93014
339, budget, budget 8, agent1, 0.025290, 0xa4a759126fcd142f025c22c08fae7bb129118b47fcde56e60db01d2e928fdc99
340, budget, budget 8, agent1, 0.024161, 0xe8fed3c60d9895ace2c84376ba338094e00ee51a9d1ea7499faf930ebecebde7
341, budget, budget 8, agent1, 0.016979, 0x8de631d5520189911bb579d1b9bc18cd5a61c8eeb9b59aecb56fc08952ece0ea
342, budget, budget 8, agent1, 0.016960, 0x1a21dcb41a49d9a17e97f4b34bdb4a929967c58aec5c820dd4ae25085a300e3d
343, budget, budget 8, agent1, 0.019134, 0xb7708a280484515f4722a5fb8c5558ace41e646a7595829c2e77d2a818c84e1b
344, budget, budget 8, agent1, 0.014265, 0x611c94ed7e0fb27e28016f6feded61b7d12f82d3da35fbe47644efffbfc518ca
345, budget, budget 8, agent1, 0.029716, 0x2a4a23e860290f1af9705b9c6a6f5518d3cde8f8c4a8815fd6c65d0ba68a6c3a
346, budget, budget 8, agent1, 0.029877, 0xd763f23ed1034b1db72af72006ad17f7baa1b35cf85e378ed4a4f4f89ca83a77
347, budget, budget 8, agent1, 0.022784, 0x82ca6b3b823d549a415c625eb6095b40be23ac06050cb27a185044c6b9add55a
348, budget, budget 8, agent1, 0.026603, 0x29b4142becbaf564dff0a3d37ff7c170bf6b587c1b077ce9b98fc56733ef680a
349, budget, budget 8, agent1, 0.014791, 0xb2c06537d1a7c05dbcc9434c163e6556affd44083f86ebb27cd597c21706a4ab
351, budget, budget 8, agent1, 0.021273, 0xe18310a60f2463cd26c9701f94525050d212be74a86ee4dad5ea6f7c35dcb87f
352, budget, budget 8, agent1, 0.022342, 0x6dc0510cd2be77ab2461194f0b3ecdd5cd633c5b4af78c5e3999fbf4f826c894
353, budget, budget 8, agent1, 0.025887, 0xb44ffa613ce6a403585d58ce43d84e315ca4b61a9270f5c0fcf9cef3dc7ab95a
354, budget, budget 8, agent1, 0.012172, 0x4635a20cccf8c93e1da41c489e00023e168334ca45cacc3dcf976b72dca37757
355, budget, budget 8, agent1, 0.010301, 0xd779c033fe0d46d23e6143e4a1526eac97b92cca5dd95325c9d87ff6eb00c8c5
356, budget, budget 8, agent1, 0.012807, 0x3c67f240e9be12fd8b8e8d00df17f5bfc6c1e1a5660d4bd72f1efcdbb380f1d1
357, budget, budget 8, agent1, 0.026848, 0xaf71394235a862f4c415c95e5a5c5d96f21f42080297b42d25cf50a2f33ceaea
358, budget, budget 8, agent1, 0.015495, 0x04c3a9254cd18f425e6d014d6d83cde4baf2492bf2ad709d0935882591ff8b37
359, budget, budget 8, agent1, 0.011475, 0x098b9079348adb71a539c77e72854d3aa15dafb4be0f0ae26d87836dfdbd62c8
360, budget, budget 8, agent1, 0.017391, 0xac4b9fd3f79157f6b1fa4794d02f52f7dd607256999262fb6fb048509bcc285a
361, budget, budget 8, agent1, 0.026722, 0x36fea139592989dac88a35ea55d79db83fc219169e4ee001966b82dd3a985cee
362, budget, budget 8, agent1, 0.020794, 0xabc745866f446b503a3d8587d6bc4af7d38a645dceb0215825d39d59114da3b8
363, budget, budget 8, agent1, 0.024559, 0x7214f4d595d9773f57f8c8bd0b628a54362dcaa327ea8811cd7a120066267135
364, budget, budget 8, agent1, 0.018060, 0xee94f40015fdabb6b9b698accfdcf12a33c009c890eb922804bd43ea0414db52
365, budget, budget 8, agent1, 0.028268, 0x772952263a174de4b3e655fccc12434e4a57adcfbe62d60c65cc06c5b4295197
366, budget, budget 8, agent1, 0.022141, 0x3e91d6b4fe1c2e50ccc1cd77dc5f69968d1e2f0f93d653b62ec9aa91b92d7c7f
367, budget, budget 8, agent1, 0.015775, 0xd42b72fc63b1e22fe1dc6869aa1cbeff1c04fa795b679f424917df70bc3bf28f
368, budget, budget 8, agent1, 0.013850, 0x7f2c1e1255327749d6223299394c97ce275c361f74cc3f2cbc25938e77398b23
369, budget, budget 8, agent1, 0.024937, 0x071883502537ddc3aca061e12d4b04dae05726d58363408692a72057b1b80937
370, budget, budget 8, agent1, 0.019294, 0x1ae0692fc8c890fb0287906bc12645a3351ff9dcc984a0af8f9155948156712f
371, budget, budget 8, agent1, 0.020040, 0x73dc3bba43c689fd1034ae4fb8b6430d9c121a1920d9c0bdb3a02484402020c5
372, budget, budget 8, agent1, 0.029780, 0x30617dcdf45a474e0217a81c2f762f2ff28ae3931f27567f2aafcf57a7d213a2
373, budget, budget 8, agent1, 0.022628, 0xf8a10a97583e1649c29f2f85ea33f6b441c87275dfa8339f0e7e17c452f063ee
374, budget, budget 8, agent1, 0.020733, 0x24a7c57dc81b5580f0e66ac34a686d3e41facb0f9921b53a0318ff9ead286a68
375, budget, budget 8, agent1, 0.027293, 0x1af58d050b2346e567e536454119c79776a8577188223501108c0db9aa45f4e3
376, budget, budget 8, agent1, 0.024399, 0x0e494895f7f1a80dd414d93e622a73229e5de97a2cf9f908e803063f761ffe51
377, budget, budget 8, agent1, 0.018860, 0x74f2d297df2be7bff35cd85215b37bddbcdb2d1bdd3ee449caa59379f7c38f49
378, budget, budget 8, agent1, 0.016617, 0x27c7c5054d9deb48b596f2ddcc1859d213de81f3237257016e9cd72d150c5404
379, budget, budget 8, agent1, 0.013872, 0xf81bed437174d728218e4fb373cc60cc27910d12beb4ae052f22baa585e92666
380, budget, budget 8, agent1, 0.010570, 0xf6814df65c14eb5d016ef3b182720245c01fd1c4f36063d449359b73b46f6197
382, budget, budget 8, agent1, 0.017087, 0xbe6810b892f0d5d4880563d0a32d99586279a606c2f2e11c0fe9313f04292909
383, budget, budget 8, agent1, 0.022417, 0xa215e6b4057450ee04c7ff6914246a40ead56750dc280240e2871a4bd837a290
384, budget, budget 8, agent1, 0.022810, 0x21ff2677a3eab1992f5c1e567cafb48b3efe0a7bb79c88afad232f17ecc2430c
385, budget, budget 8, agent1, 0.010307, 0xe14fdecdcc6f51cf76ee7563bd936306c53fe94a0f89e9ea111657b5aa72f351
386, budget, budget 8, agent1, 0.021718, 0xb0f1dcce1ba08b103a8f5cf3ec1845da264092468c31ef75ce71f5a5b3dc1377
387, budget, budget 8, agent1, 0.026891, 0xa1f7148bbfb6005f05c7110c9e20d0b2779ed4264529565b605e0104549c6865
388, budget, budget 8, agent1, 0.015784, 0x9a649e82930d01e4a912a3bdd5a7c93e5cb765c0e9e6d96a7d918cf641bdd8b1
389, budget, budget 8, agent1, 0.027475, 0x2887ab121d7b540a4abfffb4117333b59f2b8cbb400c0af0cfa283d7397fa3bb
390, budget, budget 8, agent1, 0.024782, 0x0ce3d45be1a3723d34c654fb010ecfd7996a2f3681f39abac46e5e795abd60dc
391, budget, budget 8, agent1, 0.015190, 0x8e47d329748df43bb8d775dd415e51fb041fe522e06d255962765f7bdb872e99
392, budget, budget 8, agent1, 0.011466, 0x7f1533106b46796ebcdcce281e46d39f4f03a5291246c9a881d4ffa0adca6b4f
393, budget, budget 8, agent1, 0.021757, 0xe077621964b8a6736eb5bd7918bb8915f32b22799c4351b43b83cf183b3ce397
394, budget, budget 8, agent1, 0.019942, 0x2d249fe25a96baba56e28bf894b8e51270845dc6304be25603226030a9aa3dbc
395, budget, budget 8, agent1, 0.022755, 0xf142750ab4e6b6d757edf14b694345b3587e55c7f856b1d9122794f520b03222
396, budget, budget 8, agent1, 0.014567, 0x3baed84c4317fec1651df6294154e4f944db9593300958eb73c5bda7ba2b1b0d
397, budget, budget 8, agent1, 0.026347, 0xc82357228d771de2d236359ba9f60f42d45c6ae522c4f324971bdd06206bf5f2
398, budget, budget 8, agent1, 0.026684, 0x02654c08e1f56ecda0e5b0794801c76b43d877c976b5d4a66b54caf445ac62cd
399, budget, budget 8, agent1, 0.016186, 0x35495b1bd7e7c5b071669f2469f97aac44d85badb1964a1a44f3ca1224a130f2
400, budget, budget 8, agent1, 0.015367, 0xf9c84896285a28ce7e93f37b11d160e99b30a95d8ec75445cd86285e63a4b52d
401, budget, budget 8, agent1, 0.025057, 0xf0dbd107ecb2c348e853e2aac92e2fd46deab87aa7aca7a5d86b5d9d9d7756a8
402, budget, budget 8, agent1, 0.026224, 0x663bd82404a4e2f4672a0a147399619b1bd32ba27958207c9273f980adaeda33
403, budget, budget 8, agent1, 0.022776, 0xa65fbef3ffd3c801ed98661e19cc944de60c2ef6310a5866f8a2f86569c854b9
404, budget, budget 8, agent1, 0.015984, 0x6e410ede58127850301c6d25bc5ed9e2c9e49cfa5b78c0fa510940246db0a843
405, budget, budget 8, agent1, 0.027752, 0x3f4b6d89f3698864a584ba0f0d581f3cf16818b2bc9793dc09ffe8e83fecc060
406, budget, budget 8, agent1, 0.026141, 0xc268cabefa9facdac9bbd378b7b225336d68cc2b77c7651b6a72b09d7ebd8112
407, budget, budget 8, agent1, 0.017847, 0x742552bbf6df788c6455768d5cb8f7d13c4ca9149d2cae18166581dfd29bfffc
408, budget, budget 8, agent1, 0.018578, 0xc90adfa761bcd5daabe83e790daf95d759ecafd8a8399ea4f6abdd9307ba4f6f
409, budget, budget 8, agent1, 0.013500, 0x088497a9dee8d558fdb4b5561d616f33b97f2e86b2f242529ae939760e0ae59a
410, budget, budget 8, agent1, 0.016198, 0x6665d18efd8f81109e8f0f89cfd0cd67cdc41243a9326808e416f6e887609c85
411, budget, budget 8, agent1, 0.023599, 0x9a108c2e96c4266d6ca9da767b2cbd2c0ee33730281e5fe03a92e3b034f606d3
413, budget, budget 8, agent1, 0.017146, 0x164160959f220c9aa22b8c2c7ca83cdd4b12cd512a40a302e6613a97e55c9e4d
414, budget, budget 8, agent1, 0.028437, 0xb1ce228c923f487ee2fead42ec16a79df991f9dc36ced320db73c9d59e9cb092
415, budget, budget 8, agent1, 0.017755, 0xab665654287030d05839f02b1eea7e20250f0c11476c9c934ee5fc8a151e103c
416, budget, budget 8, agent1, 0.018542, 0xb2b189e329eed7e10676397c49d6da096b8af70fc249cb44d3d88fac6bf2dc29
417, budget, budget 8, agent1, 0.019819, 0xf542e44f3cde1627ffefe37897da929151c05e3af24938115ed895cd4983c543
418, budget, budget 8, agent1, 0.019188, 0x31a2c9107ad91e9b03326c6ab7076da6bf0231a0ce8ceecfec9e5ac9999bb6cf
419, budget, budget 8, agent1, 0.013635, 0xc10d8d08046b78b00a9bd72f0e42528486d84871aa2c93d0ed0c7482feee7c4d
420, budget, budget 8, agent1, 0.015831, 0xcd2dec1714914a7b9ff5affa52aa79b994ec1d34fbeaa61e9efd95fc2e1e3a77
421, budget, budget 8, agent1, 0.012469, 0x2e391ec6597adc1636c5f350bba85b3d12f4eb32adac5f0fc44efb3a733623d4
422, budget, budget 8, agent1, 0.017018, 0x8b80a45fb91507f22c69f415b76f0ef42dbd9ad5b9022b1b2cd29848205f0bf5
423, budget, budget 8, agent1, 0.018496, 0x36c73188983b79fef9ff1c2ff12091dba8a1e37c9368b84e75eb46e248345ae2
424, budget, budget 8, agent1, 0.016474, 0x0e73463f8eafeb4f9ff9bf1a1bae38d6fcd469e4e69b6c95313282a60cb6a0fc
425, budget, budget 8, agent1, 0.021064, 0x58cf5f08330af6d5991cd6799ac6701d813ea3af7cf66b45057de89ee9f2aa07
426, budget, budget 8, agent1, 0.020117, 0xa419ca99a443ab31b32fa0afd5e35f1387ba0b61fa312967e69b736ec9da8202
427, budget, budget 8, agent1, 0.010900, 0x0f93e671103a8dde2667b0456b2c3102f5bc813cb5281ca5196e4371654dfe1a
428, budget, budget 8, agent1, 0.020048, 0x9c972ab66336a7906ca84ffd38e775be6fe60c179de114424bf605127e287116
429, budget, budget 8, agent1, 0.028039, 0x481e539f692ebc20874ed472aedd94df39515c46052308a6199219df9c277014
430, budget, budget 8, agent1, 0.028460, 0x80b631c6aa4fbbb07d51be4bc5470efde688fa522ebec2ca31d439b11c8e744d
431, budget, budget 8, agent1, 0.015994, 0xc65d436b3dcf624d9f06dfd15e3060b4983b06fbf75c4bfad41865bda7fb304d
432, budget, budget 8, agent1, 0.027466, 0x1510371c29281c6f799667f71d5352a344d8e67b93486f92c08d4ca621451ad3
433, budget, budget 8, agent1, 0.021928, 0x830cdc1af6e7061e5e6906321b8bf7b15cff593559c91561880958405684f513
434, budget, budget 8, agent1, 0.021129, 0x5e2e260fe0c73c40d9b02b52bb83867b41fb4c41dfa0a7ebb66cf299f1a94e51
435, budget, budget 8, agent1, 0.020606, 0x22b00ea3491012bea09e52a008d31973115901c58c7d2ad283a2aa863c454687
436, budget, budget 8, agent1, 0.018904, 0x5e0a8d935ee1ec4b48b1507e4f521c7c23ec8d62038a578c703cf71cda89aef7
437, budget, budget 8, agent1, 0.022419, 0xdceada57bd28bd10ca6991df91fba46a164379a7f631a584bf2b1925baf908e5
438, budget, budget 8, agent1, 0.013368, 0x1d32e63e8844d9c86b81590979891fd083dd5957f530025d9e809dc8b389d49c
439, budget, budget 8, agent1, 0.018382, 0xf054048fc7e65e8e99fe1a79b5de3551fe4059260029a77b7ab657b016f95752
440, budget, budget 8, agent1, 0.022971, 0xe53696dc6f9f07f60f8c2a3110fa5539bc6b736a9dc1d6e4cb89236524bb121e
441, budget, budget 8, agent1, 0.013741, 0x19f4b2af1e1cefff60b2da4d2495b1e1461b4cd2bd523ff341ab8c16c1aff3de
442, budget, budget 8, agent1, 0.026862, 0x1ba525b4130b37e98576009cb8d73ebee971084399d3356d4006d1b52d17b968
444, budget, budget 8, agent1, 0.023035, 0x387386dabc4f1ab5c5c3af16e42bbb035031ba124a78a6363db20f2345fdd384
445, budget, budget 8, agent1, 0.019205, 0x26e5b45518a63d02132e5d48d1e7ee398c73a1a24bdc7f71ea815efac2ed489f
446, budget, budget 8, agent1, 0.016572, 0x674dec18a6cdce37ec0bcf650cf9567dd72e2177908a15b9ff34d1e131dfc80c
447, budget, budget 8, agent1, 0.027874, 0x19a280cc9c1ccbbed965777f7f90c21a33086156e91b30d52bafdc2f59757bf6
448, budget, budget 8, agent1, 0.028556, 0x86cf1b248e3c8cdd2a415c7b4881c8cb2c3d29442424aaf14e32a5af7a684956
449, budget, budget 8, agent1, 0.028423, 0x0099c5e67d2171e22f0daa2dbe86fe15faa4607d0e821dd35d3a537af9544eaf
450, budget, budget 8, agent1, 0.014566, 0xf103386f827f868285120b95216496d9e6dff81347e16ac4703df343cb94f48c
451, budget, budget 8, agent1, 0.012669, 0xdb1decee030942950030024f918bd7cc2366d14910e1a32f91309bb2d7aee59c
452, budget, budget 8, agent1, 0.019353, 0x2fff3cd97105b66dc600202a2cd8cdce1bdc2ea63b2a897e56b66a03c5a41ebe
453, budget, budget 8, agent1, 0.011940, 0x0909c4987f5ad2fc8cd0d3b5d15171f6715e4f2f02ae75e31dc1f6b14d2fa801
454, budget, budget 8, agent1, 0.017653, 0x86f8e92530288ca1dd06615ff37239a1efccf3f2da657bb30d168a186a1b3eae
455, budget, budget 8, agent1, 0.012149, 0xa3268c6635845df2efb2d31731c628ca07495d7c353190f0dc1164dd5acc6f11
456, budget, budget 8, agent1, 0.015516, 0x383e0f79ceec20e2a1f02688228251dc4c0ed88f7a49fe7394e8bc3873d95c6f
457, budget, budget 8, agent1, 0.013040, 0x055eddd66aa22c695cb72b8b1d9ced353b24a6bfb73ab72ada38c32b8093b915
458, budget, budget 8, agent1, 0.017461, 0x8f9bb62b556f833c6663958475ef84ca0ed335bfb199a14bf4a0b46ae36f280e
459, budget, budget 8, agent1, 0.015506, 0xe0ad7fee42c5901d7f119a5edf55540e30f6ddb8f57554c0e04b1096d55a29cb
460, budget, budget 8, agent1, 0.016106, 0xd9e5f8267694ac12009326c881f1fc971533d7a625d425803a1c20fb260062f3
461, budget, budget 8, agent1, 0.021660, 0x2f87f25eff9bd3f6aeff6319ffbd7d16329ce77637e2ca591ed58a08de17dbdc
462, budget, budget 8, agent1, 0.013611, 0x0bfdce5a1f684fe80382f5ec9e74a8198ff234c8e845b984c87e6d05a68bd7b1
463, budget, budget 8, agent1, 0.017417, 0x27a58b3dc44cefea3a9219155557154596888580f0e52b20c34f6bea667c5144
464, budget, budget 8, agent1, 0.020045, 0xcd37b196d002112dbb4accb1f8e3364739a8fd3ba22af7e09b08f5567d85b791
465, budget, budget 8, agent1, 0.023149, 0x418d47498afc18d4bb9ca3e972e93397486404916f1c99b815aeaebd95e81744
466, budget, budget 8, agent1, 0.022903, 0x753c0811f492fc4eb9edabc96bcb43a358626916bcf5be12dad3cc1ccabdaa2a
467, budget, budget 8, agent1, 0.017232, 0xa02385e470e8692ae513ba723d7bef1fc17552498741164f832edaab4a2e3d77
468, budget, budget 8, agent1, 0.014694, 0xb8fbcd48b8c695076595dec14a328279b761370841ae9e9885b41f08d2d23f03
469, budget, budget 8, agent1, 0.029019, 0xe919851e1960f1981f4652ea7c54a1e89e67ab52ac9a8f6ddeed702a527d8720
470, budget, budget 8, agent1, 0.016830, 0x8de377c0a846e460b180dea44f270a8aa3036546a0ba4dfdc95b04d65d0780ae
471, budget, budget 8, agent1, 0.029318, 0xf37f2aa1f605fe37ba3bc36319b118c09cdd5f54c010ffefb819392492dd1a4f
472, budget, budget 8, agent1, 0.027167, 0x50e6a0cc519f358c29fe144f57af80d2d39c40210e91b58436516c29d93df68c
473, budget, budget 8, agent1, 0.016381, 0x6640b8142e491cba978ce9fd37a5da0c628dfbe22f08d2baf366db7ee2bc086a
474, budget, budget 8, agent1, 0.022900, 0x4d66910881cfba8370e60758f70b4a5a1641ad407471b53c31e55d7d03f0e047
475, budget, budget 8, agent1, 0.025991, 0xd0bfd0cfa165a54172404eb235bc8ebbdff1950398bfd528bd2357ffbfa7c3dc
476, budget, budget 8, agent1, 0.011630, 0x3f764b470e7af20e1a31b73ecad34b31808ab5b9298de721c6a874cdbbe907da
477, budget, budget 8, agent1, 0.029817, 0xf450ea2302556a91d6e789126e626097c44430a08539f3557db50643de8bb118
478, budget, budget 8, agent1, 0.023616, 0x3d5dec44204460be3c78bdb9f113f14e8f6934627e48c2f5cbe9acb3c6f0530b
479, budget, budget 8, agent1, 0.028551, 0x2cc3d35886bc9880896ea2d1ebbbb56bb49f81f148a8e1a3ba0716a365360745
480, budget, budget 8, agent1, 0.027464, 0x45d42140ce8828416dcc8f903e4cdfb1a39a1c624f0a58ba67b834ca3211d0c9
481, budget, budget 8, agent1, 0.022902, 0x54a534493c4d4432a1bb08ee06a83c3f187ec96a969474b8d6053326d87f11cf
482, budget, budget 8, agent1, 0.026071, 0x20f8555594e978bbe34750581c51d12cd3f18361b93ed09c3d36fa111f9d7a05
483, budget, budget 8, agent1, 0.025785, 0x65d7dad6836cda69723c0b79b7c2ad85745b8a916577580561fbca40a5fb8045
484, budget, budget 8, agent1, 0.017612, 0x949699b4637e4ba3003bcc7b5292ec5c5cea1718b972c38e73ec20b6c153fb53
485, budget, budget 8, agent1, 0.022163, 0x776ecf353b9035db5d5f6993932cf65b408bf22e634b9de1f53be8ec30f40d43
486, budget, budget 8, agent1, 0.011847, 0x549e7b99e69f79bae09f850caf473b0efce779cc244e88f227aea2a8652f444f
487, budget, budget 8, agent1, 0.029441, 0xa7c5dc9d469a141e5438aaf52618ecce3c65f623f97d2714545112d992122580
490, budget, budget 8, agent1, 0.022393, 0xf9165b11488e26bae5d63fb6f09538c23e380c65a44fadb1773133d91445d578
491, budget, budget 8, agent1, 0.029976, 0x99e39171d3227fa5501da7835ffa5913ce20a901956a1d2bf519e1bc56c6d4ed
492, budget, budget 8, agent1, 0.022337, 0x210b433e697bb008dee9c627c6724655e74f0e582777e480f26c875de5491d2c
493, budget, budget 8, agent1, 0.022567, 0xee009f3d283c3eee2ee55f20c4ff6488099242b4bdc11e3384f929ed1f4dcf1b
494, budget, budget 8, agent1, 0.026570, 0x06cc54c24cfcf52cbda11c1b4c2fba3e796fd7320d21491b0ff88dac0e7373c6
495, budget, budget 8, agent1, 0.015785, 0xec98ea8c3a29a52ee0d99262da3da374963cf4210ebb0c2b1dd7a102a29b3868
496, budget, budget 8, agent1, 0.017466, 0xd5a223583190f71e8eb99a16cb12350da08f07f324099d59349e90f0c2d1a4bd
497, budget, budget 8, agent1, 0.026230, 0xdf017b656fe82fc682f167d851d448b1cf19a181088b3d45d4875c85bce8fe17
498, budget, budget 8, agent1, 0.018311, 0x5d1a99e48cf4590aba4603129cac258746720b763807911b70cc4be173b5cbcc
499, budget, budget 8, agent1, 0.029591, 0x101c0550a1465987e5cd67394ca5a38db32f66b7b46c87259e2f503ed1e98d8b
500, budget, budget 8, agent1, 0.026650, 0xbb3e2614b20fb8cf9b3fb1d7da3b348ccf5571b23e6108adf14293e6598d6d56
501, budget, budget 8, agent1, 0.015658, 0xb4e2c048a95a3ca96d92a0df1670ea9ff2b5894133c1e4c4bc890d2050bc73f7
502, budget, budget 8, agent1, 0.017096, 0xbc40e7c2bbad18dfc64fa5c35a84d61585ce4d24e80d813b9e12bca3dabaaded
503, budget, budget 8, agent1, 0.014885, 0xdc409fd70215dfa60b9322daea19a72e1a502663095786bcee1297e9b70c4b28
504, budget, budget 8, agent1, 0.016647, 0x540356ba3a2c57c9d7924144a9fd47b696b7620505f778d3da4720823ba2e60b
505, budget, budget 8, agent1, 0.027451, 0xe4a680f61fb75de70f68cf9d81314bf6bc19867801a0844b2d90de7346ff6967
506, budget, budget 8, agent1, 0.012495, 0x90462d33939949cbedb273f23f7780be51322a5b7de3ad255f08e8152eab4433
507, budget, budget 8, agent1, 0.014829, 0x639528735fc3a91ec0c3752f15f9c3b331443f70bc3e7b3438e09af9f3349263
508, budget, budget 8, agent1, 0.010086, 0xdb24d38db34eff47638c74c3dc8c48d1e37a1893be12570ae144af8064e36641
509, budget, budget 8, agent1, 0.017935, 0xab455be7c51703b6fef4f12ad65e6f01f97d5911d688578e1b61037abc31b2a0
510, budget, budget 8, agent1, 0.023994, 0x5c576c18858a987a292045e3ad889052ac5acacce1c7bcb0c5ac2830b21892f8
511, budget, budget 8, agent1, 0.012527, 0x4a04fd300704b54d31cff40dd42a846f9172585c02eb636f56164b8ec1444153
512, budget, budget 8, agent1, 0.019550, 0x302960dadfb890693b6c5ce9036aa9b720aae1861857cad3507c08caba877b1f
513, budget, budget 8, agent1, 0.023815, 0xf301c3c94c621a30d1a2f91e3832abc2f2fb82a42ae9b0398f42dc32b4d9adbd
514, budget, budget 8, agent1, 0.015580, 0xc5cf550aab5b6018b7552a3a406719d3f34db32ae08342d59a3686e65f9105cf
515, budget, budget 8, agent1, 0.020737, 0x4daad97a3b9f285824733bd337cb4fee14244e3779b11a61100b5cdc1668903b
517, budget, budget 8, agent1, 0.019549, 0xe18e043725abb21d3a5f68cc09ae6262e382bc6a54ca2140659c257afec58b3b
518, budget, budget 8, agent1, 0.010439, 0x6cbedba008ecf0e4832dba33298e9951903f744d6d62673a9942e6c2bfc671cd
519, budget, budget 8, agent1, 0.025934, 0x90d9182e6d258086603be515688fd4798f46b8cbaddfc2dd9af32b13aeaf0bb0
520, budget, budget 8, agent1, 0.012430, 0xdbfd3ddb10f3cfb952aead01bd2fc186c8686b5152c6ca2d1abdd1d16c5c38c1
521, budget, budget 8, agent1, 0.029658, 0xe9e0aafb108370e9f7aec9b4622da852d5eb24dfcc799eee2af1b8ea046c375c
522, budget, budget 8, agent1, 0.012241, 0x6b12e7337420aba66a6ca4fb8bcc929a83fef77aeed6a93237e3d963ade936c4
523, budget, budget 8, agent1, 0.026929, 0xe893a892f9097ab942fe979cf5b9c1d075c42523420c61794e796393d9447cb8
524, budget, budget 8, agent1, 0.015251, 0x99fc33ce940d1f9229bc5f915b141ebe27f2881e5694ce0a413a0a27f5c95830
525, budget, budget 8, agent1, 0.022742, 0xab281b464bc7217ba2a6d9bdb556be0b210d088e8b386e92a2581998e83337ab
526, budget, budget 8, agent1, 0.010735, 0x755835f2805d9098537bb4c5c959f97eaa2157b573f7cfd0058a7c8da8a00f44
527, budget, budget 8, agent1, 0.023518, 0xf38bc2e4e0b27826d0c607b800c1f49ba0a90b47a9daecae5117e09b22d12cad
528, budget, budget 8, agent1, 0.015468, 0x90021a7462dc251417ef70874484705afc432c92974f64bef4c5b29f7cb96abd
529, budget, budget 8, agent1, 0.013761, 0x48623aa080220a0c2dad2c9397820177804555be0ef994f84c13c9d774d24f00
530, budget, budget 8, agent1, 0.015147, 0xd1fc6d77ea1c4b00770a9f92494fc8996dae81c56da8de3e91f84a5ecd92c97c
531, budget, budget 8, agent1, 0.024718, 0xcc0934f70dc402a4648e9136f1d7f17c2191df6ae4e170ad45ac3bf9d3fda61a
532, budget, budget 8, agent1, 0.025707, 0xd16051e9138832b568a294cfd47269e6b489a2395e9964405456bce517b105e9
533, budget, budget 8, agent1, 0.027887, 0xa3785dbbab196a6f79112118a3a8c07f45261b8a09e772a0008b2685b5149d9a
534, budget, budget 8, agent1, 0.010378, 0xa1f1eb923df50ec4b6be751719362536cc2f7823380c5c9a6b14e8a7fa65148f
535, budget, budget 8, agent1, 0.024317, 0x9f23d6b76102a973b1c953d5a882f5dd27a8f932f57ac3af7cda522986ce48ee
536, budget, budget 8, agent1, 0.016914, 0x5380bcbf94b1f4db3f6e34c36d8db442c2c5ca57ff14142751c1a6ab777de382
537, budget, budget 8, agent1, 0.019282, 0xf006b2ce0690e3f4aa22f3144d1f3d3e1b8ec7e97b4c97dacc72acd5f245e17f
538, budget, budget 8, agent1, 0.021418, 0xba96ef0505fdba9e09960328b894553de533b498ecdf846a1285ceec413010d1
539, budget, budget 8, agent1, 0.027298, 0xa26a1fcac3f472207609919cf97fb3ecd6a64915c785bd2a87a09789a025d128
540, budget, budget 8, agent1, 0.019836, 0x3b933780300c59b61f007bca1689ae2b7117c8bcf6a2a828934af1735603e890
541, budget, budget 8, agent1, 0.021208, 0x77b0a689f32c2838e74a2168f465b74c57e1763a68d3e87c3afb18245b56473d
542, budget, budget 8, agent1, 0.013961, 0x67436a5713934001c44a7ec79898bd008ea3c3b733084e57e21d50e99465ecaf
543, budget, budget 8, agent1, 0.023346, 0xb6079e3da64ccda3dee4bab7d72d9cda2c49b82bea1f960d314e2ddc1209a8f0
544, budget, budget 8, agent1, 0.025452, 0x0612754c82d74878fd71915c9b5b269f8e841fff01bbec92b6512431e453e8a1
545, budget, budget 8, agent1, 0.010639, 0x331f6cad4d7a5debdaf2182fa0f8c40e877ddadb029a1320ec88e83a18b66f6f
546, budget, budget 8, agent1, 0.011051, 0x939f450acb9dc7daa1dea641f57cb5e295d98ae84a439f32b3bd1e5f1308eb6f
547, budget, budget 8, agent1, 0.012246, 0x690e605e5ce757f44ed40380674d56d89b9e9945170056f840ad391ef21fed66
548, budget, budget 8, agent1, 0.013410, 0x1d2da019f016ff41530d732bcd418b76a1aabf7482ca21017a3364862f3650c6
549, budget, budget 8, agent1, 0.017188, 0x6288acc1ddfe96e07f4feb6ce88a527dd4a9389d70cc7c712298e2dec498115b
550, budget, budget 8, agent1, 0.022881, 0x5de57f72f7f468deac1754bd4d93f786d36f035a7984311ccb96ae57befd9255
551, budget, budget 8, agent1, 0.025824, 0xe3c228cdc9723eb5d26b6b5ecfe6cc5457ae6e83e5e57d2e568ceefdda91b29a
552, budget, budget 8, agent1, 0.011840, 0xd1a02bb9904abfc293af98b4ea19d9e121cdad77b6d45ada24414c240b02a173
553, budget, budget 8, agent1, 0.028695, 0x3c5c49c508376035989245c0d377b9351b138fc918e5085d4ac87c837906a6a1
554, budget, budget 8, agent1, 0.028439, 0x7a7113c1ef0c44e15fae2427897c7d4bc2d59c7dec1cfe773aab064daf9b4eae
555, budget, budget 8, agent1, 0.022654, 0x4e18fe56ab88e4ba297ed1f8a0290a616d9e2611e10225ce478ff123df2b0c72
556, budget, budget 8, agent1, 0.029920, 0x2b03e7a77d3cfafa992d77043b240865082374e8f779d9327ed0567114ef800e
558, budget, budget 8, agent1, 0.027415, 0x1e082bbf4392b959f4afdbcee0b8521bc8658ebe972e23bb4c636932453880fb
559, budget, budget 8, agent1, 0.018639, 0x93ecddba95ed77fc39bf57e503d3830197737613d2cb893b2c935bbabb233ed8
560, budget, budget 8, agent1, 0.014317, 0xef137227607a2ed8ec07b2ce6ccc72b5119bd005090cef4aa42ea1b5f8a1c40a
561, budget, budget 8, agent1, 0.028361, 0xa00cdb755034d79eb614016e26c7084046befc80576cfbaf3ef6b090b141e31a
562, budget, budget 8, agent1, 0.022968, 0x684ee2731655de58d12f7043f8a7462bfa3cdaf332d29ae92cc6c717592f131e
563, budget, budget 8, agent1, 0.026988, 0xfd3c4fffa61a390da219e3268c2ba4302c5256ec59a5e3ca4bb5017d7d48de12
564, budget, budget 8, agent1, 0.013034, 0x6ab23f5031d45ee8db183c0edf9782235f8b5bc4218883a16cd1fca62c634756
565, budget, budget 8, agent1, 0.013711, 0x6cf06e30b7134a62f644f6e200c207517c4213457ddf83e353393e399b0c82c6
566, budget, budget 8, agent1, 0.010658, 0x64c6de53eaffd245e359d59d01b25dcb0d3fd9de940cab3a7519b12ed16abb40
567, budget, budget 8, agent1, 0.023355, 0xbb853cdf7a6d06c41870140984c867d257fccf42919810e04d7205441b32a254
568, budget, budget 8, agent1, 0.026842, 0x91da9132b0bf87a0058a359339f9b143cf2fed95e221739327a14fa3cb4a332c
569, budget, budget 8, agent1, 0.019911, 0x3c7a9cae5b0830ce7fda10c4b257a2314cfebd8caec38dc4bea1586e7b7ede6d
570, budget, budget 8, agent1, 0.010463, 0x9ffa27b400fb28979870a308c89df012039b29ad08af445ef53b7c20d65d4a3e
571, budget, budget 8, agent1, 0.028466, 0x785c083793bf63791ada63db92eb713debfbe92fa7b4c1167bbe4bf9f54e89cf
572, budget, budget 8, agent1, 0.029984, 0x9c29e4bbcfe42da93fe99556941b92ba3172e3206e280e9e9db378c206a11382
573, budget, budget 8, agent1, 0.013873, 0x570943ee78a6138b0788c1b3ff620ce8c18e92bc51ab0151c5d4bf2de94dba57
574, budget, budget 8, agent1, 0.012307, 0xcf12bfd74d092d524e99c50146c1b82fe6cd9aead301e516de1b23dbc08e9791
575, budget, budget 8, agent1, 0.011173, 0x7dfc869e5431dbc475ff294f0b37f6376283c88110549bc51bc40e943c6ea3a4
576, budget, budget 8, agent1, 0.013306, 0xe1b4a8956efae8efe474b7b257e966567848a18b1c36c99260e6c863643c5b6a
577, budget, budget 8, agent1, 0.024949, 0x21356d47f9b3ac0d2fca7ca4cd1aa745e908ab5ba5c700be43d761efa4ab91ca
578, budget, budget 8, agent1, 0.010647, 0x67b9075513f41d7d701864828e187dae9659b09219a74553b346199a998b916d
579, budget, budget 8, agent1, 0.027836, 0x9f8b714f7caa17d4a070ccca4e40163cad3f666b995e08fdf6819a9a3fa6cfe1
580, budget, budget 8, agent1, 0.027469, 0x14c9936d4c4d4af00c5dcc15a3181344874aaa07a116b12ffe930afc454a859a
581, budget, budget 8, agent1, 0.012896, 0xdff7649878eb61287f5751f0c7613ee887e8af545c9a53c2ca3ea45b65a4489a
582, budget, budget 8, agent1, 0.011345, 0x410fd99931014e2e9e97f24d52ae2fe20561dd876603fb1f6fb3cd5e503a29f1
583, budget, budget 8, agent1, 0.021829, 0x4f326ec162947a5f8b9f25f058fb035c574e43d9f93c98b23f824f908d94adad
584, budget, budget 8, agent1, 0.020698, 0xe95a9668915e04e5d33d52292e0dfa51ee9f88ebefe1b2821a23d52efe5d9285
585, budget, budget 8, agent1, 0.014511, 0x1ca517235b95d5c8486045c1d96a222d46ae3c5ca2a400883d4791a1dbad8d19
586, budget, budget 8, agent1, 0.022001, 0x92df9d36effff47aea03c1f356e7b57225ab8487dcbaed3838e05f3d16401568
587, budget, budget 8, agent1, 0.016949, 0x6c7a014cdeb62c91dc4f602798c42ddbfe03a39ea1313e1654f5c354f6510a18
588, budget, budget 8, agent1, 0.015790, 0x68f476377fff3459141191a7986278c56734b640a92c30ad80e511bc785c9814
589, budget, budget 8, agent1, 0.025820, 0xe63853d84c8dda2c76f2f1303cd67d27407272c8a42a273437fe1a5a71b4961a
590, budget, budget 8, agent1, 0.028677, 0xd587e3084065f6a2774e9bcf91c253485f05e0a791dd153bfe8dd1163e2514da
591, budget, budget 8, agent1, 0.029491, 0xe6f65a87560f7fc97447eb0fa43a5390d8034ec5bc7027422b7415761efcbf23
592, budget, budget 8, agent1, 0.014180, 0x2c6fb0059ddb54327eca32c31478ed2db85ee2273e049a0230efdccf55bc0897
593, budget, budget 8, agent1, 0.019596, 0x8a9429225b45b5540326986a580254aa17ba672f8b7319a52240a96b377586f5
594, budget, budget 8, agent1, 0.029228, 0x8144777325cdbf6c4df8f4dcb21c8d791b8dfc7e4d6f2508f56b0096ce7803c1
595, budget, budget 8, agent1, 0.013864, 0x03cd7675ae2bb34452451b2f4b7a89219700952caa5269168eb02e213632665b
596, budget, budget 8, agent1, 0.017512, 0x35644b681d1d40f807c5c07ea64d93852af4dce3842b5ee4fb8d4b43306c68db
597, budget, budget 8, agent1, 0.023868, 0xaf520a074261129270f55e71643bbd61784799d448e2f950066f2effcdca2e8c
598, budget, budget 8, agent1, 0.015885, 0x76ceede207386e3845761b85262aa72ec25d81e439cff38f837c2cc20b6e0965
599, budget, budget 8, agent1, 0.015673, 0xa21b30330178e6f7e3453cea639736481f304e35d99e4354b602a59e0e09deb4
600, budget, budget 8, agent1, 0.022217, 0x8bc21160cc74daa5c5b3f7394acb4d693baa98047828350b3ddee5ddcc69b080
601, budget, budget 8, agent1, 0.015450, 0x8c6c7730e6431353ccfe911f89ebda9dbe6c92da0352ad3c708cfcb905e05466
602, budget, budget 8, agent1, 0.029048, 0xf571b245f7b62161d072322f7670da00179f64956299fbfb0f5cd8675e56a127
603, budget, budget 8, agent1, 0.012897, 0xf098fe3cfb359a86b6ee45038c2675b8fa8c71944de46d786639fdfcee5982d6
604, budget, budget 8, agent1, 0.019365, 0xe92994dd4a1d1897ddb40067f5ff91c21e04b4eaed1d52444d4cbb9b797b8a9b
605, budget, budget 8, agent1, 0.012464, 0x40797f277e51e4d5e090cf6bfb710345d84766305f3efcf4842671e49d4f23b4
606, budget, budget 8, agent1, 0.029034, 0x3cdda4cbced9c9280ade636ebe12fc9dbc661c3abe67a2dcc2da6168bb196c0a
607, budget, budget 8, agent1, 0.020156, 0xc19f88bfe77447c7b36b6989f39f26ce76f8bba396daedc619c07da4702d94e0
609, budget, budget 8, agent1, 0.022573, 0x736ecec12d4c279982b9da65e5c5d069bb1e905cd508af97ecd3395c733ebf20
610, budget, budget 8, agent1, 0.012037, 0xc1c1c95589c79e9b3c537625ccac5b2ef538f4a704f60fe375d8ec8f20803c57
611, budget, budget 8, agent1, 0.015702, 0x582b57ec7d8a4dfcd72a58062fa2fd136e4881b534a8d24f26ff3b8884305813
612, budget, budget 8, agent1, 0.020781, 0xb6b7db4781214ae9071f0df81b065d5b1061ac4059977ccae549589522c25189
613, budget, budget 8, agent1, 0.010366, 0xd799ef1c5143c69c507a58f7ed9e1e5dd0f7b53a1aa0be3647a7948a4140e805
614, budget, budget 8, agent1, 0.029675, 0xf5c17c8ca3851f76af43696efbcc79bd85e9e70adc4c41debc770d9eee322638
615, budget, budget 8, agent1, 0.012180, 0x3961c01f9f46f4549a101e26ae1c22ef4d8e8676be96c54e8ff006108b232382
616, budget, budget 8, agent1, 0.029194, 0xda82529a65f77110b7b5e2374b6b6ae6b51753899eae9e4bb6ac5155acd1824c
617, budget, budget 8, agent1, 0.026224, 0xc85cc589480a97b0069a2603a6aab8b7371dad7d841661abdef80574d9321202
618, budget, budget 8, agent1, 0.014502, 0xeb1394e5f7f4b6f046e8636d4014e44036ca985326f2ff00bac533ad685178b0
619, budget, budget 8, agent1, 0.029606, 0x0dd1cabdcd34b4f665f962877ee20fabc24ce8d7d1a01c4273d6dfbbda9ba068
620, budget, budget 8, agent1, 0.019702, 0x9b9ca88fb292c5aaca96cf217a6f2cb0557dfdce75da605cdd973af19df3d729
621, budget, budget 8, agent1, 0.026883, 0x30b639f4b0ba0a587545d51faefadff8fae061ea3cce2c7629befc39eed90048
622, budget, budget 8, agent1, 0.016697, 0x8360d34be98d86425e44cfdaae5d085f1abc46d1336deb08f131030b0423ed42
623, budget, budget 8, agent1, 0.013452, 0xf0241f5106a58c425b0a57fbbcc7705978bd9dde74e074e968ea746e74f59b16
624, budget, budget 8, agent1, 0.018335, 0x71c6ed825688279b7dd2c5f8310bb27d17bd66b60033ba7ee988698ab22adef0
625, budget, budget 8, agent1, 0.018669, 0xb78a69681dd4d7701b560c77635e0d22ec8642507d566362f63d5998c241002a
626, budget, budget 8, agent1, 0.027779, 0xb4088bd453a0600faae84dcf825573e91e1ac76f160aefdf43d513ddef271d35
627, budget, budget 8, agent1, 0.021923, 0x695ee9bb3dea7c182ca1d66d8f796fe9df032eb1719f3eccdd69cf1813fc5bb2
628, budget, budget 8, agent1, 0.025399, 0xc84cbb9d3018668c1798738612d5f28ae1b8bc1f47275d00db7a2a6753ff28e2
630, budget, budget 9, agent2, 0.022295, 0x4e53679b1cf4aa3a64ca55bc074ca935937b45f77f74d2d98c86d4ed0cbf6d1d
631, budget, budget 9, agent2, 0.013366, 0x024fad2767fb39b1260060b604629d20802bcd7bdc617bbabf62ec6800f1c318
632, budget, budget 9, agent2, 0.012434, 0x0641ce64e061dc5247c95dc7a5042bee8e27c83c4c399b450ea194550669ac84
633, budget, budget 9, agent2, 0.015989, 0xb159cd251dd0c63f9763c06317867f7034d8a8055a507fbbcb73db7d226c2181
634, budget, budget 9, agent2, 0.023770, 0x95fe8dd5935501d8680a3d063d0927a868806c7f0022b1a2fbbf3aed2937b560
635, budget, budget 9, agent2, 0.010879, 0xcd07c8ea3a1e5d8b666a3c155f8c6e9662d85f3c3468d229660b5a36f098e7e0
636, budget, budget 9, agent2, 0.010371, 0x14afc9db2546e25b9e746e1d996066d7cbac2404dcc4c4d6bbb02200560bd53a
637, budget, budget 9, agent2, 0.012779, 0x5807062380d7e9350e515c83e0f16cccf456ac95eaa296ee2a377855f109bf55
638, budget, budget 9, agent2, 0.020673, 0x25d93e4a8269936bace9d11df81273b7ebb7f2e1bb2707168af196d0783ad907
639, budget, budget 9, agent2, 0.019166, 0x20c0fdf9648de40a18ff4896e4062e322122faef0436cf64d0247b06822b9b7c
640, budget, budget 9, agent2, 0.021290, 0x396ce18103f71a3971f6b3bdd96c2c4727018e03ae8c5530f54dafddee65a14e
641, budget, budget 9, agent2, 0.010898, 0x9206b78047d2d0e28fd54f81b8f82d3ed3a592a216327548cd63177346dd5efe
642, budget, budget 9, agent2, 0.019427, 0xca41d9a18cdf7a4fb0588434ac1e16fa91f554adc791d368ca66e4e4bae17278
643, budget, budget 9, agent2, 0.014767, 0x763e5d88b8dfec10747493a5b8874294ace4b899d57735c6f09b93a4a7dd05eb
644, budget, budget 9, agent2, 0.010605, 0x9f9630544df5d7485b9b74ea1896e3cc596bb2a226d6f28c357ce9d4dadad1e8
645, budget, budget 9, agent2, 0.022176, 0x53512d4f6c4990f565dd9d7f9079254bdbd6705a532eacaa325980285040864f
646, budget, budget 9, agent2, 0.014326, 0x331cba6810c11b3a6e4f3847090c48e879f3ec81f51d5726b0da11b19c1b71ec
647, budget, budget 9, agent2, 0.010118, 0x59c4b32cd407bc0864eaa0e751fee18b6f336f341dec5f1bfa8449182daed2b8
648, budget, budget 9, agent2, 0.012486, 0x0745c55604f0dafb6f4f72b1f71f88c91481bba8db703c7afbe053281ff85e1e
649, budget, budget 9, agent2, 0.023269, 0x4a3cd8dadd12e7241a68d181da65087415d16bd2369838372905b2281e944fff
650, budget, budget 9, agent2, 0.011498, 0x10b9a2bea8de1b32f416b1f3fe3231cd6ae4da9b781fd651e43b2b82c6aa7655
651, budget, budget 9, agent2, 0.021517, 0xc88dc3c24f54517cd2f8bea00b5e56155e29b584a51d8b60bd26d6072fcf6058
652, budget, budget 9, agent2, 0.018053, 0xcc18114da6b9bac4dc5fdefc46233d419286772da6fdc2d1cc5d6babfa703cc5
653, budget, budget 9, agent2, 0.012742, 0x07c6d21ceec93b09a745be10ab7704ec5939489c8e78cd3651b985c7198e7777
654, budget, budget 9, agent2, 0.015261, 0xb1ae0fe34d97a38e2fafd9c0acaaf3288f6d5e30ef2411c3708a2522e11ddacd
655, budget, budget 9, agent2, 0.015361, 0x8ebec751f6f0c70338b968edfa0ab70eab2d3e7779e63649e052811670b74e65
656, budget, budget 9, agent2, 0.020199, 0x724ce1aae78aac8e8f8113e90a59bde3a876dbd8d3b98026e17be13e0f46ec82
657, budget, budget 9, agent2, 0.020072, 0x117dcdbb5ea0a234f71d5e051b0b07e5710049221c75837e65ccddb430ba9fdd
658, budget, budget 9, agent2, 0.021238, 0xa16e62d1740343f58a35e5dd427a47aa56125ed0d22de369d3493614d094f7de
659, budget, budget 9, agent2, 0.012184, 0x9161610ec864860c47fad3f359302330d5cc3deb2773f2841fa6c5bb5300d4a0
660, budget, budget 9, agent2, 0.017645, 0xcc49e2f7cc2f23832e68d7a08c1a19bb4b1dea4cc6196f288222b3f3c60ec5ad
661, budget, budget 9, agent2, 0.022234, 0x577057f35da6cb1dec29a4acb49835222232f3960f0c4b6aa5b57477e38f41ae
662, budget, budget 9, agent2, 0.015188, 0x7d04646a41a2a69775efcbb4d0fddb8eb0a370fcacc464c9766732e6e0b6d438
663, budget, budget 9, agent2, 0.011811, 0xf339dc9386ed359b4b74c06ed87565ba2d95cdb70ba3765d0c29b6b5cc024cf4
664, budget, budget 9, agent2, 0.019790, 0x0bd0e77412c32bb22c9e9c5e1e2da8a1fcd80813cdb020a69a669b933cf04272
665, budget, budget 9, agent2, 0.012499, 0x983229a33b8c4bbbc81c26efed3be002e4b3d11ea360ac2c9910e5fdc6edffb1
666, budget, budget 9, agent2, 0.023368, 0x3b2f6c5db2aecc9bb6068d8fab30d216d6106a8459dd24f1c0357d904d9a20bd
667, budget, budget 9, agent2, 0.022848, 0x54bc3549029d930ba30c2444aa558ac4fcacb39a7c504655f20966caca5fd321
668, budget, budget 9, agent2, 0.014008, 0x0b3f1a4aa19ab694e2670988f1786fdd11b8f767adc02e28183d1bf1bb5315c9
669, budget, budget 9, agent2, 0.010921, 0xc5d7f977d46a5ff382f85d7c98e2bb8a04184925c21124b7a9d87a23b4d37116
670, budget, budget 9, agent2, 0.013221, 0xef244ce1cf3fd1ed7b5e935e6ea7ee14571cc167e8f6e745cd06712729c902bc
671, budget, budget 9, agent2, 0.014373, 0x4fb5689cce13891756a5b40185bac331209dc17ed389a53b799bf3aade047abe
672, budget, budget 9, agent2, 0.015854, 0xaddc8a9dcb3268102717e5f884a0b5f45c887dc120184db4e20facc12422c90b
673, budget, budget 9, agent2, 0.011879, 0xaaf18c68998cdaef7b75e7973afbb8a1b394122b8c9776634ba63b93d8cadf47
674, budget, budget 9, agent2, 0.019084, 0x0129108765ee7e8c832dcfb3e2a4576f61e73f5ed157c46c0ecca9c39963bceb
675, budget, budget 9, agent2, 0.016901, 0xb5a13983c83b6fc87776ef1bdab6205759c08c3fc092c00a5c9992bfa5cf7bab
676, budget, budget 9, agent2, 0.024074, 0x60f2e6e4e64315ecfd17bd1c488031a84f27604730d8c19e695ea181930b8297
677, budget, budget 9, agent2, 0.013712, 0xa86a4ab5348e1455e1e27b8000ac74ace0e3bca08aeb775fba2391993b6e0e1d
678, budget, budget 9, agent2, 0.020502, 0x16ac59d76febb7d83a0af6830b9753d55ce4a948ef1e7a59384493fadcec5595
679, budget, budget 9, agent2, 0.014299, 0x635f4421f1736583767612b40cdcdf7325a7363fb3aaf4a159e1dcb79059ecde
681, budget, budget 9, agent2, 0.020624, 0xd3a41fa00701fa5af197a94a16ccca5bcd923b9c8695532515a90ce130565abf
682, budget, budget 9, agent2, 0.016715, 0xf1f0f6b120a3c01861bbd28dc763735e52d4733401ba3a4d5e9d927bc7efd168
683, budget, budget 9, agent2, 0.011200, 0x909d0f376f84e8b13ec67d088b490766b17ec6e0e5a3aab00aeaff6faaeda9b5
684, budget, budget 9, agent2, 0.012702, 0xa06c46109446015631447aa5f7c2533f4e7c44f88b93b7b4f2b378c655cd7ea2
685, budget, budget 9, agent2, 0.013679, 0xd969afbcf87e311b89baf1de853d7f461339b1167c8e00d973878ae2199114e8
686, budget, budget 9, agent2, 0.021185, 0x86d044c7e708108b48cd39b943c405d9516b585ebf51c3433273941a298390b5
687, budget, budget 9, agent2, 0.010805, 0x36ede07c67a7d847c70ce46d08c62bd17eb45476cfe799c935dc73e99ae28f5d
688, budget, budget 9, agent2, 0.018215, 0xbc31757fc347585f5267a89cdcfcb0a3e551150f5b7ee9c9ac9e6a3d73249dfc
689, budget, budget 9, agent2, 0.022916, 0x2f2eeb1ca27902bfa152bf3ce10d918aa7480730c320dcbdc1e3a99b7005621b
690, budget, budget 9, agent2, 0.023679, 0x5452bd55ecfd2e7ac283355696ef7eca3f88a4a9d9d3441cd506ecbc6831db1f
691, budget, budget 9, agent2, 0.024902, 0x7b5e33e65fbef628cf79a24131fc7e30c53f82b7cbb77f6072c3b12562217e53
692, budget, budget 9, agent2, 0.024018, 0xebc15e447266d17df7277055d706ba160d8acadaa979c2d6c3c403b3242c9004
693, budget, budget 9, agent2, 0.019239, 0xa3f24d2bb393ba78c08cef8b253be0ed9600d8ed1ccee89e796b2bc2430736ee
694, budget, budget 9, agent2, 0.013373, 0x9cffff93c98ac20c6b2687b8dae7262f9c602bf13cc8b5d0f45cc898a2dac8b0
695, budget, budget 9, agent2, 0.022317, 0xac65a5755e9692986fbad6ba01f37133b4f36bff34339a588d559bb04ca69433
696, budget, budget 9, agent2, 0.018611, 0xafff85662d84aa4f4e515217c612c8da4bf87ff733f01f266280352af0a70c33
697, budget, budget 9, agent2, 0.016768, 0xbc636a6a6f7eaa962a39636d96478678ccf5bbd52c031571b7188cf52ff39e30
698, budget, budget 9, agent2, 0.022808, 0x4685cbbcca89c2f377c0a2eecf016479a289d3e2b1b112487b1401e00fcca4f8
699, budget, budget 9, agent2, 0.023203, 0xa47294c47fe324ebb87881ef99cbe17e55ee0bcd8def8e7fee87ee7d043d46f2
700, budget, budget 9, agent2, 0.024541, 0xc448cab9a52125688f304f664dfc7916f19257391bb51d9c0c411ab36aa0b569
701, budget, budget 9, agent2, 0.018956, 0x8e9ca422114d4be613e74d6ab5b6b9ce80e6ff777ce317d015a77b3a7a7090ba
702, budget, budget 9, agent2, 0.014782, 0x67fd7afd3cd450371fc8983365d8699e8025e36bb6daa9c2299dec8a2c701ed3
703, budget, budget 9, agent2, 0.023565, 0xb8e37649c23f3b6b2004689d870e48bf0492f830b8d5a3c2bac151d543d34936
704, budget, budget 9, agent2, 0.020121, 0x7782e3110b8357a5bceca03e848ceb37595f43ab24a19241a2010beb67ca254f
705, budget, budget 9, agent2, 0.012649, 0x7a9e5897790fae0f63d88b96ac5f429bbcdfae4fbc63958bb110a64e1b5cf886
706, budget, budget 9, agent2, 0.023253, 0xf5c186c839e3f4c16a34871f929cbba1ca57179afeaae7ad9458dd7d06427799
707, budget, budget 9, agent2, 0.024432, 0xab9a321f5076a4c8fac31d6c616633c9121b573f83cbdd7855bd9dbd432eba1c
708, budget, budget 9, agent2, 0.020705, 0xf1062cb945ca040b1b8b09c4007d1820747b3b6e68f2a0645d8f42803942da21
709, budget, budget 9, agent2, 0.010500, 0x57f408b6413fe9cb8ac162cdb349f5637b1a6ef23016d53ac140b2400c47c1b6
710, budget, budget 9, agent2, 0.015366, 0x146528222b948b03a5d9b96e76bde93ce64a19812726c6d4d2fbd7caad300487
711, budget, budget 9, agent2, 0.024424, 0xf5bc51bee19c3bb46d37e1d77b3f964d249c06331ad4048a1aa66ca0bb1cd844
712, budget, budget 9, agent2, 0.018271, 0x7b52345b4018452a266283749706eebe7079bcaffdd1861ef9fc6c727047eeb3
713, budget, budget 9, agent2, 0.012611, 0x1821a260001bba6809c1c5c1fe8b1ce4381603745800fe3d3f4795be53875806
714, budget, budget 9, agent2, 0.015752, 0x67fabc6a150ac6416ea5db238933428ccdb2e20adbcfc85ae2b8f7838845a032
715, budget, budget 9, agent2, 0.022478, 0xeecd214763de1764e6c002e243ff0cb33444b0a6f50327acd3a8253e959e02cd
716, budget, budget 9, agent2, 0.019857, 0x56ce4c3103d9c68e2e21974f7cd9de0d881e9b40b100d5253d735d5a511883fa
717, budget, budget 9, agent2, 0.023245, 0xf50d0dd4fe94491e959ec4b58995174cf4b42da04b043bee8cda49fc109c5df1
718, budget, budget 9, agent2, 0.014117, 0xa461f346527b769915948c904bcec8826efc9bc2feac809e423c7c462a7c99b3
719, budget, budget 9, agent2, 0.019650, 0x9dd1100409742137bb3f0f9a2fd90754e7c7cf290a767695264a9020ce9f2096
720, budget, budget 9, agent2, 0.016900, 0x9074f0ba92e6a5d4c84d04e2b533e82e2e868bec9441486e0a7a2a2c8cf1bd23
721, budget, budget 9, agent2, 0.014371, 0x0d9652b138d402ff827d51aa06ee1a07e27268db1420e0f66576b03b7ad8ccd9
722, budget, budget 9, agent2, 0.014375, 0x39ffe0804a8c5d5186c17625e8d80f2d1a0dbabefdeb5fa6bd1d6f2a9aa602f1
723, budget, budget 9, agent2, 0.016616, 0xe8eadd456d09de7fff1671f9c62dfcb910874e7ab2557814d808def7f5c88e0a
724, budget, budget 9, agent2, 0.014828, 0x2eb6c8d34ef447ada4f6459fa9b72fb8cfeb98efac61085c1c731e71790a49bc
725, budget, budget 9, agent2, 0.016583, 0xf8390ad859f504bf30e4b016397f59567469d916dd585f06a58bc97aef459a05
726, budget, budget 9, agent2, 0.024057, 0xb812afe45d0e657b8287ecaea7f957654c1db348325eacaca8a23fc65d0ae93b
727, budget, budget 9, agent2, 0.018033, 0x7640346c2b80e5754448b116e86727a3a9bf39911b817d4ca9a6389a075ae63f
728, budget, budget 9, agent2, 0.011384, 0x2f9cd4a17d3fbed6871634c29498223a8b2d70a39872bc6e99e2005d60203553
729, budget, budget 9, agent2, 0.023994, 0x43227bdf5ef1ce01b930b1ee7584de5df21b23ff52d42ad2b7e9559f2381d880
730, budget, budget 9, agent2, 0.014608, 0xf6373c0ac807e0b930940905f3db0796d0022ffa0a12e4ede7b2aeb241c61314
732, budget, budget 9, agent2, 0.012045, 0x16d3742dae2c361dcc0652d1a216ed472c90b59b4bdbceb57c64294593ff3b06
733, budget, budget 9, agent2, 0.019639, 0x8ad5da1131d8b07b8cd464926b7e5551bfd46ce026e3e69863eb8b28d2da1d6c
734, budget, budget 9, agent2, 0.013813, 0xba95cd8b91349c479595287084a26fe29b76b1107ccf434883368bd539bef2d0
735, budget, budget 9, agent2, 0.010378, 0x3660298bcd024db7f8dee7b1584d075f7821131f849d30ac3f18cd0aa50ef3a2
736, budget, budget 9, agent2, 0.021161, 0xcd681633c63e116a55578119c7d2f246916eb2f1b8f2ad3389b799c088086b7b
737, budget, budget 9, agent2, 0.024149, 0x9224e362d56012d3d7462f227ea6542cff4455ac69d8903e82e0b796e7cc183e
738, budget, budget 9, agent2, 0.022348, 0xb663a25244726499341b37f0bb037e7f9265cf8a4c8845e21317f02e979123c8
739, budget, budget 9, agent2, 0.019910, 0x78efb4ad62c750be8648d37982d445a98ff9906ef63d5e20feff9e0efa043985
740, budget, budget 9, agent2, 0.013999, 0x2c805304dac7cef567a09430b033c6f20fda9c3cfcb246466553204f05f49268
741, budget, budget 9, agent2, 0.016359, 0x6910d2372cb214b1582b1dac5cd5cb37ed95c1749ab743553695aacc1d597a00
742, budget, budget 9, agent2, 0.023599, 0x52086ed70cab2dc2b6c4af812c303231adacafef6fc3a2ce1bc53cec742fb0d8
743, budget, budget 9, agent2, 0.023551, 0xaac0f7038b0e587723326920b11e1bf119100cc8a8115c8ddbc05ba46033cc98
744, budget, budget 9, agent2, 0.011756, 0x775c1922d7a8846ecd8378d245edc5006a094cbe37bfcbc27864cb0098915fbc
745, budget, budget 9, agent2, 0.023752, 0x9c6d4a2a511299b33530d31250f4311f9fae684c4f84cd8cb9da629d6d012fdf
746, budget, budget 9, agent2, 0.020988, 0xcf13241dad2f15dba8a218f1b9535b564bd2eeac47493276fd5e01dc2d26cdb5
747, budget, budget 9, agent2, 0.020432, 0x1872950de875af0d5fe1628c381c51a2ac15251fcd36945a5efa7d638ffd6a2c
748, budget, budget 9, agent2, 0.019847, 0xd51bcc6ffa1a9f703a62bff7b16fea4e48cc73176637400bf7a61309cf00242e
749, budget, budget 9, agent2, 0.014107, 0x41608b32aa4cb66608b46620b07f5410fdf2d5aafb1c87654fbac31c9087c1fe
750, budget, budget 9, agent2, 0.013030, 0xef54f789d35017cc63e26c172758226ab0da80130727c2d9d3c17f7f0467fe96
751, budget, budget 9, agent2, 0.014235, 0x8a0ab1541019e88feea50e81233bb96e34c5b98ac6684dd9d920a470710bb994
752, budget, budget 9, agent2, 0.010598, 0xd2c51647a0114dc42c9e356ba3fecde6b741145144cd3f83d1bee71ec9f5b2b1
753, budget, budget 9, agent2, 0.019713, 0xcdca6614a68d7c53fcfbb34033781b6ee82998ac48483b83c9b43de0795e79eb
754, budget, budget 9, agent2, 0.019346, 0x3fe6f5961d9f18305976acae61cff4b63e0372f5fd66039d617e116dd9af9347
755, budget, budget 9, agent2, 0.021677, 0x9f144546fd0ff5bbc846f7f09f529b49ae932823e3d533b5ca087c38a4e064c8
756, budget, budget 9, agent2, 0.019591, 0xf8089aecf71e754419255b93babea576286072d69c2f720b600a992cfd221c54
757, budget, budget 9, agent2, 0.020128, 0xb3f09864d6ee6a20a29996af7e2b41e7955cfb31bfcd51363e6747b64d1222ea
758, budget, budget 9, agent2, 0.014848, 0x8c174e185480b90b557bf0b60020f31935b411bd4ef8c8dff62dd34f95f90e66
759, budget, budget 9, agent2, 0.012981, 0x13b4a8c0dce1c8f442f931363fe9e1eee1bfd5cdb02569da308881ce465dea77
760, budget, budget 9, agent2, 0.011923, 0x39b7321b1b693ccc1b6a48b5da09c1f64474903b109794073a57089bc1f2aaeb
761, budget, budget 9, agent2, 0.011597, 0x0eed6233757e346d8b10135009a494a3d73fd1a7f73a1a75ea527bf46108ab18
762, budget, budget 9, agent2, 0.015650, 0x6f6dd0352973183f33835808471093d09f6ce3ba6f64bd152f9a03a15eff2799
763, budget, budget 9, agent2, 0.019547, 0x65b9a17364d95517a2220913e430726c1969a9123f445c04e8e48c506f48fd99
764, budget, budget 9, agent2, 0.016896, 0x1daa55d7a43cee02b0a12fc7676c3d3f638f1c5076bacbbcf4ab3be74ee50e67
765, budget, budget 9, agent2, 0.018203, 0xcc01344c52381a47a4004bc26f0130b5fa0d8217b78624ead2f286bfc154d35a
766, budget, budget 9, agent2, 0.018321, 0xb092661204a3f247a32d1ba2e9f348dd7730285dd96dbf9499b5031b82185a2b
767, budget, budget 9, agent2, 0.010387, 0x20bb98dae6fd56bd13089de8f0a4a66f8c33924573f717f7371e3bd0c8d8f918
768, budget, budget 9, agent2, 0.016322, 0xd4817761f53575af28b5764649f1cc339fb2f6c2fefa33f1c97fa2d010366ad5
769, budget, budget 9, agent2, 0.016286, 0x89a7b9c6ff3cd3cb3d43ef3db7642f4dd62368d5038daf8b0a3aa170397300cd
770, budget, budget 9, agent2, 0.023116, 0x9e6e30f1b94398f632d54d3a799197c336c32a232a1a4b293234800e6cfcf9e8
771, budget, budget 9, agent2, 0.023361, 0xa48b6275059324be66f14025f91abbfcffc99fcf20787536b1af5668c70a6cb3
772, budget, budget 9, agent2, 0.013499, 0xb598b42d4570be94496f3cb2b2b5ea403641fd54f65baff3feedd6acfe3018bf
773, budget, budget 9, agent2, 0.011257, 0x009a7074a2b7de6d4d8bed4beba495d4dd02ad514510e16bb69567bc4c382a11
774, budget, budget 9, agent2, 0.016520, 0x7e42a24ab6197b65199fc9cbd2c86fdc32bc72aee0e4493bb85cc18a37b23e46
775, budget, budget 9, agent2, 0.017565, 0x921f2aede7285d91d165088ce479354f85ea6256ffa83b7b189b8d77224d4ab9
776, budget, budget 9, agent2, 0.017758, 0x501fc229dd77175c62737b8283d8f72d846a77477996d0dfcea2f204a0d81f78
777, budget, budget 9, agent2, 0.019427, 0x8f11ee772687cd4fc130d166d3ef2bd7926fd8eb38035c295caffcff7d9a9b58
778, budget, budget 9, agent2, 0.010736, 0x8045bd92ddab671bfa66efc76e12115964ced916181fe8bda2622fe6694a72e7
779, budget, budget 9, agent2, 0.013519, 0x93fc52b45f95392c0d1fd2e0656a535c3f4edc7a3fd19efc07bd154d02a3e66b
780, budget, budget 9, agent2, 0.010164, 0xa1a5121afe61c20e9d1e970004ba6b8042dfb07596892551b4529571a5ec28c9
781, budget, budget 9, agent2, 0.010318, 0x679e784a17f597ff7ecf5646fa5aa93aa529985df50cec6b781f6a17a8d73fb2
783, budget, budget 9, agent2, 0.014434, 0xe4d7e88b9f07d205c04ff769cf03ce692e9f548ce15f0b4637b356ecce6be882
784, budget, budget 9, agent2, 0.014975, 0x9a45cc37ea1df66539c86102014c13034907d37719c9df4aef62bfa3e4b36cca
785, budget, budget 9, agent2, 0.016628, 0xdc45a400a1f699c45c0fed02eb5e977ffe8697ccb4cbc551513ad43bb27c6093
786, budget, budget 9, agent2, 0.023206, 0x0d228ce756f66f17973420f7bc382d3e6a896ef8721101b6b222a4fb47c95fe4
787, budget, budget 9, agent2, 0.017591, 0x42ce8b2d1f75b46bf029ff0076ec832ca35c283c66a21beaaa1d7843688b2492
788, budget, budget 9, agent2, 0.016736, 0xaf87502eb19d6018ac519c079122479028fa233d48555ab38425dfebe78a3666
789, budget, budget 9, agent2, 0.023300, 0xa7b242369e3c9a3a81cd97845a91f0e7eff977865f6dc320d8d2e64050fa69a0
790, budget, budget 9, agent2, 0.023619, 0xa0386364a3098071838fe857b40b5c2b5ad168eb59cd6d1cb9da3de7b8fff376
791, budget, budget 9, agent2, 0.023870, 0x33edbbf06acecc876db5c32d344d36c2d233b17a5e71951b2167e90bd85c52f1
792, budget, budget 9, agent2, 0.012711, 0xfbc5cda731f1127d31a993212a386d48485f628453c8232c3286719437246ccd
793, budget, budget 9, agent2, 0.020642, 0xe6843bd8f0cb71ce895739dc171a8cacf8426acbe7d5db055f06fcf7bc83b024
794, budget, budget 9, agent2, 0.012167, 0x905110803d2d298e8a226f5fc2e1ef254c76f1035ab1173eba8b8e63bdef2039
795, budget, budget 9, agent2, 0.022054, 0x65a04c19ff72689fda803cee4867e052b88b237d60ef7ef1a1178ff98bf6b834
796, budget, budget 9, agent2, 0.019388, 0xd4c15cd9ebc9979f9f0d1e5205af3cdc89a83c2ba7c21b9d31c40daef964a2ec
797, budget, budget 9, agent2, 0.021366, 0x4203215e9f270f0f82ed72be7b2817895aaccc3fea3a8616a922174972998624
798, budget, budget 9, agent2, 0.010330, 0x3c5a956360cec8dae46d408e4d9f57226c52c185ed06bc3fec3a0f546b6716cc
799, budget, budget 9, agent2, 0.017912, 0x73f8c1587b3ade3f256a6ad34e87cf53981eb4e9c253d548c1bd88fc1c0aecdc
800, budget, budget 9, agent2, 0.010371, 0x3b334091a02a297f5f6cc8d6168487f66ae4df5ca9fee27bb9ce389ae57233d1
801, budget, budget 9, agent2, 0.022795, 0xcdcf297456b4b9fc03e10aba3286386f1b36f4c68a467ab111f5368323c715e1
802, budget, budget 9, agent2, 0.011237, 0x0632e1fa52475e8d9920217feef953f338ff5e68a8247edaa6644ca90d767b89
803, budget, budget 9, agent2, 0.011701, 0x6d91b6c1726f96dbbd67f5318f65f690900aa89dfdd7bb2e76d16a386294a1f3
804, budget, budget 9, agent2, 0.021325, 0x8c08d1e4ec762e33fcb3aed53b2b27024f5b26c2cc51d092bc3708cb1756bc01
805, budget, budget 9, agent2, 0.019657, 0xc8c2aac09595e5c122a7347df602460b2bb7f27f18c3485b06702f6677fa11b8
806, budget, budget 9, agent2, 0.015060, 0x6ccd3e63a83bf5fae8cd95bf91e88d77d14fa61af21a4b8e1e9a6d0cd1b99a8b
807, budget, budget 9, agent2, 0.016212, 0x3684449a961981bae53e0f9ca489a7c0eecf064ef57c8f87863dd97be28a96d9
808, budget, budget 9, agent2, 0.015037, 0x89f9036c1016e8b949eb0861ee93a8f22f0f1dce0d9bd00ed592e2891f3f1719
809, budget, budget 9, agent2, 0.016549, 0x37e8d12928622556a9d2b0eb69ac9650ae0b82726a9a3947f1ce04bce76b8af8
810, budget, budget 9, agent2, 0.022909, 0x55618f7ea248c4850faf9eb488d81457f64f4c12edfa3e1b2768d3a98f97edbf
811, budget, budget 9, agent2, 0.024187, 0x35e3f099da0324702afeb80b870ebded3238a14ca7df9daaac278f4745162b28
812, budget, budget 9, agent2, 0.015405, 0x0a15e05eaf485a9490536761dd446effed7d273fdc9458cda9298452596833ce
813, budget, budget 9, agent2, 0.013026, 0xe56dcf63fbf0ec0bf29eb1dcedd676d8536b9bd56e30c59553d92e9c75bac295
814, budget, budget 9, agent2, 0.010765, 0x100c797056df7648b4a51462b9ca62b4eb2a0faee822fb465d635b7521ad5783
815, budget, budget 9, agent2, 0.010266, 0x230b8496c2c91a0d7a3489ffbc3a46684f2e78c2ecd2cbb2ec3299b564743642
816, budget, budget 9, agent2, 0.024239, 0xa3bb6a40d2ac2cb302fb145a402db8a26c40a3d89574e3f7ad09d6cd56242d66
817, budget, budget 9, agent2, 0.023936, 0x2107ff03dd23d3b5cfa95dcb196f1473f2768fc8f5b2e86d13367bd048264808
818, budget, budget 9, agent2, 0.024882, 0xadbdf0b28a907b81c1ea2f1c848d29222cebc5dee77f3f729d01c33d41e76f03
819, budget, budget 9, agent2, 0.017348, 0x12f74da118f7d62e0de6b497802bab9368e4fb057797072c7a8e5efff25c98b7
820, budget, budget 9, agent2, 0.014525, 0xb67afd450e271879d38feea6c20d5e92d63053a3fd29d55a35d024e7e85d0f58
821, budget, budget 9, agent2, 0.016107, 0x2faa5f47bba65bcd8e3f0040e7dd8be3a30dbdec2bbd32bd4ff48a4b575c5b87
822, budget, budget 9, agent2, 0.024968, 0x6edda7b6c419912dfc1d27e4a3274156b3b667ee9ecb05408c4a7fc118b1a251
823, budget, budget 9, agent2, 0.010010, 0xedc091847b50018552baa6a9312340f7fb6d9a3c9db6bd147ae54ddef8689739
824, budget, budget 9, agent2, 0.018172, 0x3cebf12f5805fcbb28cae246ac2d06711d426ce6a81e581a0371c8e7e95a7cf7
825, budget, budget 9, agent2, 0.024046, 0x206be646df45c9f59ac5b4154d5b7af491206d85ac12da95e425a8e8b30575ae
826, budget, budget 9, agent2, 0.021085, 0x574ea63f430896f541bb6236105f2a14505afb1c30567e1113adef2e604042f6
827, budget, budget 9, agent2, 0.024531, 0x75cc8ebca4d2118a43198b6890b12c69833e1298a912fe9dc96514ed8fcf93a3
828, budget, budget 9, agent2, 0.023779, 0x6306d51e39fd8d42c03741a43bc54438a8a49e7c3867ea2415218171635024d5
829, budget, budget 9, agent2, 0.023382, 0x30eb46ac6b826796447b49743eea3b72be6c28e04cb2780537a9330640377db2
830, budget, budget 9, agent2, 0.014288, 0x6747c6bdc769551b5cc42c88c947941bebc3d1140b2b0b89454a97d41854f0dc
831, budget, budget 9, agent2, 0.013534, 0x414d255acc0f00b9cccf05c31280701c14ac9a4b06a2381920f109f26e036776
832, budget, budget 9, agent2, 0.012727, 0x77401740d217e48c6600464925e6bdfecb3729d369dab51c25d4f542d37ce662
834, budget, budget 9, agent2, 0.024801, 0x4994b811a3227900e7f10f2bd7cdaca5a4a8c6334d2e59cdd50876b5c83bf053
835, budget, budget 9, agent2, 0.023840, 0x6a2b36e0a9c599b308de0a2fd9d6887e69c9b9cb095988dde19583af3c5af7d9
836, budget, budget 9, agent2, 0.016102, 0xc398fee1529861a12cbd8de50c34ebf9f4f8722e9807dd00ff0f59fe4b249ccc
837, budget, budget 9, agent2, 0.014531, 0x71060244bf00bbe29eda703fdb9b9a2e1ffbf403e303b627af296a814e78f314
838, budget, budget 9, agent2, 0.017662, 0x96b87cec9df427d609dca2fc7a47cf05b2ea3b311c253ee65d8dd18eee819c8c
839, budget, budget 9, agent2, 0.015827, 0xe9b2bc8d5519876ca4834ad9825ea57e7868bbd8212554915e108dd6fbeae76f
840, budget, budget 9, agent2, 0.020218, 0x5863ca4ec0a9ba0c4a3ce7dd28a5e77163e2336da648702d4d968f9492840ac3
841, budget, budget 9, agent2, 0.020698, 0x3c7946715a2d7327bf75972d44f25f2739714f60b1d12d0fc5b12a20c3901d81
842, budget, budget 9, agent2, 0.022364, 0x7e106af498e6e6e113c5cbc1b9c2030bbb8cb0120c76848dc00b4b11bd10b96f
843, budget, budget 9, agent2, 0.010862, 0x0cb6a60cc2d5baaf6bd5bb52798e7fa24212a940ded81728613b6ba6f7bf2463
844, budget, budget 9, agent2, 0.011444, 0x994b11361ebdb436aa015a6a53f916eeeac0af12544e88302bb8cdc8f90ca528
845, budget, budget 9, agent2, 0.015097, 0xf2936819300ebfce01486fb83edcf003e28f46b314993f2d3280876d5295cc5b
846, budget, budget 9, agent2, 0.011624, 0x768b33078665a57383d7e9226b4717043f5c538bf17c948680874c06cc06c2c3
847, budget, budget 9, agent2, 0.021140, 0x1c4bb57b43948cafc5e3072fd5f2d9bac7b3089c23e40add40d1d876a180dde9
848, budget, budget 9, agent2, 0.010713, 0xc819b6104a6833c96d20c706bc420c5f0c4e7bab27e60c83c407593a647cb6fa
849, budget, budget 9, agent2, 0.022036, 0x0a1889e5fe15724b0f721b27d260316f5f2cfb78eff65c4008894bd7de8408e6
850, budget, budget 9, agent2, 0.012909, 0x3739032450cf33576fe4dff64936a10f2e9ebfe3a2f689a48bfef971a27fc526
851, budget, budget 9, agent2, 0.013416, 0xc871573d805f1edb79945e17c017c3a103afe91b1d90b76478390a7ec92c3314
852, budget, budget 9, agent2, 0.017931, 0xfd89f7d2e80ee07a34e1fe039650bcef6fc5d9fd45f32742f043d062e2fd9f73
853, budget, budget 9, agent2, 0.018317, 0x091b5218c008034bf1a614024e9fd95fbc50c81b1e9663931c9829e8572c560d
854, budget, budget 9, agent2, 0.018653, 0x10225e50ca5a31cacd1f31d5c3a891f761711131993977a9bda2560d685ec075
855, budget, budget 9, agent2, 0.014599, 0xb17074a398bb7082d72cd3e482673de0b916b7df1dcc9282432ca049e667785e
856, budget, budget 9, agent2, 0.011820, 0xde92fff1ddbefa7c71e15b55525cfbebec4e50d78e39ed3f462b8c75cf46cff0
857, budget, budget 9, agent2, 0.018566, 0x6012f6a8b8d56ebb17d03e16f37a491e86df8b4e17cb8a3252bce0c3721af17a
858, budget, budget 9, agent2, 0.017553, 0xa747b73c6f9723d5fe067cbf3f011c102b8457a1bf5bf98c116c532022347fa9
859, budget, budget 9, agent2, 0.023986, 0x7a96804b5bc7f29dfca386cd42054479cfc25d51f5325e99a6fe2e4f6fef7e36
860, budget, budget 9, agent2, 0.015356, 0xdcad148bbfcdf822b1a859c62f75140c864506ad032d41ac3c516ce113c6c7cf
861, budget, budget 9, agent2, 0.013640, 0xa46a6c11d3f5fb7289fbd2eb9b830dc812a6cec82b286cba2ee08e8d796283ef
862, budget, budget 9, agent2, 0.015893, 0x7a86b907e3fa3517a4b4df6c71bae6ca8edf9aefe1d276a195a427e8888fa0a7
863, budget, budget 9, agent2, 0.019695, 0x7c4e990ee26d0e6a1b66b8f8ba718bb2b3eb4e2306af129d70c3ef5949a1cbd3
864, budget, budget 9, agent2, 0.015390, 0x2527bf1e256fc34a2d5665683c19ae4494d89fda9c047b050a78e0f1b9bff454
865, budget, budget 9, agent2, 0.016514, 0x42bcf25b1c1e448eea271c259d2386d20d7c544cefc3a08e09484fafce4b695e
866, budget, budget 9, agent2, 0.023839, 0x55a491d528a704f2d27880d554e1ddd5442611c79837a5b2d45b8ef69656f1fd
867, budget, budget 9, agent2, 0.010965, 0x00e79cfc126d25f20a7f286e1879c8c0308b68732038923c0cd20f4ec2c49450
868, budget, budget 9, agent2, 0.012150, 0x1c1761b932ea4cc71366985109c76d5e5a8e5e13e622da14c9f5a91da0d20155
869, budget, budget 9, agent2, 0.019315, 0x0707adacb31cc680a2d1f4c9e7ffcd1b765ac38ee9ae60e329574b04198a5a15
870, budget, budget 9, agent2, 0.020926, 0xadbcf23794d9ee5d3485f44bcd507094d79aa26a53d54ad3f7919db5b29e8e5f
871, budget, budget 9, agent2, 0.017395, 0xdb3dcebb8f8649bb3aed5d90df3eb8065a395aa9f9a975f2f729425a18cc7eca
872, budget, budget 9, agent2, 0.019924, 0x7dc7976d6fff6ffefcc4a3d341c9ef471e04572e1680cd8a8ebee99652c47ce8
873, budget, budget 9, agent2, 0.017520, 0xdb71405860bd85e461308bd5a73fdb15c6ac335cbff3c1a47e079d0932c3be16
874, budget, budget 9, agent2, 0.020219, 0x88e581697a1e354d4a026451b0d32d00f47591edacd6c16ed22212e7b54d1a69
875, budget, budget 9, agent2, 0.018986, 0x0d808922ff3a08601e11f2ba9dfe09adddc486f0ffd77dea78af772d78e9e584
876, budget, budget 9, agent2, 0.022527, 0xd1e886d1d65f6ad6821b2c22eeeabc494554c955760e23b92817ad0489d61460
877, budget, budget 9, agent2, 0.010770, 0xd9ee77e067336fbab80f92b16b9d3891f2da8bdc121d3ad2f5573aa5100514cf
878, budget, budget 9, agent2, 0.022335, 0x6adaf8a1965c8794d35a68b00d1dc10be4097bccadc3bbb2220aaf5f406ac13d
879, budget, budget 9, agent2, 0.017641, 0xdc3d9fe4c6c16c100099aa0568f2ceb27e5c2fad887dbce9ec512658347a3a29
880, budget, budget 9, agent2, 0.019985, 0x3e0e15d53876e37d908e8c6745d25e5f8f593326b3d998387ee27d9632f842d0
881, budget, budget 9, agent2, 0.023513, 0x06734e77ecf0d94e3d8f78ec36fd1d5c9031f457179491e9fb7f99de7c36dbae
882, budget, budget 9, agent2, 0.021362, 0x20ad2e644068a31ae882ffee94557f3290d1db721f68a1b1293e89b98015f733
883, budget, budget 9, agent2, 0.014513, 0x24d17e1923f10344b9c16e7632a8439ddbb70e98f0588221b0300d2dfdea72fb
885, budget, budget 9, agent2, 0.018383, 0x931ed5219db3e6c81905d5c12c70b53b90665dfb0685c3d11d74edaf21036290
886, budget, budget 9, agent2, 0.021620, 0x2390ec42dc745ba67975190f76c29c5e34babb778ecbe69356934e4fef67ed69
887, budget, budget 9, agent2, 0.010381, 0xa8a0d13864479d0f45809d930412a7094fa5f1a727be3d5bcda04597dab29a28
888, budget, budget 9, agent2, 0.016816, 0x5857ced2d113cf876b9c98ed72c9b2691d02906e757b1e550d08840221b1e9e7
889, budget, budget 9, agent2, 0.023961, 0xf5f7659745fc764709851b7c15d2a2e80596889b864d6155b3d012cbc5f3b8cb
890, budget, budget 9, agent2, 0.016805, 0x8922805ee0ce07fb01fa2f7e8a3d8c11cd9eed37220bf098a59dacf5ab8d221c
891, budget, budget 9, agent2, 0.018835, 0xa39c76edc6d264e87633600aafe63fff3a92abb24228ac54a6057203c0de8a95
892, budget, budget 9, agent2, 0.015367, 0x07224c4364c5b8c24b82690818ec36f03eb8d79f0d050856cb8987fcecaad2aa
893, budget, budget 9, agent2, 0.015564, 0xdbdf930ad60a7c6fa42847b51710fac85d7a14ceaf960298ed86cd4fb4934a44
894, budget, budget 9, agent2, 0.020410, 0x5a9c09bf76991a8df656af91e129bce0e29e5190b7181baea65083c8766951c4
895, budget, budget 9, agent2, 0.020609, 0xbc6823034f87d22b27832d9f639170741841719b3fe19df6892a566b66b0037a
896, budget, budget 9, agent2, 0.011949, 0x14aadac980e120bb2dd4f0a555f2593e77ce78ff2003fa133f1b5a832b5c0bb4
897, budget, budget 9, agent2, 0.020957, 0xebb7d65380a6b0dc58474fab6b63c1cd19a1bb928f4e99b59ad63ed9be4c6f86
898, budget, budget 9, agent2, 0.016777, 0xc6cf6184e3dc543ce92348bba6b414c12bc5f02f8bdd48daa695b368e7ed0b34
899, budget, budget 9, agent2, 0.023911, 0x9d7896b2986e0ab7cbca40e88d23865148fb5c69d4d4700d3124279407b301e3
900, budget, budget 9, agent2, 0.014872, 0x7759d8d4f2cb9dcb526f412cb60bc0447609eea81c394907a6eb7d2a52e5484e
901, budget, budget 9, agent2, 0.012015, 0x4570e483e910356d2848e976087afe346da4d67005ad06015c3ca726ba20ffad
902, budget, budget 9, agent2, 0.019445, 0xa79d67dee3b3fdc92d62e8d8d00ad49f3f2fc1fc2910ffe9a8f3f0e070c42a48
903, budget, budget 9, agent2, 0.021876, 0xfd224f71235292907095f02b0d7bd3b858522cc84e2944dc2c4607b8b9fb1070
904, budget, budget 9, agent2, 0.018161, 0x4f677ccdb532b5a6421ebe631aea5127e8cc42fd72fd3d4cbb7e50d00cc65385
906, budget, budget 9, agent2, 0.012012, 0xb808df933c1c74f2644eecd0297ef5db98edac6e05f1eff09b06d020791874ff
907, budget, budget 9, agent2, 0.015983, 0x90cae003da72aaaad16760f3b9d8be1acd07acadd5266d5b2b089b4b2a2a4f13
908, budget, budget 9, agent2, 0.014751, 0xa4ebb21dd1e1b48b37501d88c4a6e4620f1d5fb5bada81fab3d5c0a90e0cfd7b
909, budget, budget 9, agent2, 0.016025, 0x1130c6ef437e1c0dbfd1c529993a0740d796bce1c9f7239ed1ef3a2955689252
910, budget, budget 9, agent2, 0.013270, 0x12cdd3cecb561e5373e4f06856284031f965aee28d3efb434e29e9a339c87ae5
911, budget, budget 9, agent2, 0.013825, 0x51415f68f505a61f50d77c920ebbe6586efad2c8249d7a4c608e8adb7338056f
912, budget, budget 9, agent2, 0.011680, 0xd71f18939858db54a9bbb3bcaf21df78e2515ca2b5995e5a6262f0c9037282a5
913, budget, budget 9, agent2, 0.016872, 0xf68dcf4c53101ba6626879a4ef0eccafdbe646d869dcd37ed10906d98fbe6591
914, budget, budget 9, agent2, 0.017770, 0x3458ba45dd91c430429b61fb67e23ceac2e3364de69719a8b0eb7e8dd1b023bb
915, budget, budget 9, agent2, 0.018161, 0x81d13766f8c231fbfc55c072fbb23bd16ce185b9bc54f0f2333bd49c2ec61118
916, budget, budget 9, agent2, 0.022305, 0x843c24df08c2da482349e5c65f8702d874ea1e8ca0f69255d78cbec1736c55bc
917, budget, budget 9, agent2, 0.013182, 0x03603599ce47bbfbf8551252f337f10d549682c8f3a4441e4450268bcc11b877
918, budget, budget 9, agent2, 0.024235, 0x237941327e18de1b4a41c1deb29d496f4b80ebae4c8a5d3d960d7b30f56de76a
919, budget, budget 9, agent2, 0.018661, 0x90d090699d534ee81433494cde73d2b23c3c677cef36b888ed0482c46b0c677d
920, budget, budget 9, agent2, 0.020267, 0xbeb8893052ecfff26537f68364cbbf8e1db984fa7e2f6dbec61b512a30b43552
921, budget, budget 9, agent2, 0.014010, 0xf570af86fd29b8fcca06b3d2d47a10c963964844fd001f11d342fdb856185bb6
922, budget, budget 9, agent2, 0.015078, 0x4f9d7bdb9992bc031fcc985034f8ad46f33207daf718b80ba7ae0b48f71d621a
923, budget, budget 9, agent2, 0.020906, 0xab2d3493a23121f7245efacaefd57aede68a4b072323b86d955b535b6c365fa2
924, budget, budget 9, agent2, 0.014705, 0x1a617850cfec8793ab117df73bcf10fdec653e559204731adb8e2a4a88a880d8
925, budget, budget 9, agent2, 0.021002, 0x51796464fbe1e547a416d44fafc3cec83a6ed999708a020ae91382cb73045808
926, budget, budget 9, agent2, 0.021436, 0x7d912c14bac44f97b0723e9597c122afef696f3d431dbf53c1b15bd8943ebe6b
927, budget, budget 9, agent2, 0.010284, 0x95c3144b78b18ef964c841944a952e6d7fec6f0af164eb497e2b7d476c037fc6
928, budget, budget 9, agent2, 0.021162, 0xcc3cb48c3069c915a11d6e23a3d858163df6542de86d34baf279862aefc8ed51
929, budget, budget 9, agent2, 0.020155, 0x77f87c771d592c97afb10aab288b840fd5499c6145d104b240a08ea0d63fa538
930, budget, budget 9, agent2, 0.017250, 0x7510f4a85a3cb8748c71cadc371a8442642afe5cd3f5ce6f89340f2bf1f617a6
931, budget, budget 9, agent2, 0.015300, 0xd7df7309f6100ce933038fef3459ba2b67e4689f029c641497eb239fd8151f8a
932, budget, budget 9, agent2, 0.024303, 0x6d5fd1ef5d065e109baabdc99c87edd1803d021c8b0ee5d4127e95d36aa65d3f
933, budget, budget 9, agent2, 0.024710, 0x2c2afb3edb99a4df9bf0d360340a05d4456b0fbfa23a7b2cc2130db6e6f68df9
934, budget, budget 9, agent2, 0.012868, 0xfaddbe22b82403b0382c9b95e040af4496cb3456c99e73a99bef7f86d0606894
935, budget, budget 9, agent2, 0.013025, 0x3b6c7d04bbe171c064b85776e85a35c10a4cb7379ad50017f1016ea4f32da0ad
936, budget, budget 9, agent2, 0.020577, 0xe44a8447bfb14b4c9cadf9332c854d13a429ab014b8b5fa11b629d8b693011fa
937, budget, budget 9, agent2, 0.020476, 0x06e08323ba53194eb52d16167fcdf53b667bb2362d057aa24e9176582a2ced76
938, budget, budget 9, agent2, 0.011693, 0x4e8dac4477ff0f2ce4a371ddadb47906cbfa98bb7e3a33124cfa82c239a8e9cd
939, budget, budget 9, agent2, 0.023670, 0x1387e9689287b731ba8049d57cc02769123bf9fc3ea28d2a2f044ff16b93c82f
940, budget, budget 9, agent2, 0.020850, 0x42757cfd144aafbbcb23f5cb2ed77ccf3c28e069ee012d681e58e464a613dcbc
941, budget, budget 9, agent2, 0.024593, 0xdbf9327afdd0c5d4393ed012a15d2a0dfc47a5a22ffbc7ed83aaadd3d43db27f
942, budget, budget 9, agent2, 0.014758, 0x8f3ca1a1a21fc3a8222dc52fd49edd755c53b1757c46d72a6062ad214e995072
943, budget, budget 9, agent2, 0.011697, 0x1c0f2a11a4f31d51c3ad77a631e441dd914c00be0891d2b18ee222c80ecbd9f4
944, budget, budget 9, agent2, 0.014496, 0x5adefaa61780aee7b00c5106c8533019c46f06e4f6ab18b1162d26cb543db14d
945, budget, budget 9, agent2, 0.019888, 0x5932c7f17e76e4e932c49b865e3e14672b6716286e66b594b1d1d35406c32743
946, budget, budget 9, agent2, 0.022371, 0x36372029f0f786b52179b533b5b7e7a5ae5a5e1202233ab3c01fd91f6d1df6f5
947, budget, budget 9, agent2, 0.018651, 0x392d60e88aa45255e788b3fc1c1baf238b730be3cebd6ecbe2c331bb42afdcff
948, budget, budget 9, agent2, 0.019178, 0x47046aa6692e41e0caae81335f17be8ed3fe630fb4918e3d97a317324a7d2901
949, budget, budget 9, agent2, 0.020170, 0xee86a3288dba7c213567ca362e340bd23a47c2b14de7ec502e28f99b57c9a1bf
950, budget, budget 9, agent2, 0.022922, 0x936a57441b33eac4ad38a92a97e0a6f5c049f6c150f9854c1f6defe7243ddb0c
951, budget, budget 9, agent2, 0.023229, 0x1c4a7184c0131bfbf4fd52264e3ab76e96926198369365c9f6acffec248c81f4
952, budget, budget 9, agent2, 0.013581, 0x12d90490c05f5f56164552405d7b05d868ec5fd2f3fa8ff4178d29d2517464a3
953, budget, budget 9, agent2, 0.012667, 0x8edef63873603f8ad43768e44f07c533ce9ca26ca0bf4e1e258ecef06a3fac6f
954, budget, budget 9, agent2, 0.024398, 0xce60462e7b0d3a5c78382b058664b6f562b35239162ae97bb9a280f250944595
955, budget, budget 9, agent2, 0.012138, 0x99fd357679b9c3faa4b77be8dc76346f13b13f977bbd8fa227fc238ccb42372c
957, budget, budget 9, agent2, 0.021349, 0x7423bf15f8cdaca15210029b269cbce9f255f8abe84c5c8fe11bf72a3105b2d8
958, budget, budget 9, agent2, 0.017644, 0x72bbc743c30128266fc161109217c714eaa331e646a333550231178c2436e145
959, budget, budget 9, agent2, 0.015568, 0xb2347dd2b35bc4afea5b8e771ca36738c281c690b3cd8501d2537b0baf718ee8
960, budget, budget 9, agent2, 0.014880, 0x19b91180f06b0ecbba999af34840d846fa925b40fcfdbd35d51efe9361a69027
961, budget, budget 9, agent2, 0.014654, 0xe933e05fc2ad70b3eac8f2ddb07640b667139511943bcdb27b253d2760ea9ebc
962, budget, budget 9, agent2, 0.013405, 0xd043ceeedd164ab3b7788648948a21c0f23fcf8af3eba690368ccf61254a17ce
963, budget, budget 9, agent2, 0.018165, 0x5acc4cd328c2ab951bbfbc8144b7c625da804ac262b52147f5af28c055425b74
964, budget, budget 9, agent2, 0.023925, 0xd88ae67f9ceb5309020a9ab73d90a82fae4a9d47c95944fde8c54198fc45b55a
965, budget, budget 9, agent2, 0.020251, 0xd24cc8cc17f65f036f96892b21294710e829ebf8e70045e8404e4a7bd5516d43
966, budget, budget 9, agent2, 0.017601, 0x030ad2a6aa4a85f742d41b894dfc049b19fa4a5f9b03f39523b35b62d025c848
967, budget, budget 9, agent2, 0.017254, 0x714af9872fde3eb1c3bfacecffa89ab560f5c4a84d76cdfadafd49e7cd90ffb1
968, budget, budget 9, agent2, 0.011716, 0xa75fb2df3afb2e53fb6a6270ed2d03a94fd7e96b6905221025e3a1b5436ac93e
969, budget, budget 9, agent2, 0.011347, 0x2b2966d59a6aced3c38800c0d70937fbcd078f76ae650ea4e088ecfe69a3704c
970, budget, budget 9, agent2, 0.023379, 0x6bd0e039cdd7e3e8ac03c277741e69e8c4fd4227d620fd646e8a01358a8fccc5
971, budget, budget 9, agent2, 0.020169, 0x01d12a86407baff5b8b67d82fff685563c665dc092e8c1a38391d69e8b6a67d6
972, budget, budget 9, agent2, 0.013351, 0x1936cf8f9e98a1c22f56322a0124c3802bc955e0cd03e59093e99b61b45911aa
973, budget, budget 9, agent2, 0.011518, 0xef2b1177a53619671af731348599bf78341be1762ae217d49913c3c61bb23b90
974, budget, budget 9, agent2, 0.016824, 0x34341ac7ea06435cb3d0eae2d68a1886fc10f7d996e34397915f647e4aafb49f
975, budget, budget 9, agent2, 0.013198, 0x48e3256e247695cf131ed956b8e599efe6caa59928d0193c6f2c34fbc29ac959
976, budget, budget 9, agent2, 0.018245, 0x0a067b24049ea9b31a11e1b300d6ad40b87904087c454918c7236a0fab1173ed
977, budget, budget 9, agent2, 0.022144, 0x0d212ad04c623a592b5728bec852a035df63c42dd5224ebfa9e2ae8ef7e06820
978, budget, budget 9, agent2, 0.014650, 0x677f641ad26973a4f85c79b62ef8c31971fd7eae581b48151d29d935e6609564
979, budget, budget 9, agent2, 0.017354, 0x4ff9b2b03b031a74c66bb93a91a0fe51c0f8a722a0c48d80dcb3d9043acc0064
980, budget, budget 9, agent2, 0.010475, 0x8cd44d3fa90ff8607ffcb20ad43e30df76ad379fefc48391bcfeb9effe251dc5
981, budget, budget 9, agent2, 0.019697, 0x3d200fb925970a6df2bd9d0fe261c8c6cc8111ccc072c991469efc47f1a9983f
982, budget, budget 9, agent2, 0.022394, 0xe4827367ce842321f51189b1ca610bb723c86c8b5411d9e81ed440c0b2a2ccaf
983, budget, budget 9, agent2, 0.015519, 0xc6c949350fa4600d48a4a5c22946692e899cc20330c033a07b074e73db3fecae
984, budget, budget 9, agent2, 0.024802, 0x022fda053270eb3f02e5f23e6b84478d6fa7a76da251cec8f6922c534a3dbe69
985, budget, budget 9, agent2, 0.011241, 0x89591947a82f0ae30b451c78a5f5181b0dd2d077cb83e869df07ff114f3cda34
986, budget, budget 9, agent2, 0.015259, 0xb960c11dc3cc7f57d04e4ae1990919512e1c00b4afe4c2cdb37a7a7c64d8e1d5
987, budget, budget 9, agent2, 0.012930, 0xc348352f9ed98dc78f612bca77deb28c46fdff6aa404566365cf9a2d649596b0
988, budget, budget 9, agent2, 0.011614, 0x6d693572c16daed4444cf0a50df09ac43fff03164176769d53ecc952cb00f908
989, budget, budget 9, agent2, 0.013341, 0x2d725006e53715877897c97b9e118e84022d57dea4be0fe6017560140b6a874f
990, budget, budget 9, agent2, 0.023336, 0x02a42ea91422ae0cddf6a83e7d64918dd0116a4d3ab7d9754e56a00871c12108
991, budget, budget 9, agent2, 0.013814, 0xfadd8bd8e89ddcdf14c5218a5bcb9167f5ff977834c6aeade0e280348e7b889e
992, budget, budget 9, agent2, 0.011403, 0xc50d760fe3cc151b67b499c1dc1fc4c239241492665b1ce657e4f394c019fb5b
993, budget, budget 9, agent2, 0.013645, 0x5e6e4d1d6f5ac59f5e8dd2718413a764195c2269823e6fac61dbe50f6b9b7a1c
994, budget, budget 9, agent2, 0.019357, 0x104d42647205cd07be7c4455fa7f2fc9adf6a35df1ef2696eb16d126604ffdda
995, budget, budget 9, agent2, 0.013971, 0xbccf40aecb5b9222f3259f7b0896541b3962e7a18c112fbb7cb91a3b51e3f918
996, budget, budget 9, agent2, 0.015552, 0x957c4cf03964463094e851fd4d39e3eb5f69429dd833c1eca8e9d05a5f62d1fb
997, budget, budget 11, agent2, 0.020339, 0x740fd4fac8dcda5885add7abe039c1be9d4cde9427951de49b484640310be2a8
998, budget, budget 11, agent2, 0.011269, 0x7061e5be0aebd206d90741b951a3762f29f7d87201175e7b692272bf0367c1c9
999, budget, budget 11, agent2, 0.010866, 0xdca0cdb7e2f72d260400e75207539d1b45aaa3385f80e1edc21c12a65b770b8c
1000, budget, budget 11, agent2, 0.019198, 0x4099004027be550f39d85c7772d8e94019ae1a2bd2174271f117c541f607058c
1001, budget, budget 11, agent2, 0.010811, 0x3517bb84c6b5e32d3855b201dda73d576f5ddf6ae94ec72db46490a8034ae5ca
1002, budget, budget 11, agent2, 0.015135, 0x471758eeed7a14f8c9c5270947c48220393bb38745549d1c3cf925e54dd4d969
1003, budget, budget 11, agent2, 0.024867, 0x7644f07eba964cc3079cc4eb1e588784415c722a36ecedf90a6eb94dfa9149ac
1004, budget, budget 11, agent2, 0.017076, 0x15d46afc41af2a0730b654d55c06fc76a0c57a381a72c043e6dbfba14133e248
1006, budget, budget 11, agent2, 0.018581, 0x6f43d8f1949d2c80e2a0ddc1154734de1be3b7b23f429ddacac37dd5c10d8794
1007, budget, budget 11, agent2, 0.023725, 0xbd70185fc63105f3f56525ab5b57786de638ea3e22f4896f49d03b5a201dea19
1008, budget, budget 11, agent2, 0.016286, 0x2febec31d20848f889302bec0cd79c83be6a35960e3e6dd44f4a30833b3eccc2
1009, budget, budget 11, agent2, 0.017184, 0x66b986e60e545d0ecdf094ec44d7f423fb93cdaf6b2b6901c408682b97659118
1010, budget, budget 11, agent2, 0.014684, 0x26f601993de7d236f925515151c2f8c455162db49d780053f362d39f4d685bf9
1011, budget, budget 11, agent2, 0.029774, 0x05fe0eab9c9c997febf25ebef4dada2e916a3111c5a7618816297646a626bea0
1012, budget, budget 11, agent2, 0.016410, 0xc1eb8092b0ebc0c4a77c78a7edb2e3edb09f5bce0874cdad4cc8bb00e19ea7cd
1013, budget, budget 11, agent2, 0.024869, 0x0876616682610e3273cc9ef850f5ac7155de26045c4435beb7e7625be51ccd05
1014, budget, budget 11, agent2, 0.020745, 0xb0a97a7b7258ac0460af21f480a6567771c9712b5af73b3c94ac33bc5a0f35d2
1015, budget, budget 11, agent2, 0.010636, 0x8881cd5c761a9ed26bf0122053ce66b75baeb6af139d4e6ff4c98b192af7581c
1016, budget, budget 11, agent2, 0.012844, 0xbbe5e273e51062d89eac473950ad2f6b4667bbb908f52a80feb11539de19c459
1017, budget, budget 11, agent2, 0.017645, 0xa29e82fa06c1f38c97020f4e7b351878fd57a95e46487be152f5498114b8c2ef
1018, budget, budget 11, agent2, 0.023354, 0xef26a4c4ab1d8fc568f2cfe574d3bf2077439e977bac71a43a83617ce501f965
1019, budget, budget 11, agent2, 0.025134, 0x9b0a30f5c2e75002795ec0febcd8c848dfd558704db037243ec2ba599550dfbf
1020, budget, budget 11, agent2, 0.010662, 0xa77deb2d254d5a7a271ea5e5329e0d4a9e3f08697e99c150aa4cd1b3ec7d5ec1
1021, budget, budget 11, agent2, 0.021972, 0x1b2cbb1cc4f46ce66aacf7acf8f5f2d5d8937cd5b2cb871abb0b1b28cfada5b5
1022, budget, budget 11, agent2, 0.022629, 0x9863b975f812dade83e89ee0aa448afac4b98f1aeeb3d5e6ca4ecca266417643
1023, budget, budget 11, agent2, 0.025651, 0xd6f937707c374d9b8ee098e22615ad1c34e804cec395970b49cb5e78f0de8556
1024, budget, budget 11, agent2, 0.015775, 0x0ea2cb4ee913df1aa07880117bbdc8558e583d5e4eb4c8dce5bbac23504e34e6
1025, budget, budget 11, agent2, 0.025752, 0xd6b803b763f1e74c40d29f88354173dbaba80c6f9f69894751b3e3a2601088f6
1026, budget, budget 11, agent2, 0.022061, 0x7182601e08c532cb22d59d13d6fefa3e17c5d749a5fe2c3821820ded16f5f56d
1027, budget, budget 11, agent2, 0.027512, 0x91efc9d2633d2fe570b3517e08e7aaa7e362ef495dcf1a2e07da9d871787fafe
1028, budget, budget 11, agent2, 0.019478, 0x33ca9313c0eb0041de8caa454c5b563e2ebb393dfc92ec3c46b23ac08f534611
1029, budget, budget 11, agent2, 0.015176, 0x7b116a731219d8dc89e6fe75c9f319d490c65d7b12f2258b20989c6fa154d0e2
1030, budget, budget 11, agent2, 0.011555, 0x6562afa721c3d2dfd1c205ca455639e73443151009c3cf438806bcaef5cfa223
1031, budget, budget 11, agent2, 0.021537, 0x68e8f12c36f090575556b3d4e937b60f57b6ad51ca4d3bba0ab795dc46424772
1032, budget, budget 11, agent2, 0.015966, 0xd379396a4a8593bd309e943d5eaf3fbdb367561ec0e41d24f3e8540c4ebf1786
1033, budget, budget 11, agent2, 0.020209, 0x9587e4f7eb604dadbc0c5fa09dcd26c2fe508581aa882b8d84d6e5622dacccc0
1034, budget, budget 11, agent2, 0.014585, 0x696ad12c5a88d5c5dccdb488cdbf01c3c4a3a718a3e25343cccde8fc13b67ad7
1035, budget, budget 11, agent2, 0.023490, 0x910d4e127e877cf12b305bd47f751130791772f7d1896b6784b7328c175846a7
1036, budget, budget 11, agent2, 0.016563, 0x8ce2dae078b787191bbee5243468c4bc26fb273685c3aa250d8255e6e2e20a5a
1037, budget, budget 11, agent2, 0.025040, 0xf92aaa225888df18c812299e3a8622f3bac8d2cd942626dea55687da29e454b7
1038, budget, budget 11, agent2, 0.013512, 0xd7de4f7dc9a2e364dff0eafedf87b28edcdb93085fbdad0ca2f5c7802ed981b8
1039, budget, budget 11, agent2, 0.028908, 0x553db8a72ae41e82984a8a48e8456c781e923c8e88410d5fdc10a98377c296d3
1040, budget, budget 11, agent2, 0.013641, 0x87353124e66578a74c64eed53ee3e47f7a84e6aca80cb02668d56608f7a02de8
1041, budget, budget 11, agent2, 0.022059, 0x18b35a2cffe13dfd211104736c1e42fe4a81e49643d36b14615240afac1a5e46
1042, budget, budget 11, agent2, 0.019618, 0x85ca09f885633d9818147f2cb699016b08386bc7bc7e57234af88a669fe6ec51
1043, budget, budget 11, agent2, 0.028491, 0x0ee569f4b58e60953a00b7fbcefec54d0fcba68db770d12c7213245b6ac35d67
1044, budget, budget 11, agent2, 0.011583, 0x2b8d4b8456c97ecf7957ddc3b147f86ca10b5c9f2a86e508ed901d3dc8153ecc
1045, budget, budget 11, agent2, 0.016325, 0x641a6e5a5f5dfd6c4ccbf7384c4038b4847e0ffd19b0140eae0279cd81c64b07
1046, budget, budget 11, agent2, 0.019559, 0xd84dc7ff2e576564adecc5149c8058145383b21e369d03f57c18ec0b17f4507f
1047, budget, budget 11, agent2, 0.011498, 0x44eca489001bf266a565bee3b6a858c5ccfa0c8f6a83c81f866717e47cba9734
1048, budget, budget 11, agent2, 0.012683, 0x3f45e2d0fa1af6e48860bb57e3271b39d87d99fe8bb734af6fa350ad07f71a4a
1049, budget, budget 11, agent2, 0.017977, 0xaad933d1c21b5c24aca4edb660c6157acf5fb2626e3fa48d1afd1c428147f4b4
1050, budget, budget 11, agent2, 0.016335, 0x89f30cd495961c6d69dc60ec47f82b3958b9848644cbfb64a3b7cec5f643378f
1051, budget, budget 11, agent2, 0.018033, 0xa8ca65db49f5ad9ed07922914cb936ca35fadf5ce2750bd32b815c5b8ddfe4ea
1052, budget, budget 11, agent2, 0.014360, 0xacfadcb86c9349acdac3fd6d21bde8a06441487c2160a51812e251876f2c3830
1053, budget, budget 11, agent2, 0.015100, 0x920e58475fac35f2aa015f8afa7e87c99daca9bf4f426a839cbe96a758b6e425
1054, budget, budget 11, agent2, 0.012241, 0x77d72ca51384a2612b19bb3d33f4e2a8bef53983103b4652335af6548d68378c
1055, budget, budget 11, agent2, 0.019162, 0x54e55df260baf9ee39f52f679013b6fe073c40d343cb5f09196190bc6379f5b6
1056, budget, budget 11, agent2, 0.020361, 0x63c683dd29ee3d0475941428ab1e2c1b80b5897d3486c3d9ea9152b4486a9e87
1057, budget, budget 11, agent2, 0.020882, 0xdc6173a7dd9d4fd9d3500044f7494587c04c9b50cf7cb73e177806d95c7511fc
1059, budget, budget 11, agent2, 0.026407, 0x9c34a1e119cf306b9721957f726ce0c87ea58faf6f2479207f2eb776cbeb1e01
1060, budget, budget 11, agent2, 0.014243, 0x299ac192054451240522f70c7ff77b9127f0e3f050f7a4e337419939b582ac2e
1061, budget, budget 11, agent2, 0.028980, 0x0a58ca0a59ca3156a4bafe9c603faf82a076a84cc8b54afe14a31e5da55f9b29
1062, budget, budget 11, agent2, 0.021548, 0x0f57374c63bd15a64a6cc9f0ca1cf7d7284b35b2450c028233311919944fcd2f
1063, budget, budget 11, agent2, 0.023689, 0xec81d0f351c3d2d1634610c47d66e75711cd68ab91368b25fbdb6ef9b6533016
1064, budget, budget 11, agent2, 0.015347, 0xf69581f882dcc92ccd4a410d170fe987489ac0e1196937a9953647411ef2ec8f
1065, budget, budget 11, agent2, 0.016771, 0x4349134e8068b64bb93040e6b59ffd820550242ec2f9862f1c8630ae1979a16f
1066, budget, budget 11, agent2, 0.024541, 0x81f034e86976c02f41a066b19ad5355e828397dcc1c25c685357d688a01e61fd
1067, budget, budget 11, agent2, 0.016273, 0x3872c348edd88dc3fa0c7bdb1b089c09b617e67dfdecc213d6836d29099b1bc2
1068, budget, budget 11, agent2, 0.024669, 0x2456035ebb0466db3a4cf4117cb3657b6ef5d75a4262e6d7b36b7464d0bab977
1069, budget, budget 11, agent2, 0.025248, 0xf067910696513e31f65028ee724a1bbc88dea12280744b8ce8e7b6be91e06296
1070, budget, budget 11, agent2, 0.010379, 0xdd7a2181c0b231701ce8d5b873ed9d88492ffc16db1be6c3afcd4c880d7dc639
1071, budget, budget 11, agent2, 0.024883, 0xae1998476e8ae7d49689752aae5d1e5daa8149eaacbfc5c06f337488145e452b
1072, budget, budget 11, agent2, 0.023540, 0x1bc6d0001fdc4c8782d97df3e5d068d99a3ba83fa52479879b906caf8d8ae28c
1073, budget, budget 11, agent2, 0.019667, 0x03f6031d4358dcd99f5fc5b54203adeac0c03ab508f251608b2bc46873f4ffe3
1074, budget, budget 11, agent2, 0.017066, 0x9f84bb316b742b42c49dd9bc9510150800c1ad6e781cb1bef5bbe734c4b6cd09
1075, budget, budget 11, agent2, 0.029071, 0x322dac72be0243fcaa4f38cc59a22d8b3746d2520555a7f8183e6a2cecec02f2
1076, budget, budget 11, agent2, 0.029613, 0x27d9214817509208601e189c47ada5171e200c71303224dd0081dcfe2ca01636
1077, budget, budget 11, agent2, 0.013824, 0x335cb5abb9d47012928249308d83cc85d6ef60ddaa07aba68dfa439e1dbacb69
1078, budget, budget 11, agent2, 0.014034, 0x12c1cae5bcfe53086a335c67b41f952eeba9d2a272ce468d427cb0edd94167b1
1079, budget, budget 11, agent2, 0.024102, 0xc609ae196066f297c54a12ab40cb6e2c75cbcb16e0454f89a758180f00293531
1080, budget, budget 11, agent2, 0.023968, 0x1da7869027dd86a87240c72dde7c035b86409fac17b4d224f1f5ca6b5c6f4666
1081, budget, budget 11, agent2, 0.012258, 0x4ecc9d636fbec21c82a85b2e6378816ffffde26ed0fa6a3e608edb20a9036051
1082, budget, budget 11, agent2, 0.028226, 0x7790dd29b97c60a6ebcd1239b790680d58e077e0d5f7f0af86b9e784f7786f98
1083, budget, budget 11, agent2, 0.024467, 0xf127098b71664bcaf482c43c37e44e2ce14fe83a4811dc56bf0f6ea7c0ab874e
1084, budget, budget 11, agent2, 0.029457, 0x3ab7f727d83819f3f3205160f224482961a61407686345abdfe2353960b06a03
1085, budget, budget 11, agent2, 0.016344, 0xb28ae33711dec4f54858cfb70944cbd643b9a287905478ea5dbb584a075aa0d3
1086, budget, budget 11, agent2, 0.012263, 0x36b18785b2679b6040e5b26010385c7a9f2fa2af3b0412732df793c63a4bc1ee
1087, budget, budget 11, agent2, 0.015995, 0x6b139e48ddf8ffde27ab860213e4b1e41d1e20182942faf3fe71cdfc717f6204
1088, budget, budget 11, agent2, 0.023184, 0x44f72e9f5e29b55c6a08045e78b0a8ca17416242e93244f8a51d69075cf6f079
1089, budget, budget 11, agent2, 0.026495, 0x060bdd01fc3478a7716772ce9f617c9b47f1aaf220a5e768b2a36ac2ea75143d
1090, budget, budget 11, agent2, 0.021535, 0x8bac6ad4e84d1b5b15a13095664a56df21496fc9989d7f02048193104874ccd6
1091, budget, budget 11, agent2, 0.022237, 0xaca9f3b241f11680887240df763dfbd0ee4eae3a6b6b2aeb26deb0f78aa13ff2
1092, budget, budget 11, agent2, 0.023560, 0xec12e6bc360c8e1212f142e779606a519b2c0886fdf5444661044c71d37ccbf7
1093, budget, budget 11, agent2, 0.027230, 0xa39529a8774adf6fed58f1e8a9f581767e4cb1deba8722388edaf41bffeaa707
1094, budget, budget 11, agent2, 0.027639, 0xb864258009da0c2842b953d88611c66fb948a0bc7652abc561de012f21a91c56
1095, budget, budget 11, agent2, 0.014774, 0xecd96d63c59c7f5018b4df6fecc8f83d52a54dd1390068c8fa92042fce19e79c
1096, budget, budget 11, agent2, 0.013556, 0x495f67f45cf947c5df5570761c2907c1b7c5049f3b73b10cb26abde4cd03126e
1097, budget, budget 11, agent2, 0.029198, 0xd171d959bffb3df04adba5efe75d62429b97c8ba55a7b53838831fdb200d4a32
1098, budget, budget 11, agent2, 0.012851, 0xf8fb50e6087f7295cfb851c74e5d92a2c94837dfb4af91c0363dc10cec174b8b
1100, budget, budget 11, agent2, 0.025132, 0x7f1f88f40c2b8ab7be5df882e1a6416cb7fbce00a69e652fa7fde6868160b4b9
1101, budget, budget 11, agent2, 0.020192, 0x00bf54dee2ccca4f2b01ac7b8ab89a2468668425baa8662a7a92dc386706923e
1102, budget, budget 11, agent2, 0.017424, 0x2398869bea22da986dd57d7748bca967def03cf835a0c16200f0b1ab8a1e4471
1103, budget, budget 11, agent2, 0.016507, 0xd100269e9df537c4b8f3dc3a9eec96c98ed6c83500e0c54b130d54300dcceb69
1104, budget, budget 11, agent2, 0.016206, 0x932fce8eb33384423ac89a4abc313b40f9d1da37dd02e11d2930518f3bd3d18f
1105, budget, budget 11, agent2, 0.014540, 0xd7d266ad31ab6d4dd13db5db6749e19c14e319e7e49cbc114f71107af1e2b73b
1106, budget, budget 11, agent2, 0.020887, 0xcf6f42743dad5e3b07f73a9189b24cca5d1ed7dc04ff15b3f6be2943fabe08e2
1107, budget, budget 11, agent2, 0.028567, 0xcea4766c548d7ea7a32bde52ca54c31bf5d7210263c27b6ef1d5263c2cc89958
1108, budget, budget 11, agent2, 0.023668, 0xeea9910370777f6fb48fb1d58a3224bfb4364280e2135d155e272f0b0be3b1da
1109, budget, budget 11, agent2, 0.020134, 0x192c4177f96c21a98df5022fc1c7f678c31fe5f646c0473c99d56b162b7c89de
1111, gasless, no budget, payer1, 0.019672, 0xf54d529522d60fde0c83aa08418ec54403298e78f27f8fd42275da36105b5f32
1112, gasless, no budget, payer1, 0.012289, 0xd377314510bc0a314798e4b7756ccbc6f4473358e58ef964baae54bc8efd41a3
1113, gasless, no budget, payer1, 0.011796, 0x0546fc7539068def44b339d0892c93f1760c53cde55642ad33d2cab55be08613
1114, gasless, no budget, payer1, 0.027839, 0xf8d0cfa26ae69161ca652c1b846995f31205bbe84302c731013415ed74f30932
1115, gasless, no budget, payer1, 0.023559, 0xcec79271753089d7d0849374b6c4e839b47391219d697ff0325dbb067c6731d7
1116, gasless, no budget, payer1, 0.014468, 0xc54a8f35b7c08188e64589282bb3e1d8f4a5c55b1d9aa3de298a57c6cd562bcf
1117, gasless, no budget, payer1, 0.012024, 0x887c9ca00d70052de4598b7d9f381fc34b468facc3f673abb548d3b89b21d500
1118, gasless, no budget, payer1, 0.019099, 0xf2ed4c1946786342e2dd6423f4060c78ee2270aa1d50af79244aba8f617b01fe
1119, gasless, no budget, payer1, 0.014264, 0x08fd7e39e54a25f7385324987117ce8cd90399e2433919f28b3401ded1da4365
1120, gasless, no budget, payer1, 0.020993, 0x4ebd9c50e19987655d2fafac33a61a494a309a0f6264894d025bc8c50a966582
1122, gasless, no budget, payer1, 0.026192, 0xfb6850d6716e6287b9ffd4a91a4bb6110b76b4d6a021779be7d4748c6d158d41
1123, gasless, no budget, payer1, 0.016200, 0xa5b6d024b2f001bfa653682014577c0dc55213c8faf716be5f0ad6d7f4e9409e
1124, gasless, no budget, payer1, 0.019805, 0xb5eb17f41a36939e5504dd8ea8bad83ec29e97121c5bef201d7d3ce9713f5ec0
1125, gasless, no budget, payer1, 0.010633, 0xe0701cc607a3b5e8dbd54a50211a6eb04ae1d2c0dbc023558a2616c506ab4291
1126, gasless, no budget, payer1, 0.022930, 0xcb7ef2407304fee85e2637cd7a6394ffba02841bd2dc0dc375bc80e7cfd03974
1127, gasless, no budget, payer1, 0.026526, 0xf060ec2d9d3003ffc936e3a72381131f271324dd6cc31d5cefef09a118e4770a
1128, gasless, no budget, payer1, 0.017359, 0x82c6f666a822e9facc1fd8911dfe2977a3e19f1913cecf1f9057b4ebd09b4351
1129, gasless, no budget, payer1, 0.029736, 0xf03baa3edc7c81c919d7919f86defd74ec1fd54775c40975e2d5b60ee467ae01
1130, gasless, no budget, payer1, 0.011655, 0x316dbe4cbe00644b1c455ec9333f04281240ef6f58dd9bf0122b52d692785877
1131, gasless, no budget, payer1, 0.017012, 0x11eb639bf18bd7b93f00aaa5563f4dbb5c21783255c1d573e71f9c724d7cc873
1133, gasless, no budget, payer1, 0.013907, 0x558e439e9c7eeeff3f7f9300739e15149577645f26f79a3f67b097627398c328
1134, gasless, no budget, payer1, 0.012152, 0x891994742739552b42f9e75e4e6a04295bb85b663f30e88a85b269ce0bdc0405
1135, gasless, no budget, payer1, 0.014455, 0x2e8edcb3a5893b66a1488dd2441b4e9cef084e49bcbd0188c7502949471cd1d2
1136, gasless, no budget, payer1, 0.027782, 0x940880cdad81f9ffa111c067bbf89a0f814ac949ba13461a1e9382c8a56c34bc
1137, gasless, no budget, payer1, 0.015085, 0xf850adb5d766c776e66cc8aac547326be84559279eb4979424b9e1b5a11abc9c
1138, gasless, no budget, payer1, 0.011871, 0xa04b0f663fbc336cac41d6bfcd784f121872dcfd90296388d6fc9ce189d3396c
1139, gasless, no budget, payer1, 0.014860, 0xe539d421990ef8a6e1213407ac81bf0e2f6fa5be6ddda1478f4f3fbc57368ccd
1140, gasless, no budget, payer1, 0.022476, 0x46b06ff4c8279e819b942be28dd30b093495e82d21ff4bf523daef953ab32a75
1141, gasless, no budget, payer1, 0.015295, 0xaa963904be9b04265ba1a1689eab0b5f9f8ab392e43d10d745b69bff06bf01b6
1142, gasless, no budget, payer1, 0.017403, 0x9893c731370b8f5bd4acbb08daa6a858b44bbe93d4580dd3ca3d2a26af517697
1144, gasless, no budget, payer1, 0.020339, 0x8b87791f54b0a648e8b7bcbec2f78583c3214ffaf1cdb3eefc7e77acbe058918
1145, gasless, no budget, payer1, 0.011269, 0x401e8d69e4213020af0925cd7126e0c8d64538ce0920bc8aa27b1d6b0ca6688c
1146, gasless, no budget, payer1, 0.010866, 0x9dd5fa4a1fdce82330796cf83fa70642dfe50311c78df34d360e2d04788863d3
1147, gasless, no budget, payer1, 0.019198, 0xa184d0bb53e731f5e0a9b572ef0f7e78dc7f65fe3fa9d1df9b70b7ccbc06e5bd
1148, gasless, no budget, payer1, 0.010811, 0x6610c1bb0af37fa886a4b0e5161b337b5906cae82cc1b95d21a7794bca026779
1149, gasless, no budget, payer1, 0.015135, 0x2e56e48428eab7454969648e4f30aabde2cc4a8e1844d844f6e308ee8842e481
1150, gasless, no budget, payer1, 0.024867, 0x642c7e472387bb174b6c49b2996549c2a982d224c7ec85ce6adf8352fa3da467
1151, gasless, no budget, payer1, 0.017076, 0x0c4a2d6e89f9ad4bb416e5f0e8efd0674f6384777579cfebccefaa2e0ac05c14
1152, gasless, no budget, payer1, 0.021857, 0x16f362b95e7325284c31a9ce37ce9f340f8ca9d45f36a8919a115f770328b48e
1153, gasless, no budget, payer1, 0.029984, 0xd465a5a07caf29023b9d978256f5f5beb6e465e9f4c6155d5e917cb7aa41818f
1155, gasless, no budget, payer1, 0.011356, 0xac7380c298118d887304a33c83cd2238dfd29a555b154fe5d48e360f674b5b54
1156, gasless, no budget, payer1, 0.024870, 0x7cea60c495f1c57c1996565f3cd29b0ec9c54e0b7895c7f1cd7dfa1a01f2c5f5
1157, gasless, no budget, payer1, 0.028248, 0x156e7cc0639e500a6b2d88122cef127530b2710defc530b850de058675ee0ea9
1158, gasless, no budget, payer1, 0.023963, 0xa373981f8f333346fbfd6181f734e11da8dba6ce223be63eaac70b1416d248d1
1159, gasless, no budget, payer1, 0.023903, 0x6d55dbbce477b834eda20b2f5ee2e3d413cde29ff7afa447af01777c027ec731
1160, gasless, no budget, payer1, 0.025779, 0xd919cd3ad416f82bfe24a26db97144953aa3fe62cac5185c464227eafaf4c632
1161, gasless, no budget, payer1, 0.015540, 0xab5ea8e954776587452d19ead341f8f18b6338809dc9bab6edf8a98627eba47f
1162, gasless, no budget, payer1, 0.016264, 0x19286f4fbe4727fc69a1bc4ac543bcde6a708a0253107e6cd534b073356c43dc
1163, gasless, no budget, payer1, 0.015824, 0xf4bd1e71d1d88c468376bd448212d57d18809c8f6f293ebb6e2b1333f827d2bc
1164, gasless, no budget, payer1, 0.026504, 0x261f619e5069dbf642a90b45edb8c99fd3608bfd7f698c11863d06b8517b3ea5
1166, gasless, no budget, payer1, 0.011433, 0x9ab1a376701104605ef833d1d73edf3fe5b24022c280bea55b6a3fc39a16d45c
1167, gasless, no budget, payer1, 0.020078, 0xbdb2467d0d6218721c6489b5382f70f4e2cc5f3622de72d7a384a4d4863ce8b6
1168, gasless, no budget, payer1, 0.013228, 0xd45892d4907d4012ec7ef32402691f1e852bab8e5aa4387f9999dc9d37daa540
1169, gasless, no budget, payer1, 0.015643, 0x0522060604a4eba504846cd0275c02c67378c45a8013a049dda4c82ef25e86bc
1170, gasless, no budget, payer1, 0.028121, 0x4b48db6e71ecb89c146907f1975a8faa114bd28465da2ad7faf9ee22fe9de998
1171, gasless, no budget, payer1, 0.016218, 0x0a96ba590f3796ccfb2f000ef03c49fcf5df06c039b37b1d8d2ba15b981f902c
1172, gasless, no budget, payer1, 0.020791, 0x4d651faaca1d4db5cfa3a1f887807c0000265f3c9bac34e5ccc341ba04e45af1
1173, gasless, no budget, payer1, 0.010879, 0x0cffb039ba0c6741c01aac22345b1e56aaf567cc4555e1cd2d70edcbea9c0a1e
1174, gasless, no budget, payer1, 0.028816, 0xbdeb1586c3e410a516b1d8cd1e638a38f9ed48ace687ebe97b1cd43394c9d392
1175, gasless, no budget, payer1, 0.028687, 0xef16de7a96f5e61886b2f32a0fe06827907d06ad0319dde486f26ca23edff505
1177, gasless, no budget, payer1, 0.019897, 0xc260e44ac1f9f6778ac20cf647d4f2c756c0b519b2aadb3a7d23ec798c461afd
1178, gasless, no budget, payer1, 0.023508, 0x8a5d668397102fb2a42612e531e170e0fa2116e3f16226065c544ec9aa462f42
1179, gasless, no budget, payer1, 0.024467, 0x8e08f5264842bcb9f448ade4d8b3ffef54b38b8471807b5575eb3b4e19bc62ac
1180, gasless, no budget, payer1, 0.029418, 0x53521ab97bb59f8df17ff93a8879c1c4b643de2edf46059a6962689d7ca453bc
1181, gasless, no budget, payer1, 0.020223, 0xd5d716f8ca08a96d107eca0b43a0627d80e222cfbb89c637299d686218f58c4a
1182, gasless, no budget, payer1, 0.027160, 0x104a26aba6452732bca3d7e21996b73fab3c5066160a32b3361a33762072ba0b
1183, gasless, no budget, payer1, 0.028064, 0x6e01aca30d103c885169db364ba848f1dec451279536373a9bf9af6e1ee6e357
1184, gasless, no budget, payer1, 0.014661, 0xff312bfd6243d5e80798936c44a1a90d51045f9f2bc5c82e566fb63eb0032319
1185, gasless, no budget, payer1, 0.022326, 0x7f5b9443d8fef53d23739e77c99be86b86b9421ef6dbdecdda4254dc8a276de1
1186, gasless, no budget, payer1, 0.012287, 0x2562901e93c42773b6733cc8fa946875ff866958f2fc98db1cb0064fff0a6f6b
1188, gasless, no budget, payer1, 0.016888, 0x932b7809cb3c31841cb56fc5638b7d9aedff6e0d5fe4ae67cb8e4fd3b1dc2c87
1189, gasless, no budget, payer1, 0.017910, 0x5ec1b9ad5519583bc99bc0f72de4be9a355fce57d7cbc5b5e247b81f20fd5133
1190, gasless, no budget, payer1, 0.023592, 0x94340aabb0175edd5f5d144ca4e86becf18d206a0a0c956cb1b6a4d4a0f9c212
1191, gasless, no budget, payer1, 0.024947, 0xdda584e1caa3d17994ba7d8c37c785c3820d61c467fefab33f76989542a60f2e
1192, gasless, no budget, payer1, 0.013709, 0xaa7f93ac0ed4a4da55b30ed558e79918f24912c56a72025d47969a02b61d4beb
1193, gasless, no budget, payer1, 0.011954, 0xed987479be1148ec486cfc38fc70aeeb57322dca1ee4d826aaebcd1bd4b2ee8b
1194, gasless, no budget, payer1, 0.027252, 0x4a76fe814116e46af63a25905294afcf3e24886f14d0324ef01f4ba1a1b6dfa4
1195, gasless, no budget, payer1, 0.012921, 0x4f6c3347c19a1f17d0fb9c92590561d47f2047e036f6ab11706c80ccd529cbee
1196, gasless, no budget, payer1, 0.022013, 0x431e35860796c73e395d145754f6a1b9cfa4c2efd7d02d01024cf86bd8d81212
1197, gasless, no budget, payer1, 0.018381, 0x0789bea80216caebea9fe4ab4d9dc34ec84812d0f260f092abad443187c70b97
1199, gasless, no budget, payer1, 0.028560, 0x3060dfbc851992bf8339d4221449e23e56de308aa1b4adaf21a4f7257e5aeeba
1200, gasless, no budget, payer1, 0.024015, 0x671190b2656b11334558aa5aef31f01e51db289b8d84c52147f8cbef0b558f5f
1201, gasless, no budget, payer1, 0.021399, 0xff90aa93ea18ff98980c6e9fa5f18c4d573f4f2cd379212f9d4e55dce2bb28cd
1202, gasless, no budget, payer1, 0.010428, 0x2c1ff09ffed9717b96bc3167668a2b3e78e47331e6010e18e64ae9bf8456d28a
1203, gasless, no budget, payer1, 0.022805, 0x589307a70568e968a97001c0bca72f0e973ef9f92edf565aabf417b0c427bdad
1204, gasless, no budget, payer1, 0.023608, 0x4ab813dc19bdd0ba95194e1073208d85412c1b5c20c903ec8af557ce9809e7d4
1205, gasless, no budget, payer1, 0.025483, 0xcabf1e99e8abb9e90f16952955286e378c1d1b61002e4108953565f01645c439
1206, gasless, no budget, payer1, 0.015693, 0x438e8a852ed610255f2a4e9778b2fe9715e0383cd332aec64074e13d9042a00b
1207, gasless, no budget, payer1, 0.012766, 0x9e73e3a58e6bb71a460d1b94f9596e6fa83d35e9ec0bc6af50a97b2e7ddb8be4
1208, gasless, no budget, payer1, 0.019812, 0xd1b3339c810fcd4f2f0237cc7f69d914941258214be12d0b33b1b634724288ef
1210, gasless, no budget, payer1, 0.019662, 0xf1c8621cd9033322e59fd92d07417f185949ade4d2876667538320c9f0f5c93c
1211, gasless, no budget, payer1, 0.014546, 0x2cff1f4e620b5729017e44629a879090371b72672432d196d8412f7ee8b4078d
1212, gasless, no budget, payer1, 0.026823, 0xcce1e30f43651fed13173629759bca911580a2984d7ec1a3e2b54982d182665b
1213, gasless, no budget, payer1, 0.023850, 0x5f93868d487cfc9f5ff13dd3e6b768adb41c3b5031a64f7b00784843560c1919
1214, gasless, no budget, payer1, 0.028069, 0x9045e3aaf3814867a7158f2a454f43393dfa42e7c7559f28a8bb372ef3837bbb
1215, gasless, no budget, payer1, 0.011269, 0x01ce2c9b50a7c1322423837518e3edb8aca6091fecd2e2a7d1837b8ec432d8f3
1216, gasless, no budget, payer1, 0.012135, 0xff943428cb84b5a3d572b780dbb93a95825789d4e3c00ecb5a047e9746b4f590
1217, gasless, no budget, payer1, 0.017918, 0x2e0e1c8b3c3295a31ddeedbd1d4dfe52e25c2090b63686883a5649881398ca8e
1218, gasless, no budget, payer1, 0.020651, 0x4316e11e1e78b986ab66e32ea2ca2fa7161884c3fef4ef04cd7842c231248bf3
1219, gasless, no budget, payer1, 0.013975, 0xc23d722a05fb359500b8ea76abd3efef0974bdfc038a017b4fed7e7ee53a9e4e
1221, gasless, no budget, payer1, 0.017715, 0x8a2c2869979ce681a65549e83c97b56208eca91ce8787f7db0aed9a689f48e51
1222, gasless, no budget, payer1, 0.017338, 0xd4c132b2752abe8ee5bbba9e84d79dcf38947376cab4720e5d0603370c74f3a4
1223, gasless, no budget, payer1, 0.014016, 0x684e67a5a421905b673b9f5193ba4ae98cd807c49b90b9c544939e72eb38c5f2
1224, gasless, no budget, payer1, 0.023067, 0xfea4582bf5a4bf96b689509950f124617889ae34fac31c5dfa9215e745bbd47c
1225, gasless, no budget, payer1, 0.018570, 0x601aab61687fab2c4d8132d62c3dc850cfb407de45a68868da171d52986ccc9b
1226, gasless, no budget, payer1, 0.016753, 0xb01fab72667e9607e33a8e73af16929a06ce9c1da009664512d246e5a987801b
1227, gasless, no budget, payer1, 0.017096, 0xe9e99b40efbbfc1a359f8a8aa93a131a17a1ac23bcaa537d93a55808970b9ba3
1228, gasless, no budget, payer1, 0.015977, 0x5bcddd7bb002fae0cc1ded792ef60ecaaeea89e35047d4c4062fc1055aad5418
1229, gasless, no budget, payer1, 0.011865, 0x152dc353b64a5ca86e9d8db05335e15b2ce38863443d1ef858a4bd203f3b7bef
1230, gasless, no budget, payer1, 0.025530, 0xc96d756389aaafb279e4efdc86844fd198080566782e85dfbcdac29b3a201bd4
1232, gasless, no budget, payer1, 0.013175, 0xec6e2485f797723bd6a609ae06f66af22d7d642eb4066ed78232327879fcf161
1233, gasless, no budget, payer1, 0.025855, 0xa47f6e7d97725ef0a8ed79a1074687ffd9e18f28d11554fb8a360a5d06ab59b3
1234, gasless, no budget, payer1, 0.023225, 0xd8ddc92c1e71de0b2b4ddc9195254bbd2f1e47e78ec7c988661f0131fd1f7f69
1235, gasless, no budget, payer1, 0.014364, 0x22ea140f975b625c870b5accf8e666981c5a055d2c4b6301194677ef10d01323
1236, gasless, no budget, payer1, 0.021190, 0x0805ac5d8c13f351651fab62253b11a27dc67a6c93dd885038be50681974753f
1237, gasless, no budget, payer1, 0.011053, 0x521a502ff0f3b52b23dfeab4de8fd72ab737ab6fc29e7a653bf86918e6620188
1238, gasless, no budget, payer1, 0.019691, 0x17e897bdc93060a910d05c05b248bd74e120db6112ffcb52247cb87a5127e64e
1239, gasless, no budget, payer1, 0.010301, 0x3090306d364f78cf723a128f640d6ad094089c569f35425b9ed717798b4fc159
1240, gasless, no budget, payer1, 0.011450, 0xa52d9a289ba3a2e67977131b1c860b1e5cc554d93a45d3e900ed21ef2433427a
1241, gasless, no budget, payer1, 0.026855, 0xb7a3a8b17312be807f1e93cd140e80875e8a0e177050e0c0ac83554e1f85f703
1243, gasless, no budget, payer1, 0.013046, 0x62cc58b66716a4a46be66720d97ac9bbda02f16b452d739c5b79dcb463e3287d
1244, gasless, no budget, payer1, 0.012333, 0x47cc34fcbd29c8d448fcd0703d970da91320a84cf8037bf3c08da7f0efce85fa
1245, gasless, no budget, payer1, 0.013140, 0x440de2a0280d975ff7a67017dba3695e4a564efe7d8713e995d82b26e234c5ee
1246, gasless, no budget, payer1, 0.026146, 0x7237c0697d9337e62ce74d7a1d8ed167c23942d20145f1ce4408473672f93ad8
1247, gasless, no budget, payer1, 0.026368, 0xf2182001197b763f62578bf5985d29e33f86a5904c33aca5ac1e7c4240a1e9e7
1248, gasless, no budget, payer1, 0.013243, 0xd69c5281a4c98d3ae8fcd10f2f445663c8528f86819e0c36f67a236ec51c66dc
1249, gasless, no budget, payer1, 0.011516, 0x7c921344d6ac213a76201e74ecb05794d10aecb39e5d0b811a9d39d239f031f2
1250, gasless, no budget, payer1, 0.017367, 0x2cef64e003a7e88fc0123f91d2bbebc24e5d313ec35f95a9b58ea95f6dbee8b8
1251, gasless, no budget, payer1, 0.013137, 0xef97f03e35b9da1925c18f33ca9b740a78b45c49e68d9d03fc440a28c5c0d8df
1252, gasless, no budget, payer1, 0.012368, 0x2505f067547d5c5a03efb8afc5c5da48a977a2ef3007630c7772e9cdff07bbdb
1254, gasless, no budget, payer1, 0.025864, 0x5ad2e6c1c5194fb80c38c5526916dca44b13eebf9cae272da115ba01fce8634d
1255, gasless, no budget, payer1, 0.014362, 0xe7cc7f0461fc332150883b6197010d73d1add6b98c7076f375c2e67dffcb67f0
1256, gasless, no budget, payer1, 0.020623, 0x9e5680979ce12050cd1e9318273e814c976a7ebe8232d569700e3fb2a18d8a6f
1257, gasless, no budget, payer1, 0.024426, 0x119819623773b7bdad5f5392e66c880ed430caff6b078ab0c81431e50d800df8
1258, gasless, no budget, payer1, 0.019306, 0x9614b1945a4bfe83b31018ede962e588a5b15a515868ca4c7a5b5616ff4224d8
1259, gasless, no budget, payer1, 0.016906, 0x5470d96833f408c1fa42df0e1ed851132ed04e6b9c522de0bc97b335127b92a9
1260, gasless, no budget, payer1, 0.021072, 0xb5d7d726d237d476a32123079509d78a1479f2e26b4cb843cfd4aa27d6442ca0
1261, gasless, no budget, payer1, 0.022991, 0x77ae8a60c97938847f7f8b6f08950bc29acbee0c1db26e2cf490f5a34a0a6733
1262, gasless, no budget, payer1, 0.022066, 0xba9ac09c4f1515ff733a14bac0454142f5a71fb0e63fe98d1fce59bfa375982e
1263, gasless, no budget, payer1, 0.024666, 0x096e16113a9cff017d5bd78f724f1497f862c585ec7dd17575b2c281931fac06
1265, gasless, no budget, payer1, 0.016895, 0x2e1d4eeceab21a6e4b6856ddd5cde4ca92ed2d9b9a25b1b4c84891a45174123d
1266, gasless, no budget, payer1, 0.029846, 0x8844e031de7672efffd067243f6902855a36ee53900b4db5184616acf915eedc
1267, gasless, no budget, payer1, 0.011292, 0x2b66b8f3cdae718a324db4d73a6a24d37951c9747bbfb58e4294b0f71a33f320
1268, gasless, no budget, payer1, 0.014841, 0xa5d28bf5b96b98bf8cbb99517543df10c7593450ac38aebdb360ca36b8c8411e
1269, gasless, no budget, payer1, 0.017060, 0xdaa927a1a08066f4a81f8bd2dc4471c79aa78e52aefcbd4305b3117149ef8965
1270, gasless, no budget, payer1, 0.019038, 0xd5e1ac9ff5cf9ee6eeb22f391cfb2f9a8e8765c7da345e53d88006d47b7168fe
1271, gasless, no budget, payer1, 0.027261, 0x6ee6438c66413761120e2dae37cdb8b1dba8f797d97f62cef441a89850236342
1272, gasless, no budget, payer1, 0.021628, 0xb4da14b2fd190b2751168529fb5ea290fd20ac0a1f8d53d81aa7f96558bcb97c
1273, gasless, no budget, payer1, 0.013377, 0x1fc069e059ce9dde51ce6f57499c5d331c45cd504ac6f7c909bd68c5cadd5730
1274, gasless, no budget, payer1, 0.012924, 0xe8c95070aa372fa67cb8b2be8e570b5b4bf7662b7c2a3bf3a360f8dea83aa78c
1276, gasless, no budget, payer1, 0.014532, 0x01b1560dc9ea74849369a3e895fc269b0328603a88ff6e8818fe9c39be723caa
1277, gasless, no budget, payer1, 0.029195, 0x8271b3ed7e9b888ffa55e2b278c0498258d6040336a54f1fbc2da55fc19b4ac7
1278, gasless, no budget, payer1, 0.024370, 0xcd4227bdf06ee441582782f5aa7f71fd69ff0c3031280c1b0eeeb33dadaa8c9f
1279, gasless, no budget, payer1, 0.028501, 0xd04870d208b426c07c769c9da4df9caaae5353a1991e510db2133b40b92e2ce7
1280, gasless, no budget, payer1, 0.027121, 0xd8a1a12c53b784264d2e81ad0268d1928f481a9fe5c4ca432095db608dfd1f9a
1281, gasless, no budget, payer1, 0.013758, 0x897ca3664fa4fb0e3f7322dd6723dfbb95f6b7c8ea10650d8b865b28ccc6313c
1282, gasless, no budget, payer1, 0.015887, 0x77ed6cabb135673054f864198c436bd6bd41920c3576de2e6505fbb914f23922
1283, gasless, no budget, payer1, 0.011020, 0xb38ade33e515cc4a173159c754d7d3f08075a4060b78ccaf21f46bfec20e6fa8
1284, gasless, no budget, payer1, 0.022676, 0x0c80f2d8a7da63e1247ae9ad2da466e614d200037d8ba9379c77bcf80ab793fb
1285, gasless, no budget, payer1, 0.016324, 0xb416622a7f810439bba8c1a9f6b5f0d62185a57d6682bb7176541cfb02ae41db
1287, gasless, no budget, payer1, 0.023724, 0x8a167777a50535c19dcf5a6288ed94db9e8f6384bb30aefa5c23f897c13848ef
1288, gasless, no budget, payer1, 0.018568, 0xa230feb5c3c878951ae1eb74ef6ec40b50f2a48d7742e166c9fa61e8daeb5e5e
1289, gasless, no budget, payer1, 0.016967, 0x59501a286091f03502bf31e35da9b135bcaf22d382e22f0b2ce3fc6901546cfb
1290, gasless, no budget, payer1, 0.014806, 0x6e81bfe090622c16b3f40e65de2026b38bf1b605996eeeb71124bf6285c415dc
1291, gasless, no budget, payer1, 0.015253, 0xb049d9f14ea2cf8d5a3f1e52d051b01b042f1248cccd70e9a033a409da773e05
1292, gasless, no budget, payer1, 0.013017, 0x7c2308a7be52eac88b2aa4f7d6d6751482e9267e658ccd983e9c37effe0c16f9
1293, gasless, no budget, payer1, 0.018228, 0x804f94b0faf354052a0cb641ea76febc47c59cefa8a9d78486a347a4e91d9dc7
1294, gasless, no budget, payer1, 0.022624, 0x4eb4a3f1c7a1b2de95c0853c2e141e966b2226c4de677adcff0dea69496c8749
1295, gasless, no budget, payer1, 0.017472, 0xd5f5109a51d576f71f9d2bc688db9750f751104eddc4721857545b0e09099892
1296, gasless, no budget, payer1, 0.016830, 0x58663c5a4ab2704b1d2e1371619e585d478b128701202a1438263133a068d9d4
1298, gasless, no budget, payer1, 0.026333, 0xc39bb7f352cc0c0d0775f0c871fccb323e5fd079cb2d4056e59dc3005e40cdb3
1299, gasless, no budget, payer1, 0.013378, 0x4a910c228b73296a880feb6f7f74055a63312110fb29e1981c42b211d3846a2c
1300, gasless, no budget, payer1, 0.029217, 0xe747a7c7087d9237ffd29cedc3a8cb2ce8a9e631ef6e4f8c58d91967c5614ad8
1301, gasless, no budget, payer1, 0.011545, 0x1d6097545f95c7019effa27fc786ab030adb373a63cf6ae4e1504720217af9b0
1302, gasless, no budget, payer1, 0.023326, 0xa91565fc469eaa6dff52a6d2a5aa139d282bb607531d6e7d9c3354a0cb014362
1303, gasless, no budget, payer1, 0.015625, 0xd5bb27aa3d3012cf1ac2ada39a567d0140dd30dd352174256be7b28d21cfab40
1304, gasless, no budget, payer1, 0.017388, 0x33a33e1cff9751db0723db3d6eabfd10caff4f48d089d1962e7f7efd178a2d79
1305, gasless, no budget, payer1, 0.018983, 0xcb473f22da224878e2aa6a9f1e18628ff1bd7a5ba10b348e5003233a7a86ae29
1306, gasless, no budget, payer1, 0.028828, 0x6895fe9bfd029a023d51b59f3d7cc9250fe2e9b8e87ccf122f131dd2e1ed6ed9
1307, gasless, no budget, payer1, 0.025290, 0xc7b46a4c5cdd17563d763d2207ed169cfabd65f276edea05cd2e807503c66240
1309, gasless, no budget, payer1, 0.024161, 0x1db9f35dfcdf689c8deaa875c42bf83e438215adfae021ea489ba3fc7a6d67e5
1310, gasless, no budget, payer1, 0.016979, 0xc1c159057132c31eae7540f00de52ccbf0d32b190c5c5863eb20003cc966eefc
1311, gasless, no budget, payer1, 0.016960, 0xe9b3d02d277e1bb28f5432cc0323b44874ca9a0b1aec432bc43b158762ebcd18
1312, gasless, no budget, payer1, 0.019134, 0x9898d4ad2f4a3e9b3a838ddc8377b6c3629669926c08758fe3d79377f5dc70f3
1313, gasless, no budget, payer1, 0.014265, 0x81cbbb73f5998879d1e5a4e73189e17d72991a81b31b2eb4144a4f2a17fb1763
1314, gasless, no budget, payer1, 0.029716, 0xc5c0def49b90631e6cf2d2066e24f2b11184233bff012f729731fce02629df4f
1315, gasless, no budget, payer1, 0.029877, 0xe94049f56afe3bedd84e46fdabe175319fc091ffb4234b0822f1550c6808417d
1316, gasless, no budget, payer1, 0.022784, 0x5b8c0f9d7859445c3973c600f24da5d894d78538570d59d5b2225b63518f1bab
1317, gasless, no budget, payer1, 0.026603, 0x43dd70a9e298cfc2d16a92f31ca57dc8db2ddf0bb07add3e941ea8c007c42e8e
1318, gasless, no budget, payer1, 0.014791, 0x4b0d85ea0344dbe2f2a426d00979e09ef7b737a66e0826236f12179ba9899164
1320, gasless, no budget, payer1, 0.021273, 0xaaea8c6a0ff9fd812fb7a1547f0adf02fa588455a518e0b9523eb180e22a0612
1321, gasless, no budget, payer1, 0.022342, 0x188a2b808dba4e9f00de9e74bc550af70cefe06d638d57e8745daf887dc689e2
1322, gasless, no budget, payer1, 0.025887, 0xafb59baf2aa74ea5db7f2ee3ccf43d858db1fce0d6ce896797b82d634410f82a
1323, gasless, no budget, payer1, 0.012172, 0x5579d8c17a7758f8db7af09e812a3b25472e4a3989de46f90cf004d7bbbc28c2
1324, gasless, no budget, payer1, 0.010301, 0x35ae9635b013bcb033e91a100afd78fad56a959b8891572280b62c0d5ca92320
1325, gasless, no budget, payer1, 0.012807, 0xf820d559c273fc863a2b072a5490694a12fa53c99325a9dcff2fc7f5483870df
1326, gasless, no budget, payer1, 0.026848, 0x5f25883116d885e3a42fb00d4f418026c323283b3013bf3088c0d78e8e58fc54
1327, gasless, no budget, payer1, 0.015495, 0xf4baab1a3a8058899f50b048f712866fcd6d4f84cbd2179f9f9c6025e1d0e583
1328, gasless, no budget, payer1, 0.011475, 0xe1db88c159acd76e3cbc029b352f3759795859802b14f97092fb721f2553fb0a
1329, gasless, no budget, payer1, 0.017391, 0x1a65530162b67e964529f5206f68094f4e97ad2a46b60f07c4b8c74212961df5
1331, gasless, no budget, payer2, 0.026722, 0xb7de1f873cf728cb129e2632ee66b4fe0a8334e9b7c71778db0989d8f7e42cc8
1332, gasless, no budget, payer2, 0.020794, 0xe0a2bdf0c68a550797f9447503a5414705fa486c0ec46501f78c3f3e4e65d22d
1333, gasless, no budget, payer2, 0.024559, 0xb847781d0170ba49d594d15146d168c22ddc4d93521a86312e81de38a2c67f59
1334, gasless, no budget, payer2, 0.018060, 0x91ac0196e6d8f97f6053fe363caf69c23b8b4720f7e5991a456b40c928961273
1335, gasless, no budget, payer2, 0.028268, 0x645ace4ce2ea7ab060677571b818361a9801812e6105ab17fef4858534c575cd
1336, gasless, no budget, payer2, 0.022141, 0x524572cdb6762694a6ec4aee015aed0184e9994bc5f52211e85477de59bd868c
1337, gasless, no budget, payer2, 0.015775, 0xb04fb1e8d2cdbb4d16212b91bc3ca134b832b15afb42d176c3f12dbbb3eec8f2
1338, gasless, no budget, payer2, 0.013850, 0xb113b074c04a784679ca7cbeb52e7a071831d17b1c8e624705fd6df5266a5a16
1339, gasless, no budget, payer2, 0.024937, 0x4f1e5331b40b4dbad1de915762773d2c0ef593da403132fa24de7b0919c25458
1340, gasless, no budget, payer2, 0.019294, 0xf0362d3e3121361800acad720d4474b2aba3d02dc2b73b768fcf94a0fe30b01a
1342, gasless, no budget, payer2, 0.020040, 0x3c46d451b834f502043d657658ef3922c2671541219ed8cde129c6e89834c361
1343, gasless, no budget, payer2, 0.029780, 0x1b36f5199d1d3ada6a5ecd44a92d822db23c6e5234bc3fd89df866500928eea2
1344, gasless, no budget, payer2, 0.022628, 0xaff2dd16801d2c0c89144067b0d7d785beeb2dfde729731641a9dffd3f39c37f
1345, gasless, no budget, payer2, 0.020733, 0xcd270360d5fe4ed7f7e1e46ca630c4bcdaf71a9b608ad08846b7467292a790e7
1346, gasless, no budget, payer2, 0.027293, 0xe282d8251002ce1f9d1a2b80f146e68127f32a734b6f95fae0e21b8baa27ea43
1347, gasless, no budget, payer2, 0.024399, 0x534898ddfeda40a7fd31fd195e14e3859753d6157111eb4714ccd2d8d202d993
1348, gasless, no budget, payer2, 0.018860, 0xb75ee7104764db600f0eb263f4534ae2c09cc8b6c96162adb446e24b40464104
1349, gasless, no budget, payer2, 0.016617, 0x7fef7329edf65b5ab5877e2a45bd4c6e672861d86db7797427e4e7e82f94fa64
1350, gasless, no budget, payer2, 0.013872, 0x212fec77c0df3f510186cee1ff40cb0b1ba5678c705ae8a62bf62b4e47d3c812
1351, gasless, no budget, payer2, 0.010570, 0x6001d862f4ebbf10c9cf4fbd19bd60004d4bfeb306e592eaa87a7e70649f86d7
1353, gasless, no budget, payer2, 0.017087, 0xe0e7fdfd5a5c0680081f98f76675f41e440c4b74883a9a1b413a964efbe71d47
1354, gasless, no budget, payer2, 0.022417, 0xbfb3ef962194c447c618457b99c19a6317b00d997ad7fbc9d713efb5fabd0602
1355, gasless, no budget, payer2, 0.022810, 0x63f402c380860593498ad694ae429d93344e27b2de00133905400b955e333b05
1356, gasless, no budget, payer2, 0.010307, 0x5dd873bec0a17c219b9acfe09a196379af25925042d2fbad4070ed37cafc05e0
1357, gasless, no budget, payer2, 0.021718, 0xff757da67e246972e6ffc3ac4f04afa4964f85d34bb145ce098bb46e3dd4add4
1358, gasless, no budget, payer2, 0.026891, 0x79e325c18bc9f99e6679734cf2b1279a264735fe6ccebce6dca44e5fae1468d2
1359, gasless, no budget, payer2, 0.015784, 0xdd3321001fdba2d19a39e8d41eafa0345184fd9df80caae33e30604677b20993
1360, gasless, no budget, payer2, 0.027475, 0x9a0a2f78d6f139c5954c36a2f7bd343ba0d54cbed7d227ed7f6f23757297b618
1361, gasless, no budget, payer2, 0.024782, 0xe170cb40fc30ebc66fceb6409fdd1d84a22e385e0463297d2484d57c1369075d
1362, gasless, no budget, payer2, 0.015190, 0x20c80a3a32109e8e7b8c63a16c18390e3f7eb5d1a1e2aab1163d889c0fc01be8
1364, gasless, no budget, payer2, 0.011466, 0x65082490698cd57df244bf2e5a7d3b64bb52f1c5b43fde4253f3f836880710c5
1365, gasless, no budget, payer2, 0.021757, 0x76b058598f80b89ac14e3ea4af343388d7ea25f2d71e9a511d8e37d779637849
1366, gasless, no budget, payer2, 0.019942, 0x68f82bb9550482c081871a9584edcaecda44a60eb409db5c4792ff315a4475d8
1367, gasless, no budget, payer2, 0.022755, 0xaf6a393397d247916ec4a670b2fb7a0c60900035d809c6ab2c8fc537a3402707
1368, gasless, no budget, payer2, 0.014567, 0x78815b0e9ac3084223e9a7d4c696ef170822fdf5a81266d7a746b7dfb9191c0f
1369, gasless, no budget, payer2, 0.026347, 0xc1669cf02e8b7eda09f379e5bad1a009bc78c94529cb595835c42d2e75d0585d
1370, gasless, no budget, payer2, 0.026684, 0x8eb14e435332db57dc7fc1fafbdf50ad3b39271775ea3c9a2bada3cc92764b96
1371, gasless, no budget, payer2, 0.016186, 0x954e3429ce41587c55e9ee593ccb5572e2157c7a852e7f02ca41922f36aea797
1372, gasless, no budget, payer2, 0.015367, 0x8490e07b1b2f56cc46235030df243605bef2ae10ab24a5c3093ec2de9a46be41
1373, gasless, no budget, payer2, 0.025057, 0x18759381e27af08e131a268cfa55cb0d7499570e6c007ed6463afe535bb0bfde
1375, gasless, no budget, payer2, 0.026224, 0x7d087d617558282cc645197ed780590750e50614f6a8816c58fd363dce97dfa7
1376, gasless, no budget, payer2, 0.022776, 0x0527c2bff152a845c3b85e9a326a4192d19297a472df0aeb0c3dff647f0b892f
1377, gasless, no budget, payer2, 0.015984, 0x55d4f3b5214ded024b56375d6a14821120dd113a4eaebf53d9cb04c1964a3c5d
1378, gasless, no budget, payer2, 0.027752, 0x4e96b9a12c4e4e9198e20fd57558e347ecdb2d25d53f2d5b97ce06082fa49bcc
1379, gasless, no budget, payer2, 0.026141, 0x5332ff4842a2911c4d155b50b56dd30973b6c9c6728878528005682b12a9e9d2
1380, gasless, no budget, payer2, 0.017847, 0xe7e773cd4aa7ed5892265a1a4d15fb1439c2ce0a46053a7b287c92d24f835d38
1381, gasless, no budget, payer2, 0.018578, 0xdf4c987f68825e0558e214d0ae533d504e71ddd82bb11998499a84bbbbd6dfd7
1382, gasless, no budget, payer2, 0.013500, 0x1444a3859758f547d4168f5b506f0748a6ec9a305dcfce83e63da306f2ef02d1
1383, gasless, no budget, payer2, 0.016198, 0x744902901e8e79ceb6e29837126083eb7d041882f9b14e2bf1df7256d0b24782
1384, gasless, no budget, payer2, 0.023599, 0xad9069d5b2f2d4443c6cb3dbeb36b9e0b10d7d81bf1a3b36fadfb4af3f9818ce
1386, gasless, no budget, payer2, 0.017146, 0x20d14032ca84471ec8616641d26227ab76dc08de07c0f22b0389a56fd12bc4ec
1387, gasless, no budget, payer2, 0.028437, 0xf33effd1f54e705c0e5eaa836c54a21a044c194dc6787a6e470f5432abdc33e7
1388, gasless, no budget, payer2, 0.017755, 0x5e6fd779c561025da8d13b80616b1b171e869654fb12eda036937a37c6f74965
1389, gasless, no budget, payer2, 0.018542, 0x3c61e891e6c5900ed50f3cb6da010d0a7784e676110fe997008591e69187a113
1390, gasless, no budget, payer2, 0.019819, 0x5c382440945812dd03a39979f90b63fb1814d2339799feb5a7be0c0624ee3a6b
1391, gasless, no budget, payer2, 0.019188, 0x1be22c42086a84ba291e8400d857b4639c6a8458905974f1210117ff376e63c3
1392, gasless, no budget, payer2, 0.013635, 0xb64c68d53443937b8bc04d46d8e09e95b6ff1f339a5b5e743d86a16c57692bd8
1393, gasless, no budget, payer2, 0.015831, 0x2e900a0bafd655927a5c341e3cc6f5d3e69c78f81492e30ec79e65c43199a7b2
1394, gasless, no budget, payer2, 0.012469, 0xd08d07d074879526ffa26ed5c032345f7743d74cf0cb3d15a9a41e30e278bba9
1395, gasless, no budget, payer2, 0.017018, 0xb02275522f62e7d7594552fc6a0767d4b254b6db76c62b6ca18ddae120d1f05e
1397, gasless, no budget, payer2, 0.018496, 0x762b68fc8f088e7ff3cd8b902a44b995d70528917baa7663cd106ccedc42b976
1398, gasless, no budget, payer2, 0.016474, 0xe6736a59f3e84978e574bdd45df15ff7c3e98e9b81d9965e84a1499fb0946c1a
1399, gasless, no budget, payer2, 0.021064, 0x0a77cb3a48602fac3328a32caa74541b3629713f5bf427b4f7c5cd5aca0b30b5
1400, gasless, no budget, payer2, 0.020117, 0xf3f09a587f020f2465aac6495e008615ab29e1ba6d45fec5ba3cf825da33e51d
1401, gasless, no budget, payer2, 0.010900, 0x89744d040c0d39fcadb7feb8514f4c7e5165f2682a06891a5189374b3524fc98
1402, gasless, no budget, payer2, 0.020048, 0x602b8d4f2f8c85bd3cb9845437d4072ddfd4b2d7d0f71e9bf25f4c2b31398d98
1403, gasless, no budget, payer2, 0.028039, 0xfe289a34e4f4a0ef36524b51be0c6757ef20ce634de881dc009da8283015963b
1404, gasless, no budget, payer2, 0.028460, 0x896445691f0be01b70df9a0b1e9d87e47deaafbdb4782d30dbfd9393da95eca6
1405, gasless, no budget, payer2, 0.015994, 0x490db7b6bffb043315794b257c5469a8a0a94a6788f002c869315ced7f94b301
1406, gasless, no budget, payer2, 0.027466, 0x75066eb3e2443496418585641e437cfafa18f07b296df31ac7d1dab804a3da3c
1408, gasless, no budget, payer2, 0.021928, 0xd994c2c41301089b92340b14129e968a1a74a4dc0e9c2c438667cbb2eeffe9ff
1409, gasless, no budget, payer2, 0.021129, 0x09f9fd2a8a7f3f54e36b919ff74eca686194e361d86aba0bf3ab9d093af71fd3
1410, gasless, no budget, payer2, 0.020606, 0x40b199ea5b336e5bbf8f9c50df37a41c3f70e65659c0f3ea97db881b144dd14d
1411, gasless, no budget, payer2, 0.018904, 0x0bfdb66e6aff3335048b9c26c47cc6b66c56039d5b539a752a447a0ca5234a5a
1412, gasless, no budget, payer2, 0.022419, 0x548ab1e70f733d76320adbddcfebe794a4bd31bddc803bab2894ed4e1a2364a6
1413, gasless, no budget, payer2, 0.013368, 0x5cf7f9203fcb5fe1efa1823e045053ac89f2e1308ec801c98c67a061f01ca817
1414, gasless, no budget, payer2, 0.018382, 0x29bb63b2678ae1dd0e919df9462972c26833b94651f0664b4328f8630d88c6bb
1415, gasless, no budget, payer2, 0.022971, 0x77e12f20740f52aee54bce6ca71106f50254bc88fa295cd752f27b86770aa8ca
1416, gasless, no budget, payer2, 0.013741, 0x17b66529ff129f1fc1547704b9b75f565f7a2fd5666683d51ec2e318cf510396
1417, gasless, no budget, payer2, 0.026862, 0xc9ac992dd6258bc9f5429bfb1b7395f0ef56f31b9daaac2914461018a6a368bd
1419, gasless, no budget, payer2, 0.023035, 0x87ecf34a4f9a9c92ed2b31672843c81c317611747942d222d65967e94045dab1
1420, gasless, no budget, payer2, 0.019205, 0x18c5bed9482cc973832b8749f9f52b017a44d0dff1099df9cc8552298be24972
1421, gasless, no budget, payer2, 0.016572, 0xa5bf14a7dc671ca73af89393d0930b53f660ff02bde8f99df2f33d8b0d45d735
1422, gasless, no budget, payer2, 0.027874, 0x8123eb88881a1a5cdeeffa34822a1ee6d625af0f8aa6db406da29755131dc743
1423, gasless, no budget, payer2, 0.028556, 0x16f6ccade0f0bae5d353d189171ee8e1ea3c8b15b54f43a1d843b998ec59d461
1424, gasless, no budget, payer2, 0.028423, 0x165bc1d6d4e744e8f286e394c62451d62954b3839ca94134e0f36f938504bff9
1425, gasless, no budget, payer2, 0.014566, 0x257a88154d32e9c4c86970ae00a8c9ce92fa9034342ee143a89e8ecf3ba0936d
1426, gasless, no budget, payer2, 0.012669, 0xe49c062b07c49270be2132e6d946924b2a1b07999fb2a577ef48f81dd8f1eb16
1427, gasless, no budget, payer2, 0.019353, 0xcec4fdb8ad436fdc1a4537c1a0dbe01d4d0c76eb1857af7254b51a522af4bf97
1428, gasless, no budget, payer2, 0.011940, 0x614859efb9308f456245cd52b5adea3f03fbe1d9286f63f48d6799ca07920013
1430, gasless, no budget, payer2, 0.017653, 0x6a39c530ded766fc2ab70565ba088d9c99eeaf8e0c937fd03b6af0bac90388c3
1431, gasless, no budget, payer2, 0.012149, 0x08b0a2c4e60d05380fd1728b55466a666ca690ae6734c971897f6b7f340707a2
1432, gasless, no budget, payer2, 0.015516, 0x465fea513bf0f946a69bd22a81d2e5728b2580691ed5cc38dda7d9b8a4d07c96
1433, gasless, no budget, payer2, 0.013040, 0xd1aa1f4573e804d99a01f0ec967b1ba28dfcc2edf0ce2f99f70f46bd0b0ecb95
1434, gasless, no budget, payer2, 0.017461, 0x34373d0c83a91427e4f0a9fd904ae2a2b345e12b6381005549ef78c10ff17823
1435, gasless, no budget, payer2, 0.015506, 0xa31f6cdb085ff4282035c21796370e5cfbd33ef8fbf65492452bc1be11e5fb56
1436, gasless, no budget, payer2, 0.016106, 0x6553c0cbd33c0818b3e465eaa394275f19f7c13de8ab498546271b71e4bf112a
1437, gasless, no budget, payer2, 0.021660, 0x690e3221fc43a965fc840555302022ad5859f1d76acf754bb31dc1788f18cc71
1438, gasless, no budget, payer2, 0.013611, 0x55c864cfc9212c20cc85e0fbac21822032cf486065fc218a40ec8d956215fbef
1439, gasless, no budget, payer2, 0.017417, 0xf8a8c96e16406c4eb1bb7ae8a65c74b31e54a1fba7afe29a8f2ae43ba706e790
1441, gasless, no budget, payer2, 0.020045, 0x287ff69383ae347540c2eeab2f31b13a0c0f9f69307d4c5b08532712a6f075b4
1442, gasless, no budget, payer2, 0.023149, 0x5288aa674743c7f1f6d5dcc34733d15d2d1505b6fd420cb9a53c8d0cc6e0a111
1443, gasless, no budget, payer2, 0.022903, 0x9e1dab98a3ccc176aa5b9f091fbb977d95dd0be628065fcce9d60d7783adb099
1444, gasless, no budget, payer2, 0.017232, 0x5b3f0a730d856733c01182abda214c9cd260ab09ae8b0ae3763fce528d9596fb
1445, gasless, no budget, payer2, 0.014694, 0xa92ba81faaed59ce4c7c3321fa877d5137b9e3088be61393c637507faefa6f4e
1446, gasless, no budget, payer2, 0.029019, 0x71b270a78d8d557275c9fdd5695cd97184de675868ec5064ddb5ca4a3d64276c
1447, gasless, no budget, payer2, 0.016830, 0x1934feaeba0c7679c9c4b26a11f1f4555e0f784085216b8a269061a720ba5f83
1448, gasless, no budget, payer2, 0.029318, 0xd15dd758bfafbe527d292e969eb075956206aa7bef7f3f2be988a135baf41f77
1449, gasless, no budget, payer2, 0.027167, 0x578856513ca6170044324110459242d45faa7f75cba4b191b90cc1568b71a923
1450, gasless, no budget, payer2, 0.016381, 0xc586c8349531671e6289a43368c792b54d150bff8a6368b5114eb81efce54b80
1452, gasless, no budget, payer2, 0.022900, 0xf2280b17ee64eb8748c28f69d9667c3ee3d64803823415df0feca69566bb4427
1453, gasless, no budget, payer2, 0.025991, 0xe332f51994b8cef71ab7dc45c4a8d33072749a127a3e1a40d174da85f8c02688
1454, gasless, no budget, payer2, 0.011630, 0xe3cbbd598b80eaab67475ed82d54f4524ac518dfea94b612ee7186304473dff7
1455, gasless, no budget, payer2, 0.029817, 0x1fdb36c419804e9d0955b0e5c214a3caff20c95798e183f22c00aa112968d6ad
1456, gasless, no budget, payer2, 0.023616, 0x5147ae82dc8b6ca6c341e689aac1629d5871802b850f4603f2fd013cfb4fd456
1457, gasless, no budget, payer2, 0.028551, 0x8bad16c040945554f0318462e01c718de4e5615ec5317da7c03c3f5ac3067c02
1458, gasless, no budget, payer2, 0.027464, 0xc1f16fa89a4e411e2e8537e2283276e2138177e3f9be405a8b899be9ec3ab9d4
1459, gasless, no budget, payer2, 0.022902, 0x2ec4cc04ce948061c2ef5a57bf5f2fbf9b0500fc6f0a827c08be0b257a61f403
1460, gasless, no budget, payer2, 0.026071, 0xf1de13e8fb4496e25af33a2ed850b40724530a34529ecb320f015ae1a40b1c1b
1461, gasless, no budget, payer2, 0.025785, 0x4c6a0734617265fdc983e55d4460dc6fa45b76d39b64658e8a9957fc949f00fa
1462, gasless, no budget, payer2, 0.017612, 0xda61914494469031a83ceb90b686381d2ea36599cecd963379ca63c701941832
1463, gasless, no budget, payer2, 0.022163, 0xd184252b545fc2080617b5755e199debd95a859cf6e09d826db08d96c015f10a
1464, gasless, no budget, payer2, 0.011847, 0x32bb2e254d575b20c3b46d643c54e8aa220c4bf46e3156476acff740e3af33b0
1465, gasless, no budget, payer2, 0.029441, 0x7787ec0d4dee19b377e2928fb0d95d1e65b8de7af723a37565a0513bff0aa7f2
1466, gasless, no budget, payer2, 0.022393, 0x8442a5988850d5ab8d00c3f631e502c3ab5f061a1d171338cf86927e01d84412
1467, gasless, no budget, payer2, 0.029976, 0xa9e2a0f7d7e339142a740dd2c21163a2c0f2ee78663d2f2daf909c3656cb0886
1468, gasless, no budget, payer2, 0.022337, 0x89a2de3c125d575d5a025e8c582289d411063314e5c61a8a2648a4271c83a3d5
1469, gasless, no budget, payer2, 0.022567, 0x9e1fb3837948846ee1b9bf5a63c194c574a7532b1ca7f55c3962a7848c827b3d
1470, gasless, no budget, payer2, 0.026570, 0xe32436178975d69f901a998f7b91cd512f99260ea05c073ecbdf27904eb77fb8
1471, gasless, no budget, payer2, 0.015785, 0x73c96846a18713105d397fd8a42e13e13bd18bc56495ed0d11574f7664521f59
1472, gasless, no budget, payer2, 0.017466, 0x3bdbeafce2a50be0d00afcd2b3092f6db1562882edbde88972e1294b68b1f45c
1473, gasless, no budget, payer2, 0.026230, 0xc13234b138c2018468b7c4b08a31c3ad5fde48af4bc81514e1d8dba95a9fb88a
1474, gasless, no budget, payer2, 0.018311, 0x60e2aa36649f9fc1188d45a23219bf8063f3c64854341ca1153c46221cac0ac4
1475, gasless, no budget, payer2, 0.029591, 0x3147166e0df88c539fa7222b59a3ff75a4beb18e2e566795b7a53b73b9353ffb
1476, gasless, no budget, payer2, 0.026650, 0xa33fe2bda8ca339d82c022eb432e47fd6d286bd1de59689a3dd49405e4ec1d03
1477, gasless, no budget, payer2, 0.015658, 0x7bd6bd8c9ea7627f94209b6e48e60fe006c43825a51ebb2ab9f9078aa5f610cb
1478, gasless, no budget, payer2, 0.017096, 0x4c2e43d9dcbd984ced0b50b23d502b822906e56a521aa777a296e7f37acaf0dd
1479, gasless, no budget, payer2, 0.014885, 0x3044fbfc1d5e8c6d5297e1dc01762a5139faca06fa6e60b911fc37c177947df2
1480, gasless, no budget, payer2, 0.016647, 0x0df08bb8ffa1ace012602570e739420c931ea08b8d4c9084fd413d4114309dd8
1481, gasless, no budget, payer2, 0.027451, 0x380946b6239467b1a3387dcd40688755d270573b076d40efca28cff78054d044
1482, gasless, no budget, payer2, 0.012495, 0xc1d025214ed83c464d76c419a92a2e234d92b908e850e57e38713b98b7a7b5b0
1483, gasless, no budget, payer2, 0.014829, 0x200516befa92bfa2982631d355463962e1c2f91c42a980541da37de81a72f9d5
1484, gasless, no budget, payer2, 0.010086, 0x0d2f919e857f2b9e4d6d8a5e0877704526b91dd10e7827c748f1391ddb0b0892
1485, gasless, no budget, payer2, 0.017935, 0xd1feb66e4492816716561414fa4427e77f77ba1ddb32ef191c37f7c2947a8ab0
1486, gasless, no budget, payer2, 0.023994, 0x74c8fde9f5133123c8141a2a5803a21e7d1316e05ac5e4aa105fbc3c9d95801b
1487, gasless, no budget, payer2, 0.012527, 0xf7bb692ac6143b333c3ffa1eb143a951dcd9053d55f777fbaa58807bdb2e7cd9
1488, gasless, no budget, payer2, 0.019550, 0x0b9084615dcc1b7f72d669ff353eb97360843d633c9d97f2f514fc58b76a65b1
1489, gasless, no budget, payer2, 0.023815, 0x9598a27190d7a57d626999baf4f2bd02e0f0c79304d5e0dde8ead7fb351ba749
1490, gasless, no budget, payer2, 0.015580, 0xecae17b1bac3ba02df8a964040dfa80941a133185d0c3694306cf6f68f3fd673
1491, gasless, no budget, payer2, 0.020737, 0x06b98fd3c7b4b8c9edc28755489ea5e27748e74809d6fe186292de5e07e38cdc
1493, gasless, no budget, payer2, 0.019549, 0xdba4f74f44d79973338bc589900a02a2cfbcd9b3965b4f43d5e47f379f54559b
1494, gasless, no budget, payer2, 0.010439, 0x31a8d9f5108a3fd212aba36657089e5e322edb5808eeab2e1769eb25e0c5905f
1495, gasless, no budget, payer2, 0.025934, 0x3c7f30063aaeb3145fcfa7e4ecc63eafd30078993752e5ff1d01d76a9d650951
1496, gasless, no budget, payer2, 0.012430, 0xede9beb1b268b721266e663b26af018c661cefa9983face8ebd858bd980b7aae
1497, gasless, no budget, payer2, 0.029658, 0x0aafc0e05b2d1da2ff8bbcef88df70b324c4adb6f6e4aaf3eda1ccd79baa08b5
1498, gasless, no budget, payer2, 0.012241, 0xd281a18739c543c80c0a5366b07a274d0851c80ed712b29e7d43ca5ef41e3ab1
1499, gasless, no budget, payer2, 0.026929, 0x56175d1eeadde81baa2cacbe1f46012003c642c5705f512b5e7ac378af11b376
1500, gasless, no budget, payer2, 0.015251, 0x706e455225bec357bf0a0adec807fed14c157d246f8744cf9d197ef27c459240
1501, gasless, no budget, payer2, 0.022742, 0xdd4a6ea5fc22ab2888b259b1bf330802ffdc3d94a7223b91b73a53b68fa7528d
1502, gasless, no budget, payer2, 0.010735, 0xb2785f999859175cad334a6a064c0099e860123f8f8dc9619cb97463e1b42f5f
1503, gasless, no budget, payer2, 0.023518, 0x2058e092765129f496f00364821fc1c94488aba6fda2bb866387c2815f0131f2
1504, gasless, no budget, payer2, 0.015468, 0x9ecb2b217d3f2f005fe7f2b2b019b140484e4447a7a297faa316656141562d7e
1505, gasless, no budget, payer2, 0.013761, 0x144145f28aee10b2874c08b0a3d2eb286344993869e2f1943854c5abd9bcf3c2
1506, gasless, no budget, payer2, 0.015147, 0x9e3102086254728b06c80a84ad0e40d12a121205303fd3915de397480db55b01
1507, gasless, no budget, payer2, 0.024718, 0xc2568a5d85cc2d15a0700d17fbaa1697b6543091f39a2442ff80797e357465ce
1508, gasless, no budget, payer2, 0.025707, 0xfe2e9b996de4845a0b056e1823c2df58e7a9aa6df95c2a7bf2d2a36bd8f1cca2
1509, gasless, no budget, payer2, 0.027887, 0x24cfa7c5d2a1ffdb741237b0d5a491f85ac07a1f1957aa3e70dcbb4bf7ea0dc5
1510, gasless, no budget, payer2, 0.010378, 0x173077090fa8574d60c37ed251f991905f15700acd58356f0c43e83562110aa9
1511, gasless, no budget, payer2, 0.024317, 0x997b11e9f337509f355f3f23b11cdde462307dc87e202aa4342eda4da52ff9c7
1512, gasless, no budget, payer2, 0.016914, 0xffa0a4c1de296ef70b7b6ab17a922c25a21a3bbb98a4c4b2d9761aad858bd00d
1513, gasless, no budget, payer2, 0.019282, 0x9aa684432bf70efa0ed032c631addb7d9d7feca80c7bc351183dda72d112b7f5
1514, gasless, no budget, payer2, 0.021418, 0x0288e507da8332cf3ffc3bb0358cca606a65025b39f60f82cb08a30b6a49f83a
1515, gasless, no budget, payer2, 0.027298, 0x4afe1fe8709106b437a9de04a7a4c016881e234b2769714bca9eda3000b637c8
1516, gasless, no budget, payer2, 0.019836, 0x4574e224dc69a48219dc5fca433bfcbbf665eefa94c20b023810fe9620eb4434
1517, gasless, no budget, payer2, 0.021208, 0x7797ac6e18e32ad5e65af0a684adfccab503e12c6c40c1e4ca2c1b15a59da14f
1518, gasless, no budget, payer2, 0.013961, 0x8cbebec6e5c04d3e41ec395874d3399299e14834a98cf8c2b4a7db91033c2782
1519, gasless, no budget, payer2, 0.023346, 0xf917344616e6f7711207ade8d1e92c43f966c81806565f53367840d62650a638
1520, gasless, no budget, payer2, 0.025452, 0x6a5e6984f02a9c53ae10a2ddd3bd0b6b4147b07e1f816fd2739688efb62518bc
1521, gasless, no budget, payer2, 0.010639, 0x13c3c7a1d7f3c3301f1d985baf58417e3286f55c0286b268b9082af285dc7af8
1522, gasless, no budget, payer2, 0.011051, 0xf6eafec17b828600a67a28e44087cddd63e8dc921ade46d71d3a0616e92779b4
1523, gasless, no budget, payer2, 0.012246, 0x6c8281e95ffe7e51b90d7d8627567f5bf5730eafb7819a6b85864449dcce6c04
1524, gasless, no budget, payer2, 0.013410, 0x275a6d75d10e504d59e66e2a6df1cf57cda71db3b8760c446a00ecb08ec48a25
1525, gasless, no budget, payer2, 0.017188, 0xcf91e70457aba74e476194b7826494082a03cde17cbff5032eae824f73eed202
1526, gasless, no budget, payer2, 0.022881, 0xc3575cfd2fb9448a58a5da4c029af58f5ee9814da4501246d756288402b853a9
1527, gasless, no budget, payer2, 0.025824, 0xe0024f42dcda9079194654f7553b2afdb1c6858166b890819cc12ff369a5d72d
1528, gasless, no budget, payer2, 0.011840, 0x8f72d2496c736e00045ad4b415ad496203a53c49929e1b854a7c6f7f793a512f
1529, gasless, no budget, payer2, 0.028695, 0x48666edd925336a9ef486ecc4d9ad9cf2df331027e7ac18cffa80171d25b8d29
1530, gasless, no budget, payer2, 0.028439, 0x5f12337eba0686b16d7556ef85e0a7c4a302a4041b629702e55afce1d95802ba
1531, gasless, no budget, payer2, 0.022654, 0x3e11aef808775732ce5a100d5ca0023c956c7d25aecbd43ed89651683852ec9a
1532, gasless, no budget, payer2, 0.029920, 0x92761a4eb95a793deddada3dd5bf87757a092030b397470d1ce8d9b3167f0623
1533, gasless, no budget, payer2, 0.027415, 0x5bff06a7bd1889f073e6fa42d26fa2a7eb4f580e9605a6bd9b3df6e950096792
1534, gasless, no budget, payer2, 0.018639, 0x3e0b3eea997a8e13860b4252c6f1998becfdf638634345b8f3bc0383857816dd
1535, gasless, no budget, payer2, 0.014317, 0x8c8321343496fb2ceaa4434e5e6907b31bfc0d4c18001d326cd65104093d6ea1
1536, gasless, no budget, payer2, 0.028361, 0x321416854ecc0c45086f6bf429a588690f03003f2169a5e7edf2f52919773d96
1537, gasless, no budget, payer2, 0.022968, 0x8d3a5cd89bb677cab55b2af4879e2193e734240eb69e9dfdef1030634c6a0bef
1540, standard, no budget, payer1, 0.026988, 0x168dc98ffbd6da9ab25bc6dbaabc34e5d0816cb03b9dd13dc01b069f1524ebd8
1541, standard, no budget, payer1, 0.013034, 0xa5b135cb03a953e04a18c8b7152bc6ec9134950b62cfc17e734469e780237b5d
1542, standard, no budget, payer1, 0.013711, 0xbd43684fa866070855486cd3f2f357841f2dd855d7f124c5cd195c18378ab36f
1543, standard, no budget, payer1, 0.010658, 0x4768b32afb8a34ebb4d3dc82a26e7b83edf0541a306b8317ffddf0baeb229a0e
1544, standard, no budget, payer1, 0.023355, 0x7061a0c0f11d91d5580f728a0f5a1ac2226362968ec13d7f0e08d68e7ad0b61e
1545, standard, no budget, payer1, 0.026842, 0x8279518964811ce4d513fa00f4a683be019942a49eb570507071c17bf274ec70
1546, standard, no budget, payer1, 0.019911, 0x3f8c5b7d6d6dd13786d2fd344d34c147e75d3864928501eed99175e52ed79c76
1547, standard, no budget, payer1, 0.010463, 0x867c9d799b45a3dcef069855637f5fcce26cf9b6d33774d0bc7d2b36e72d6c85
1548, standard, no budget, payer1, 0.028466, 0x276d82daf47671f15ec8d519caaeeede43b69e1a54abc013c62f37f91bfab943
1550, standard, no budget, payer1, 0.029984, 0x1ff276e05f9dfb5a12d1dfdd9b04090c5e60ba99efbfa4f1975582065c189471
1551, standard, no budget, payer1, 0.013873, 0x8830a4989c58afc93d32784f2fccbdd9b43f0425d17b50316eb527df83cf98c5
1552, standard, no budget, payer1, 0.012307, 0x6827cccd6dd20d515d7025d599e81b96dd973c5b0e316355a5167b18e69f9a83
1553, standard, no budget, payer1, 0.011173, 0x7135cc573903a68116dd0b1d2ea072567ff1e4e156fc214d55477c509c96e66f
1554, standard, no budget, payer1, 0.013306, 0x6ebd57893ed318deb3e372117c4929b9a1399f68116fe0e8cc9d9836a57605c4
1555, standard, no budget, payer1, 0.024949, 0x63d2a36b1782ae20d2a9c91a4eba8b74f4f695d5f5e0812b44c3261f14e42d19
1556, standard, no budget, payer1, 0.010647, 0xe09b3898231cae1b1e422f5de286423a68b05ef0a42135f9712e078946961bbd
1557, standard, no budget, payer1, 0.027836, 0xaa529893689729ce70b6831b13828e986852d9eefa97c7e7892d331f555c350b
1558, standard, no budget, payer1, 0.027469, 0x3df08624ab0e10c95a1ef3b900b73e7cc6f914a427983207ca20eb68ade278b6
1559, standard, no budget, payer1, 0.012896, 0xa0d0f6965bff3c1fe51db95e913d2b7e359f5768974595c5b3b6c856917691a1
1561, standard, no budget, payer1, 0.011345, 0xc3126367b27249c117bb55831e7845f86492cd8c5f4fece4991eb7c77e286e5d
1562, standard, no budget, payer1, 0.021829, 0x9493a1e1d3487817b21015b5fa513aa09555e6af0e312de832c3a999f8248ea8
1563, standard, no budget, payer1, 0.020698, 0xd610090df97e9597809453eb5e23c827ad14a396660c6f2b0fb5576958a857cb
1564, standard, no budget, payer1, 0.014511, 0x467d2a5fee6e47580f66f11a5627b0d67272057f7e9998ae3eb776d4225fee03
1565, standard, no budget, payer1, 0.022001, 0xe9928066384bc1e0ece855069fed9f43a7027a74bc33669a652e9f7a23f8c8e0
1566, standard, no budget, payer1, 0.016949, 0x9f2d37403164a037d6576bdae7094cd9410a21470dae1fb82a220f9499aa9fdf
1567, standard, no budget, payer1, 0.015790, 0xb6f71634c710b042de3d0441c10d4c942154f2ab277887bd48253b4eee7e321e
1568, standard, no budget, payer1, 0.025820, 0x32c9374877fdda93b0aecc408a047edbe56cd0c531e40970ef730421fcb4c96e
1569, standard, no budget, payer1, 0.028677, 0x268530f54692dddf8bd66c7db9dce4b8877c6bd0c062d942bd440fd16dd5db59
1570, standard, no budget, payer1, 0.029491, 0x30d856a3f99ca0307e205c17603a57a7e7dc432d5bffc2a50a108b341ff0b05e
1572, standard, no budget, payer1, 0.014180, 0xbc89e08d1a58dc1a84ea30016bdca5f252e4449a4fc87107ecc59f6329702bd2
1573, standard, no budget, payer1, 0.019596, 0xfe2344ff3bff3977710b232a13842f9ca818171480f52aed60185181af6df88b
1574, standard, no budget, payer1, 0.029228, 0x63ea327a6a3933ed08a38cb085832c81ec2e1e74e8428added93b4c6c66620a3
1575, standard, no budget, payer1, 0.013864, 0xa3345fe56aaeef98e038e622dc8031dd5b48a3aee8dee4d46540dbb1247d6cd8
1576, standard, no budget, payer1, 0.017512, 0xff249e306a6e5b1a83b653c5e2600f3205fe65059f4332bbe194cd35468a80c5
1577, standard, no budget, payer1, 0.023868, 0x3478d3e75e52a0cc837199f02d05f32b99449133e3eb9ae90040dace3d1198eb
1578, standard, no budget, payer1, 0.015885, 0xadf02e043ce90de7d1dd0d21e4eb15712b78e0c794e8a9fb589352488f2df061
1579, standard, no budget, payer1, 0.015673, 0x58759da59859856daea6fb5bff459ae46bfc2865781e99dfabe0d4a395a3eee0
1580, standard, no budget, payer1, 0.022217, 0x900042fb7b76732f20a641b2babb13cdd89c2f4f70154d2b0ec60d6b33b6bbe0
1581, standard, no budget, payer1, 0.015450, 0xe8ac45b30e932ed23f8ee47b52ac2e2a8de0dd83072d91796d2e3b3c930d817a
1583, standard, no budget, payer1, 0.029048, 0xcb0dc580b320110f51365c7b11a2ea31b27d0a450274035b165f06972ca418ae
1584, standard, no budget, payer1, 0.012897, 0x62e7a282440a30cec09365a09143532db1393b28e97e57687a2fca84d24bdedf
1585, standard, no budget, payer1, 0.019365, 0xd36d9c9eaaf8e7ab10c5c43aa6b1e3f14b5a5726b147e38b04292a152f099084
1586, standard, no budget, payer1, 0.012464, 0xbbaf176a1dee94ec0bbdf400b1fab0349834059c062b058b044fba73a9a4ea6b
1587, standard, no budget, payer1, 0.029034, 0x6780f34dbd42689978c57b542661272c43afb8b9129059e1a6ffa99530f4dd34
1588, standard, no budget, payer1, 0.020156, 0x45324164e14e08a6c5aadeaddc51d93addd77c2c49bb5a14263db8a4f22438a1
1589, standard, no budget, payer1, 0.022573, 0x1313a00a232e4b3cc3cd80689cf28600088195cc83596eeee98b7af68b73d10c
1590, standard, no budget, payer1, 0.012037, 0x781c8cbe1be7e63d03d00ae5e7ecabcfa86fa23c32d9ed8ab6d34f3247296f15
1591, standard, no budget, payer1, 0.015702, 0x03a89a365d849ed39512665252f42a345e6339c77d88c2074e581859943dffc1
1592, standard, no budget, payer1, 0.020781, 0x2e4490521cae93422dae8f6b702beeb153e34d1c482b8843fca5b80602be527a
1594, standard, no budget, payer1, 0.010366, 0x5d7c299e25a13fd71cf7702bc060895b4d3be19241ad9c62990bac17f37cc7ad
1595, standard, no budget, payer1, 0.029675, 0x186b106cd3472c15a935a1fd4ca426761e870bdc6a1dee499ecb9fa3b99e7665
1596, standard, no budget, payer1, 0.012180, 0x461d4c93405408a829554af2280b8cf59e224e4c2df092956fdda25227b93652
1597, standard, no budget, payer1, 0.029194, 0x4e43f65dd779885148c2a91cced2b6270337da877f8c3e38eded8a5c0f996796
1598, standard, no budget, payer1, 0.026224, 0x566860422ea02355f85457541b02ea6f68b04b8a8136c44db3b398a17a9773b3
1599, standard, no budget, payer1, 0.014502, 0x7a44c7cb51ed640e80a144e6419282b5376dc9b027b5507bccdf3231a698c311
1600, standard, no budget, payer1, 0.029606, 0x03fb279fa069fe947a87c37cb4d62aaafc6f75902a3c1c7a2ee2f45a5e5c2aa3
1601, standard, no budget, payer1, 0.019702, 0x3f0f9defd42d9614c050e6b774daf7f3f151cfbc50129094b2ad2b8463dc1ac2
1602, standard, no budget, payer1, 0.026883, 0x3f823255138788bc33e665bc7db4c4502ba752398eb752dfa4fe524de1b6a96e
1603, standard, no budget, payer1, 0.016697, 0xaa8ab8e38ffc8bce6056c8b43173ed34858ee66b42f56846d8349917c284618e
1605, standard, no budget, payer1, 0.013452, 0xd00c9a0c706c610576fc609c297b00584ea0e848d91a7707b21b94fc70521393
1606, standard, no budget, payer1, 0.018335, 0x3438eae133773d80d90a3ea6a1581930647a290cd1b4792f381fcbec2aa8b43f
1607, standard, no budget, payer1, 0.018669, 0x6c9d502faf4d38f76898ff169cbda8f14df933de58a2f9e0ef1a3009c3b5a6fa
1608, standard, no budget, payer1, 0.027779, 0x2022be7c33e7038c4118e2e804079f17bb49d75fda2ab7b5671d3ac89465ccf9
1609, standard, no budget, payer1, 0.021923, 0x61973b5b9c136400669e726a9dbb4f6b5451ea3801f5b68abf321090871c0df4
1610, standard, no budget, payer1, 0.025399, 0x0e9dfa0b58bb200103ea4cde50eff46551915337deaaf0a71c7c2a7399fd389c
1611, standard, no budget, payer1, 0.026393, 0xcab629a8e0ed1dad9b166b3ae57a34e5c2667348a724f4735ec3fbc3b226a08f
1612, standard, no budget, payer1, 0.014488, 0xb087c3a8354f093da7847aeb4437b720c5cfa233055cebba3c01b598533c6744
1613, standard, no budget, payer1, 0.013246, 0xfa5e00e8bcedcc892ace8fb5983a08c077c1c5a2e798fa353a4ee9b9b94e8b1d
1614, standard, no budget, payer1, 0.017986, 0x0f28ea1905d9866e37d51f5bc4db04f68225b587ae9724874bf00e013a5f8dc9
1616, standard, no budget, payer1, 0.028360, 0xb08f7558d44e9767275449b6184363adcbe47e18752c88d9404881d9b89d4ff2
1617, standard, no budget, payer1, 0.011172, 0x50381524f7d4c1812f5572c5d91925e75951cef0ebacd7d0eb4885d4de613940
1618, standard, no budget, payer1, 0.010495, 0x3c2925300b672220ed1039f9f4c7e28e21bd35749c9e54d31878e30d6f766561
1619, standard, no budget, payer1, 0.013705, 0x1ba02734f4040b058884ea7563aaa6fee0174efce74444aece3019f75ca3b118
1620, standard, no budget, payer1, 0.024231, 0xe7c90eb8cd7f0f73f779f74499fa43bfbcd9a7ae61399e4d483779cdc4b58ab8
1621, standard, no budget, payer1, 0.022222, 0x850405b71768187698bfea41172b410f67954b4c14b6b9c19505e92f1afcddbe
1622, standard, no budget, payer1, 0.025053, 0x5dceb8e14842113211b2d295aba3865adb31e887b8cde169736b4485d30d46ba
1623, standard, no budget, payer1, 0.011198, 0x3d5e6401eeee1b6c374a9b0bde095050a72bb1ed253dd8ed05bbf2a96b0dfecf
1624, standard, no budget, payer1, 0.022570, 0xa1c5f2aa895582a6b7413cdd8ab270d977c5f43f11d5c9d0c25a13a5c5f430da
1625, standard, no budget, payer1, 0.016357, 0x01f8b54b9baf12e64edef177a65928c529810b2c925b8d9b2a04fa4bc0edc117
1627, standard, no budget, payer1, 0.010807, 0x253ce04c50ea590d0179de1d3ecf757b9af7aaba63ad61fa2d602bf98f61fd1b
1628, standard, no budget, payer1, 0.026235, 0xd7aa90d1775a9eb10376812e8d0425029dff1ba2ee1c122b9f368112c4c2c1c3
1629, standard, no budget, payer1, 0.015768, 0x631951fb0b47aeb7a8692f817add89dd162a3b78fe3bcfb1b22fa0eaec2d4a8e
1630, standard, no budget, payer1, 0.010158, 0x3484b9757c56333c28613fb6070ba826fcbe059a290ab0ceafc6392067ebfe94
1631, standard, no budget, payer1, 0.013315, 0xdd0c8f8404c39db8b8d5d7d0d2bc643f2a2855c09d971567c25e6518e0d57ca8
1632, standard, no budget, payer1, 0.027692, 0xb41558779ae3f5cd0a3919823e9253095ef000dc6398482c199086d0f2b971c7
1633, standard, no budget, payer1, 0.011997, 0xeb21fbc59aff93dcccbbce5ad2c2f5a65b67b222b4dfa6cc18de68c3b6d2ed34
1634, standard, no budget, payer1, 0.025356, 0x8a8f89d4650906de262a2b0f1cde4743b5704d9638f1e2f8ae2ba5861c4790ec
1635, standard, no budget, payer1, 0.020738, 0x0faf52ecbeddb99ccdddc3d7c970cc1117a813cb89cbe4566f3ea801d900b354
1636, standard, no budget, payer1, 0.013657, 0xbd9b8f5ff79b70fdadc26dcb3e88c6cdb52b4b249827cffddda2083723ba7c60
1638, standard, no budget, payer1, 0.017015, 0x4cf6c06b07e43175b8bcc541071757196c922cf0fc2c2839492124917c84cfbc
1639, standard, no budget, payer1, 0.017148, 0x61b9471a1871c236af561fc0d6423a09207933b459f2b6d5c3865e08b2502937
1640, standard, no budget, payer1, 0.023599, 0xb61402e8c75fef0bfa35f5aca0eff912aca067c852893228cbdfd66d3140bddb
1641, standard, no budget, payer1, 0.023429, 0xbd7c331c90608baba74e79d5e94e44e5df9c3c06df38205456059235ec6aeef5
1642, standard, no budget, payer1, 0.024985, 0x5171efe01a47cf9c51627e441899dbf112f320711f382757c3687ef4d0776425
1643, standard, no budget, payer1, 0.012913, 0x6912d55ef9885bf7062df3bd914005d06f7f580df55849a64102f4a897426995
1644, standard, no budget, payer1, 0.020194, 0x90b1342890f87da625ad5a4d85fdcee2af85f4fe66371dcacc1ba54e3fe7e05a
1645, standard, no budget, payer1, 0.026312, 0xb46f9396552b8cc5a54ecfa5ab2b63d2b74768c5cee47b40ae1264cf89e59f1f
1646, standard, no budget, payer1, 0.016917, 0x1015515532452a222c9a328bb91048bab02f6b95eb2ecc0feba7c09b60555a78
1647, standard, no budget, payer1, 0.012415, 0x97e4ba86c7858c9343939cccf9d43789bd9f59b045d4c10e30acbcf15564a03c
1649, standard, no budget, payer1, 0.023053, 0x5ab8af15b387f4e5a2014e3a14be82c5235dac76f9d46618398f1ba46d1fbb10
1650, standard, no budget, payer1, 0.013333, 0xbe203b25104d4d437b4b9f7aa04f6d507e52d241e661a5e7f7ba0037bc12c695
1651, standard, no budget, payer1, 0.027824, 0x6c00ca45a4766e478c57259a2446dcec2b1c090283c7778b1d058ab850335930
1652, standard, no budget, payer1, 0.027130, 0xc585cb4025912667b261df92cde5f5f9dfd1d4a69ebd8821814b1b92dbba6474
1653, standard, no budget, payer1, 0.015344, 0x2be14f5f45dd020495b0542537731e4df99623bc6c13326321881ce75518b367
1654, standard, no budget, payer1, 0.011228, 0xfd118c30a2759cb036fb42a511deafd6ad2b67d6820b55a51d99f6f0029ab624
1655, standard, no budget, payer1, 0.014295, 0xbac824b7c90752aef2a011ca1859daaa6c633e2340d98019e62befe9357df1a1
1656, standard, no budget, payer1, 0.015831, 0x46e86ce7dbeabb65aeef06e54cf13610c37ec0040cf2d09cd687a019b1832223
1657, standard, no budget, payer1, 0.017806, 0x329de0a752b3e0b6619033f84066a36b3b6a59fc2a85d12e87b74c6d9b3a0595
1658, standard, no budget, payer1, 0.012505, 0x5a61287ec18bb69560653ad426152b05511d17857f8428e4a9a0d779d969c65f
1660, standard, no budget, payer1, 0.022113, 0xcaf800932d9ceec1b9d512650af44379ef49cac047fa30598609e2e442fad9e8
1661, standard, no budget, payer1, 0.019202, 0x2162b15540c201a4be5bd1c3f1f5710476bec4b13daa4882f32fbca1b4bfadc7
1662, standard, no budget, payer1, 0.028765, 0x413882b7cc8880f26e5bd8fca315398b457ed9cc67c1e6bb5c0390fcd45c7ffe
1663, standard, no budget, payer1, 0.014949, 0x7c096b0712555c65651e76c72776dec82a284a265e4a24842ab7af6310a84590
1664, standard, no budget, payer1, 0.024003, 0x6a5c88389dcbe33decfde5cf0705ef9badde39a202d48eb17e417ecf003f6c9d
1665, standard, no budget, payer1, 0.015733, 0x20d428976a999edb98060b5ba8592d644eea46e35b4e9e5da4321022f62a14dc
1666, standard, no budget, payer1, 0.024166, 0x705b7aa4e11569487d9b1522c744e8be60b92ef3aee6ed1e41bd91eab1a42b16
1667, standard, no budget, payer1, 0.018953, 0x7eb9a5147b73ceb5a9fc9a3cdf7a27c62a6409cfbd70e14326542131ae2a5aa6
1668, standard, no budget, payer1, 0.011600, 0x3277313cc37c16e4cb274720b64f53fe398bf1c95a0ef02199a9d77fb2852303
1669, standard, no budget, payer1, 0.013603, 0x9c871f358f13d3140c196419059459fb399d2dace04fbc5f5e27b3dc2199cb62
1671, standard, no budget, payer1, 0.014905, 0x8a4d460cbcf4080526a4415dbc7922050e5e0b3a945bf2c5b246d8d076594a81

## Campaign 2 refusal ledger

Seq, class, budget, amount in tUSD8, transaction. Every transaction here has receipt status 0 on chain.
1672, over-per-payment-cap, budget 8, 0.400814, 0x210f841e1c2c0e4eec5e57fea3ec81cf970b99f7f2fec9e77fad71860b96407c
1673, over-per-payment-cap, budget 8, 0.130954, 0xa0c22fe9be5d9edf5b5d6780148cc12aec5a465c06b2c9b8463196bb6c3ab9bf
1674, over-per-payment-cap, budget 8, 0.323594, 0xd786672e31b39d0a9d3d5c8ef74da0b1750ac6e78c827084e5af13aa25dba8b0
1675, over-per-payment-cap, budget 8, 0.445824, 0x869af67ac816b00d7e35ce1308e1eb82f731a7235b7317543ad25ea7ebebe19b
1676, over-per-payment-cap, budget 8, 0.465657, 0x80e79c56d062d728f98f5da67f0f0067d8c610685df361c159dc819a602b83f1
1677, over-per-payment-cap, budget 8, 0.497459, 0x63ad9d5c3f3ff032647a2ff56903cd80c4ec0f866101e7e6a3378bdbae611a55
1678, over-per-payment-cap, budget 8, 0.474492, 0xfa9df1b7ac08cdf9c4cb3ff46b7092d93d46032ed4186aa151612f4a05289cba
1679, over-per-payment-cap, budget 8, 0.350235, 0x213f35f96c4de864cbaa3641db95266b768f0c790d4853ca7ac074cef230a640
1680, over-per-payment-cap, budget 8, 0.197715, 0x2d894a1e9892de197e9126fb42a193a7b76c4b4f0f2ab57e0630e015a1f560f8
1681, over-per-payment-cap, budget 8, 0.430247, 0x48f8762179936c79f160e1d5c0ba4c4eff91a44242f271ced75e3a82b70e67ed
1682, over-per-payment-cap, budget 8, 0.333893, 0xfd9eb1a24eef385d815b4b4def0ece8143fd1611fbd47512309e8bd841d24a36
1683, over-per-payment-cap, budget 8, 0.285980, 0x36550cdcad0b387d7bfed897daa610d0de4ffb3bb854cb1752cc3af063f11c79
1684, over-per-payment-cap, budget 8, 0.443011, 0x04b0550fbcb417defb4ad399aefbb4e713b542416171f069ccd63a0616c7ac86
1685, over-per-payment-cap, budget 8, 0.453299, 0xcf7b486114b2ce28eb989473eb46d6b9d1189f1fa982dec8b3d68ecc2edeca27
1686, over-total-cap, budget 10, 0.194187, 0x7afc20dd3f591d26171d1b51091d7c28f552cb7c8bbe5be9ff07066b2defd2af
1687, over-total-cap, budget 10, 0.123445, 0x0e7de9404aa7cd64ea54334fa3c30899d37685be3fa1aaca07c7a276736068ee
1688, over-total-cap, budget 10, 0.070576, 0x1c0199927eec19893f863f2a32ccfa5a70998abce6e3040ce98dbab38bbe3f8b
1689, over-total-cap, budget 10, 0.181833, 0x08d32344a07d9199fe8f217eee88e45597176457327c22e966d97540f9ea290e
1690, over-total-cap, budget 10, 0.138204, 0xad016a70a8fd0f4a3379fabc67f6a458e7f1afea0faaf929dae153a20086664e
1691, over-total-cap, budget 10, 0.043557, 0xbf206298ce5e7b4d33ca8dc8b8ea24141d92cd830b2b17ec607c551702b81e65
1692, over-total-cap, budget 10, 0.177883, 0xec5b1d27fa3376efd78461ce13d3f400bcef532234bc1121084b8a4a7719004c
1693, over-total-cap, budget 10, 0.192811, 0x778a16f9e4d955af2c4082f4d8ca28dfa5b528f3d54c97a7e504a94dd88c1e08
1694, over-total-cap, budget 10, 0.145596, 0xc31f8d19fa784ef0e408368abc2954d0de1c3b4e097f289bc84b8709555d6a2b
1695, over-total-cap, budget 10, 0.016338, 0x2c4317a50493ed84a8d0f216c40cc55b2ad96349506d0adb4b7b8ee420bd433e
1696, over-total-cap, budget 10, 0.077977, 0x82b56c4392217869205c5d25c24a7b661f896740a1a0ee1a54b014b11fe70b2b
1697, over-total-cap, budget 10, 0.192712, 0x61260d35173bc3daf05516055237e11f06bb3fcb7ba5f78172e98605a81f6d3d
1698, seller-not-allowlisted, budget 8, 0.020514, 0xd35044aee21ba19691069e72a2a94c79d80aa1dff6cd9f7f6515314a48456482
1699, seller-not-allowlisted, budget 8, 0.016740, 0x33bc64f3bc11e0665fd92bbc90602dab1cd8ee832f28cb261ae33435d878de75
1700, seller-not-allowlisted, budget 8, 0.018835, 0x2a4b3c79fbea78e9abc8de8db6e3c8389ddd49932a46dbad6cda1f6deff5b923
1701, seller-not-allowlisted, budget 8, 0.023318, 0x4be0adf984b80773ab671f44a38574797f9ebb7de346cd2887ae03eb1ab03e9f
1702, seller-not-allowlisted, budget 8, 0.021571, 0x86c5d1b22edc009b74ac2689e2a72c6a08032743ad6e52b2e7bdbb031b6e14f8
1703, seller-not-allowlisted, budget 8, 0.023830, 0xc75ebaaf49978fdccca2fe0bc425c504742d6d5ee74b8fd94ff276888b3a1b3e
1704, seller-not-allowlisted, budget 8, 0.017745, 0x36e7004a7418f65d00729293d508d5d1a98a4f47fa8e956ee791102bc94c41b2
1705, seller-not-allowlisted, budget 8, 0.021433, 0x7939c09cacf67909842042f4d65b0f1967e91415d09eb4012374b986995cf40c
1706, seller-not-allowlisted, budget 8, 0.019600, 0xa803cb7c5d0af226fe434f619d938aaba6a5b881df609d6b4a48fc359d77ded6
1707, seller-not-allowlisted, budget 8, 0.017914, 0x8fcd1998324df53175d5b42fca97ce6e506faecff08a81249f1cc08e84ff8a49
1708, seller-not-allowlisted, budget 8, 0.017916, 0x18c405f7e1853c6164612b34ba975a0a219836b686b5b7cca0473e0d60ebd1e7
1709, seller-not-allowlisted, budget 8, 0.019411, 0xa7778dee1cb32a1f11e468b68b2e99593b3bc46e76f7e8b843fca2ea0fc4124a
1710, expired-budget, budget 12, 0.018218, 0xc990b33a65d9145296fb7bf2058afd1831dfcad33f7a20c6a1a0904b5555f491
1711, expired-budget, budget 12, 0.019389, 0x069af2fcd9fff0fb454381db538866a354f77e6b5a4faa6ad3670174c296a307
1712, expired-budget, budget 12, 0.024371, 0x592b245b92970353a9c27c112ac7bc94039479082c0e9e478f5487550757e984
1713, expired-budget, budget 12, 0.020355, 0x36a8cd32cc638773fa52823875961611cd6ca9911a089f59c972293f643b3759
1714, expired-budget, budget 12, 0.015922, 0x15f902dddbf204ddbd931e2d85e960e592ec2afa042293b552a882ef9af5fb7b
1715, expired-budget, budget 12, 0.024329, 0x04222bac680cdad1e75113a74929e0040db96b1414c47ef092094f6ee58275cd
1716, expired-budget, budget 12, 0.018072, 0xa648565ea7d7427244a84157c1bf587ee42527dda45d422af1723b5b67d2c0fc
1717, expired-budget, budget 12, 0.016363, 0x5525e4651283d395c359c7b7b469f37e3b5afa5095a27a3a7dae36e293600f64
1718, expired-budget, budget 12, 0.021426, 0xc5c45c25969b1b92ff99307687fe1cc513c2d24c7a532b2137f20d23a1081d86
1719, expired-budget, budget 12, 0.017542, 0x1b075aebadb68ed368b96d22f6dd781730d92d1a298720bc75baee99aec22b9f
1720, expired-budget, budget 12, 0.015252, 0x1fb6ccdc8a5f59364ff23a65a33d50ca0517b599b38365b0ae100cf3768605dd
1721, expired-budget, budget 12, 0.022440, 0x16b26fa78d9877b078a349619ea77766b9adfe803210438ba27ec6afe35c1a1a
1722, expired-quote, no budget, 0.024433, 0xb47d992f06c549efb2f24a5b5bd332346597844a8c1bef668bb8fc3590d38f11
1723, expired-quote, no budget, 0.023232, 0x07600d6c33c746fc176759a81b64603a3e3532fcb18efe3c4ef444833c401b81
1724, expired-quote, no budget, 0.021607, 0x748de71d1c73a215539aee8b65084dea618f278d941c095268fc33a5e939eae8
1725, expired-quote, no budget, 0.017666, 0x188a293356489b9d896f472ad2f4ac0c143d57a0e86e081d22d1e461ce11a75c
1726, expired-quote, no budget, 0.019239, 0xb334a0c2381572b23f42b27d708a31fa5f866029276956b853560ef9c4e0324e
1727, expired-quote, no budget, 0.024066, 0x04534d21264f0cf6f942d99b16189de7fc1c74ce0262a091960da71574c5414f
1728, expired-quote, no budget, 0.024034, 0xe521dba980a073b48936f890eabc9685abecf98eb267da83afac8ebc80901fc4
1729, expired-quote, no budget, 0.016171, 0x683816178828f1d7c97800d9fff45626cbf5d6a20aa3c988fc74e49c81295af5
1730, expired-quote, no budget, 0.024168, 0xd7e4604842e15d8841f91126a0c33bc55b4e5ceaee8c60b6c9a3bf4583be1326
1731, expired-quote, no budget, 0.022325, 0xfc2ca641571a727c2119c43d9c3febcb16cd99d5550767787f6afed20d78cd2e
1732, expired-quote, no budget, 0.021955, 0xaca5f806a3285f127f103e91c00fe00f07401d5a3895d1456a348609b0c074bd
1733, expired-quote, no budget, 0.021565, 0x84271fc2f2d72055a9ded52b30b6ce1a1b32e9af267a582de6343b656e3ec232
1734, wrong-amount, budget 8, 0.022190, 0x1939a5ae9bc140940ba42788b58c7c0ae3c9d5a0357febdaa1bca4ad4c8a58c8
1735, wrong-amount, budget 8, 0.021616, 0xf19e6758fd8e5693bc7365430ef5602b4f321cf53562c3d0d6c88fda398583ac
1736, wrong-amount, budget 8, 0.022259, 0xe16f5b27498842e54bca609334982280aca90e5e2f6c707d776b320abc7dc633
1737, wrong-amount, budget 8, 0.020319, 0xaea6db98194e75d353947d06a837416043432127ef01636f0f4df86a7e710420
1738, wrong-amount, budget 8, 0.025180, 0x42cd4f4c19fbd58705e6711245ad235007cbf4b4c1c0ccda550a8d317239f334
1739, wrong-amount, budget 8, 0.024984, 0x6868f55e916869933cda2160b5c747d533b54e609e2daa5373b330822b3cfbb4
1740, wrong-amount, no budget, 0.026227, 0xe3695e96392eda5daa6cc4afc5b2aef81da35b6eed5d26d7ffe03d5658094865
1741, wrong-amount, no budget, 0.025115, 0xc571439d1bad5be65d3b47c0ec7bcf0972c59f6df0f71843dd5915a78147ee1c
1742, wrong-amount, no budget, 0.025401, 0x36a5cb10cd3cf0038005bacb2655d6bdfef66d2aa112f6814b4f03f6c5341d9f
1743, wrong-amount, no budget, 0.022585, 0x83a0f0e632338288b4d87c248fe345c3e15616872edd5f36d7a407605e0b6525
1744, wrong-amount, no budget, 0.021590, 0xd5c796d4dcbe081921386a56a07aa6a395eb9a66655e4f89cddfffd9d901c093
1745, wrong-amount, no budget, 0.021025, 0xe302090fce4a82368657c5af77b49dc25e6921d88c3fbc25a089da26b879d2a6
1746, forged-or-wrong-signer, budget 8, 0.016064, 0xa376a6f21e38e230a080ff7d4f8079ba56ccfe7649d1c0d149869a199658776e
1747, forged-or-wrong-signer, budget 8, 0.018767, 0xf1611f5def4fd6df9e7dc6ff6465838d24848521a5dc30025e3655033e273448
1748, forged-or-wrong-signer, budget 8, 0.021365, 0x03c305042ebce274c80bf62cd806907462e07c9978f1755d900f03956a5f807c
1749, forged-or-wrong-signer, budget 8, 0.019597, 0x8f38e2bc55192002e9faa34152c5b634e92d4385ea55fc5d002f7df533c9160c
1750, forged-or-wrong-signer, budget 8, 0.020468, 0x1da2a05d414b67f7a70e4537884406010653cedff84f011d69461785c1ed6a1a
1751, forged-or-wrong-signer, budget 8, 0.020547, 0xd0508bc9cdba5963dcb98bf7f08e93625c265907618ecb68dffc5e5fe3804e2a
1752, forged-or-wrong-signer, budget 8, 0.015258, 0x1c3914b9c21491e7f8a51fd7f209f151a54bbe1e88ad07ec118c6b484d5b4be7
1753, forged-or-wrong-signer, no budget, 0.019215, 0x44d4c2b9f9c63da50db538f6654a0f7644010225c717fb3ae04c5125fb58d67d
1754, forged-or-wrong-signer, no budget, 0.019191, 0x733167d0c11e41dd76b1d1c6ae02d341676d9abe610246a903675383082fb341
1755, forged-or-wrong-signer, no budget, 0.023744, 0x9212caba473f92f035b7eff8f50758025bb69cd2a39f9f5b945d279db70398e5
1756, forged-or-wrong-signer, no budget, 0.023907, 0xbbe1030ebec8ebbbd16c21ca2ea01db7f06392d062c169d2eff3a123bbb00d72
1757, forged-or-wrong-signer, no budget, 0.017333, 0xc46825b97b98530f1c9aeb821ada1b61d3829b8663a6560d298ca4e839b01cbf
1758, forged-or-wrong-signer, no budget, 0.015838, 0x89509d6b274e3745f4d657434fd2dad36b9550ab5edc41a3fe3d5ba781f2e2ee
1759, forged-or-wrong-signer, no budget, 0.019346, 0x3106d42f42b55a811055eb2cbc7c685e6085d70e34f881c1a2c76acd8f83503e
1760, revoked-budget, budget 13, 0.020043, 0x806f8b702afc675d30841d6b1b68c78b81def57b7497b64c96d028e213d0d30d
1761, revoked-budget, budget 13, 0.020172, 0x700bf815a28604f6795e4b3c747eb1dcc406918d964cfdd4f1a651cd454cf6f6
1762, revoked-budget, budget 13, 0.021285, 0x02705c2eea4427f57531d9b28bb102c7cb1b90283e79a04cbff87bfc3088d1d1
1763, revoked-budget, budget 13, 0.015490, 0xca9f00ed39c0ab86df804321e7721d0d64d4112a6e347bb3858bd5539eb561c1
1764, revoked-budget, budget 13, 0.017346, 0xcb58974e1c8bf90138506ad875dd3b983a05adddabf9beb02faefcb9a641b76f
1765, revoked-budget, budget 13, 0.015109, 0x6bb7de19ce5ee136459615c95a26a067be24e849f01e8cc8d498ebf569a32980
1766, revoked-budget, budget 13, 0.015212, 0x9826dade1296074ebc2dcc9a4e6d407cd7f65e42c233a6780ffd66659e9c0a5e
1767, revoked-budget, budget 13, 0.017956, 0xb3f5972d65cf32555468440c40bfa69f59c6bf3a9052d2fc754c38a79184efbc
1768, revoked-budget, budget 13, 0.018316, 0x1efa92a6372d037d20e9f5401a96ac6bc79e0f296d77c6ff6f36adf238f792fc
1769, revoked-budget, budget 13, 0.019419, 0x6b62f0e9d283c1d14d0449784537baba41344b9d459425004dc545ad8162f4f0
1770, revoked-budget, budget 13, 0.023804, 0xaafb403dae52f600cf7ea3d6098bc06820cd38124fd75e5164d1df63697949c9
1771, revoked-budget, budget 13, 0.020061, 0x475503dc776efc0030651a8b8155af74baa0171dcfda4088750265bf9d11cc22
1772, double-settlement, no budget, 0.019672, 0xd9d022a00dbb40345062a30f157b152a804f6ff384a1d3ea2ed3a1cea1b10022
1773, double-settlement, no budget, 0.012289, 0xac17c307ecdd98258ad5847efd9b1561bf8a9dbf3b3c1b90082cdba4b8c7c659
1774, double-settlement, no budget, 0.011796, 0x3a175e562633dd146e02b8a6b959df5dc7f6ca4bbc4049fd5ccea97f23ef8c70
1775, double-settlement, no budget, 0.027839, 0xdb644e92f7d299ffc627b66658f12f1fa2f447eeb554e1af8fcb0edf026e80df
1776, double-settlement, no budget, 0.023559, 0x14c978342eebdf065ea77f0989d64f57bb0eb3f69adf09ea1fca46216f073746
1777, double-settlement, no budget, 0.014468, 0x3ca0a24bffaaff2675aef54609dc0ee9bede26a71b766c8c631a8e5b7c4caa70
1778, double-settlement, budget 8, 0.022393, 0x5c557e1a573fff19086fe1467135e2aadc19479ad1dd65d11239b18c94ecfaaf
1779, double-settlement, budget 8, 0.029976, 0x37841b9203c3658cac1f4864c5c05ecf05ddc525e16b7c5df4e93d53966a9215
1780, double-settlement, budget 8, 0.022337, 0xef6a8f516ecd3b19d6562840232eb51ed34c4b1d6a8cdabf6b4970ea33c226f7
1781, double-settlement, budget 8, 0.022567, 0xe6a00c92c1ef38fcb48e4b44e3cc01b9299dd06aa7007dac1c7eb779e543c428
1782, double-settlement, budget 8, 0.026570, 0xa801b49ceb56cede62c35aa75f35d102b1b5edf2a9393229e25dbc3c71843538
1783, double-settlement, budget 8, 0.015785, 0x6e2b480437c85765de0157876ddbe9b44e8f53a42b6f0f050b0e25d894ac92dd

## Campaign 2 setup and recycling ledger

Seq, kind, detail, amount in units where the entry carries one, transaction.
1, setup, gas-funding to merchant1, 50000000000000000, 0x0fd3639c21a2a3da1cb335a3641eea3acb5b1cb4acc54d7f542f280985b7a830
2, setup, gas-funding to merchant2, 50000000000000000, 0x74bf18184187ebd2063dd7bdd4ce8fa32623cf55fd990dc5dc0dc1d04f6ef288
3, setup, gas-funding to relayer, 350000000000000000, 0x5677e732ede60b4e9e018e2d741a4bd65576ffd35800fefadf7cecf12d9b4b53
4, setup, float-funding to 0x6941f9815Ed8bF6221F7De7D266b720E4D69Bb37, initial float for agent2, 500000, 0xb83321ef17f1e7578531dff018630606d09950fdf4b830d12f0ab189482aae6a
5, setup, float-funding to 0xE7E60685BAB7024F3b4f2f0a84edb6ff7B8E1cBE, float top up for agent1, 200000, 0x639445e08c5547c03d454a7110952d113d11763be7dc132479f204974810f730
6, setup, budget B1 created, total cap 20000000, per payment cap 100000, , 0xadf9edba28dd0c50660f24f16fd7b00d0317f67e3d03f9741ae72afe2bf18193
7, setup, budget B2 created, total cap 16000000, per payment cap 50000, , 0xbb801ad9af686a60df151e0b79fe6464cde419f02100e23f953e55044d01affd
8, setup, budget B3 created, total cap 300000, per payment cap 250000, , 0x7e02117fbd5ad6a407bc5e79fe65ff2d21f2b851d1c209edcd5f7779e26e2a98
9, setup, budget B4 created, total cap 6000000, per payment cap 100000, , 0x74d758c5584a77af7674e591d40c17407b78c58301799725149cdb35873dfbad
10, setup, budget B5 created, total cap 1000000, per payment cap 100000, , 0x392c0992bb96d990eab68431783adf7d312e75c70ab81df4f95807b8314021f2
11, setup, budget B6 created, total cap 1000000, per payment cap 100000, , 0xc73edc018b50e86102b3c794bee3eb846f813c925454754aaf43d3e9d97de27c
39, setup, budget 13 revoked, , 0xfc0d6284f8f7ac353f6c84da6de11cd0348ad4f90ce41f14877f86750f64d47b
44, setup, settlement attempt reverted, payer float dry, invoice retried and settled, path budget, payer agent1, 15775, 0xf783babcf20be9f3b87d50755bf8ec934a62a1a542302c096b447df6d8a64ea0
45, recycle, recycle to agent1 from merchant1, 650000, 0xea813d7fcd48fb46ddedf1367b930e39bcbe6f80de0129303dc2e9a388797ac9
72, recycle, recycle to agent1 from merchant1, 650000, 0xea0d51e3ec48cd64b2ed5f62197a558386cb305692891b044135575756074d7a
103, recycle, recycle to agent1 from merchant1, 650000, 0xc37f9118653fa7b02d640ab9a45b3b37693837fb4473c78bbba5aa76a365eb9f
134, recycle, recycle to agent1 from merchant1, 650000, 0x88784837c53e388f8ac2f980f81c82fd2e0dd5bbedb8460ceee4c85376eff180
180, recycle, recycle to agent1 from merchant1, 650000, 0xac05c370e78e6ccdece8fecce69919fcf8647a520a5f25a872fd003092dbf3f6
211, recycle, recycle to agent1 from merchant1, 650000, 0x18febb82cdd1136d8db16a0e974e8c6a0be8bcce064e9d426a84fcc638456ff0
242, recycle, recycle to agent1 from merchant1, 650000, 0x576f18d74243c1dddf2decad01af221ccf49559867c077b9756ead218e5cb823
273, recycle, recycle to agent1 from merchant1, 650000, 0x4c9f8cf6dceff942491f04b33c800cef3beb2443faac5d762921ef795da05218
319, recycle, recycle to agent1 from merchant1, 650000, 0x7543eff645318951bece17822bbe8ebd125795617efacc86d093c7497706b3ac
350, recycle, recycle to agent1 from merchant1, 650000, 0xdde805cdebcc92f1eef1ca4732c5eedf93ac194179211d81c68cbe3dc4451fad
381, recycle, recycle to agent1 from merchant1, 650000, 0xfd1c0e9e4cdc02924ab98f45bac2c72516152db4ff133621390bebf5de564e0c
412, recycle, recycle to agent1 from merchant1, 650000, 0x628bdec994e0019ab2bc2271ecbb0e8db3b260580dbf93dda4541199c1d65ee0
443, recycle, recycle to agent1 from merchant1, 650000, 0xa77a0e2cb9b8059df757b0ad7c67a1d8ab6641d88ac980db0419685028db3a13
488, setup, settlement attempt reverted, payer float dry, invoice retried and settled, path budget, payer agent1, 22393, 0x6d7e54035a19f47291bec5ca23a7c23d3516cf7a24c086af6cade9924881e1d5
489, recycle, recycle to agent1 from merchant1, 900000, 0xacabd981e8c15517f1f03e2d3cfe96d7b40fc801f57a3b5c4496d33b8c56d9e6
516, recycle, recycle to agent1 from merchant1, 900000, 0xad098eb2f136ba47e454e0fcd710d6196a7bf2cbe1536ebc9f721917c70018ce
557, recycle, recycle to agent1 from merchant1, 900000, 0x20ba3531c77b23868987cc9b3608fa9847446c23b0742b89070d27570b66a045
608, recycle, recycle to agent1 from merchant1, 900000, 0xd08289b09ab6a89ca092065692a716421bfb4169f32fcd9a589dc3708da105f4
629, recycle, recycle to agent2 from merchant1, 810775, 0xef0774fa39985cb2882e86d0c34e17752372715b00d33d9f89245553cff576fa
680, recycle, recycle to agent2 from merchant1, 823420, 0x141052a981cee2e462bddeb8cc755aa3789a67db062e89deb6abd9c3f9c79c32
731, recycle, recycle to agent2 from merchant1, 900000, 0x124098901d724bb2c78b403fc6de7231e4ac137a5a97b2ca036d992fde4e758e
782, recycle, recycle to agent2 from merchant1, 862335, 0xf12e0630cf9bcf77086fd937edace65c0c9d0c2b5ba68b7ff050cff7a86bd0aa
833, recycle, recycle to agent2 from merchant1, 898990, 0x73e5edc83d78edac515aa60b3d521bbc26fe05f48ef73f5aaf7e68d0acea8d90
884, recycle, recycle to agent2 from merchant1, 341532, 0x57fc386fd9e38fa0ba89264c464a26411fe1a03e1f863a9ed6a5ec22608b4c9b
905, recycle, recycle to agent2 from merchant2, 900000, 0xcf402fed0c553702d46590d75f1402f29aa5300b2618387efb520c6508a25915
956, recycle, recycle to agent2 from merchant2, 900000, 0x926f20c1e122f9226cc62da22c1d6458b8792c694292de525bfe44e080c3ee50
1005, recycle, recycle to agent2 from merchant2, 900000, 0x223c023a73929e45e279d0c34fa4d998c1f21c262bd753b102039448d4d0aa89
1058, recycle, recycle to agent2 from merchant2, 900000, 0x8158ba05181c92707bfef7917c6744f22b9e61994b9fe0a8122922cd6dbfd1de
1099, recycle, recycle to agent2 from merchant2, 900000, 0x37e52f0a857e61a0b395f3187f257ef27887eea716aa8c713c4d5871d6b2b3e2
1110, recycle, recycle to payer1 from merchant1, 130000, 0x0ce0515f1d34b765f44efca6ed22abac320d8df35c7d4ccc890ee469f2763a2f
1121, recycle, recycle to payer1 from merchant1, 176003, 0x4ab5b652f97d00e582fddfeb7c6f97bacaec05a08f4d8dfe7649b75c3cbb42a3
1132, recycle, recycle to payer1 from merchant1, 198048, 0x494465bd713b8611777372acc555c3e9d94a898cbe35d17da58f49219eb1b386
1143, recycle, recycle to payer1 from merchant1, 165286, 0x7ab49c74e21b5e2a6b8340e3609a69da53d5e389405c37a0bdcd3490fbf98c7d
1154, recycle, recycle to payer1 from merchant1, 181402, 0x4f66532da69ce28319cb46c2e742ce2119fa18247c6d0043bde8bf0e545796d9
1165, recycle, recycle to payer1 from merchant1, 212251, 0x97293cf1bcdbc3712e5b423c724bc9e564c6c479558b9d109119562df4d9cdaf
1176, recycle, recycle to payer1 from merchant1, 193894, 0x5ea90bdb9cb8fcdd30f800923d168699e0b954ebf991e4831bffe68c4c7e2488
1187, recycle, recycle to payer1 from merchant1, 222011, 0x3c0e60556a94eea4f56555572f10dbc79ff5ef935f9cbbf3eb3bcfdedb121f13
1198, recycle, recycle to payer1 from merchant1, 189567, 0x5f93179375593882aec74d846951bb9c41cae152b22e290e473d3f2bf469a97b
1209, recycle, recycle to payer1 from merchant1, 204569, 0x262159307c2c3be4f2581c49a2b51938c01092fc7c825f955ee4d1a4befba313
1220, recycle, recycle to payer1 from merchant1, 188898, 0xaf1bf3c343ccac31f6244dc5e780c90437789d32521dafbe4109708515ec79e1
1231, recycle, recycle to payer1 from merchant1, 177927, 0xe94c8cdff7eec59b81d9bd5e4b7e57e0a9b54c364612438377068e9c2a0b8449
1242, recycle, recycle to payer1 from merchant1, 177159, 0xd411113b0624cbca0f09a688dd300f4b4094397ce845152bf5ea647ab1b803f4
1253, recycle, recycle to payer1 from merchant1, 158664, 0x7070dc3b825858fcb526e5fc8927af912c0635e3b9c5c9f870b6c1fa5630c9e6
1264, recycle, recycle to payer1 from merchant1, 212282, 0x33298a8206b1724d3a1c4d9832a5355a3e13600b6f4173e91f8d6cc62cc9d7a8
1275, recycle, recycle to payer1 from merchant1, 184162, 0x86c8dba75148a1e895162178a817a949556e082ab2112c4f62e9467a4b5cce6a
1286, recycle, recycle to payer1 from merchant1, 203384, 0x401ff4ec1e03326ef4bb3f9022c3dd99c7dfa613ce662c97edaca5c81a5112ae
1297, recycle, recycle to payer1 from merchant1, 177489, 0x299d564a2f8c7fefcc68784bd1ff8d1bb7df9644c1e3b32e04bea10a022747a1
1308, recycle, recycle to payer1 from merchant1, 209913, 0xc41122baae52b611e2c172097ac6488b2971442e41a60c7181a6c4a17ec8fbd5
1319, recycle, recycle to payer1 from merchant1, 215270, 0x160c7534c081ca878f6907856fd7d7b269774749740490f5f6accab324ac16d3
1330, recycle, recycle to payer2 from merchant1, 175991, 0x94b616f2142d0236f89abf55e9f122cbe0ece6619de36e42ffaf622b4565d40b
1341, recycle, recycle to payer2 from merchant1, 214400, 0x659e882bf34b32df7d90d24a54171b0ec824a6d6cc9dba8022fb6635fd089d5c
1352, recycle, recycle to payer2 from merchant1, 204792, 0x2fb414eee36b0a569bab03adcfd4d82e0948ecd02b216fa64fc11adeddf1a1e1
1363, recycle, recycle to payer2 from merchant1, 204461, 0xf49bac2bc2ba92eb384f5f334eb094d76aef75758efd499b7101f898387130a1
1374, recycle, recycle to payer2 from merchant1, 200128, 0x4e260c82b4fff6cf45ce8ad789fe6e1c324a65072be0e56bf6a1291260b37443
1385, recycle, recycle to payer2 from merchant1, 208599, 0xa99e571c64f1e90ce553b99956755b5493c6a1d8a029f2906e6f4f3a6fcc8ad5
1396, recycle, recycle to payer2 from merchant1, 179840, 0x5ba6b4185c7bba75c7f713f90c4f0d55ac327b8cde5784465a8e3ad10162b8bf
1407, recycle, recycle to payer2 from merchant1, 207058, 0x0dad5798e6229eff7e65fa85264dcb2dc8920fb1651a2a04b780d794216d02a1
1418, recycle, recycle to payer2 from merchant1, 200310, 0x9b965594a2480c6799841f2e427c85d8667040b24ed67c2dbe25aa7125485bd7
1429, recycle, recycle to payer2 from merchant1, 202193, 0x2268b381b628f6945b8b2fefca951cf5b2681d81072487abcdb28bf7a4e41c50
1440, recycle, recycle to payer2 from merchant1, 160119, 0x0d6b8becc60b6c288d99474980861758f063e08d50934d548c86d30a343dda01
1451, recycle, recycle to payer2 from merchant2, 900000, 0xff08dd1d105c0ffa9c3e9b93336d39603a01b3d29d832fa7bf91d6910a4182f2
1492, recycle, recycle to payer2 from merchant2, 900000, 0x39b50d6f2b879b025817bdc31896dade43d45b2851a7c78e93ac14a36fc50c04
1538, setup, approval for the first merchant SettleCheckout, 100000000, 0x90fbdb49f299b284054bf9e88a0ec9d3e4e6532b5da0e466a2b983b72909da4d
1539, recycle, recycle to payer1 from merchant1, 216738, 0x98ba8bd6971f458e68a7a49b7249668bbb30bc69bc9c251df14ada3d60491f96
1549, recycle, recycle to payer1 from merchant1, 173428, 0x6e64816f37f4a21c14005646ced263c316e27d85ad93996a59e196bc3f2fee3c
1560, recycle, recycle to payer1 from merchant1, 184440, 0xaae76d19378c10130b8352ef2517d9e9cc9be116062c8a90c193249db15446db
1571, recycle, recycle to payer1 from merchant1, 207111, 0x7bc1bd5319ede34577f719ee008de0aa93efd06dbefaa4ccc20a44464afe1f8d
1582, recycle, recycle to payer1 from merchant1, 187473, 0x6b83ce93b00a93feda64d9421e1682fc523df9d3ec9d82f0033be29b8ad9be57
1593, recycle, recycle to payer1 from merchant1, 194057, 0x8a4d7b2b7d56d83080703eca2dd3adfef71fa5c94bd456f5ac04be980660bc75
1604, recycle, recycle to payer1 from merchant1, 215029, 0xe5342abd2b5bd2f994f0d56dbfff5312521b3d1f10d7cefbe02fbe11f735f739
1615, recycle, recycle to payer1 from merchant1, 197670, 0xa501558db28bd950b1263ff315b164a139bbbee25362b3a83e172717b7d0869a
1626, recycle, recycle to payer1 from merchant1, 185363, 0xb45322d99b30ae1cc89cea8ab486382baf2e4a870880c6f42f03450983382b16
1637, recycle, recycle to payer1 from merchant1, 175723, 0xb509bffead131f641ff76ce9df4ab43aff95d1e2b4ed6e7bd93f1607c43979a1
1648, recycle, recycle to payer1 from merchant1, 194927, 0x496664066f6791e2296924eea95c36d10ca9791efb694de5afeb33bda97ad02e
1659, recycle, recycle to payer1 from merchant1, 178349, 0x2067d782a95b7609452413cce0b020a5eb2a99374e35851d7070471af6a65421
1670, recycle, recycle to payer1 from merchant1, 193087, 0xbbad397b02c0baf95cd78987f446420c75292638b83d6f1b9503e741cfa9ffd3
