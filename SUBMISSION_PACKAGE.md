Note, December 2026: this package records the November build. Otto has since been redeployed fresh and run through a full live campaign. The current addresses, test counts and campaign record are in README.md and CAMPAIGN_EVIDENCE.md.

# Otto submission package for the Aevum Builder Challenge 1

Prepared for Godson to review and approve. Nothing here has been submitted. Every field below is ready to paste into the DoraHacks Buidl form. Gaps that still need action are listed at the end.

## Project name

Otto

## Tagline

Exact bills, paid exactly.

## Track

Primary track: Decentralized Payments.
Secondary angle: Native AI Assistants, through the capped agent budget.

## Description

I built Otto because the checkout in the starter kit has a flaw that would be dangerous with real money. In that checkout, anyone can pay any amount toward any order and the order is marked as paid. A buyer could settle a large bill with a tiny payment, and the seller would see it as complete.

Otto removes that failure mode. Every bill in Otto is a quote that I sign as the seller. The signature covers the invoice, the wallet that must pay, the exact amount and the time the quote expires. The SettleCheckout contract checks the signature, the payer, the amount and the expiry before it records anything. A payment of the wrong amount settles nothing. A payment from the wrong wallet settles nothing. A late payment settles nothing. There is no simple paid flag to fool, because the contract only answers whether a given invoice settled at a given amount.

On top of that base, Otto covers the four flows this challenge asks for. I can pay a seller directly to their address. I can request a payment and share a link or a scan code that carries the signed quote, so the amount the buyer sees is the amount the contract will accept. The buyer can pay without holding the gas token, by signing an authorisation on tUSD8 itself while a relayer submits it. And an AI agent can pay bills for me inside a budget I control.

The agent budget is the part I care about most. With AgentBudget I set a total cap, a cap on each payment, the sellers the agent may pay, and an expiry. The contract holds no funds. Money moves from the agent wallet only when a signed quote passes every limit, and I can revoke the budget at any moment. On the live testnet, an agent payment of 0.50 tUSD8 inside its budget settled, and a payment of 1.00 tUSD8 above the 0.75 per payment cap was refused by the chain itself. The failed transaction is public on the explorer for anyone to inspect.

Otto is live on the QDay Aevum testnet. Both contracts are deployed, all four flows have settled real testnet tUSD8, and the full test suite passes 68 of 68, including fork tests against the real tUSD8 token. The web app reads every state from the chain, and the payment page checks the seller address against the Aevum identity registry before a payment is made.

## What Otto does

Pay to address: a buyer pays a signed quote directly, and the contract records the settlement only at the exact amount.
Request payment: a seller creates a signed quote and shares it as a link or a scan code. The public invoice page polls the contract and shows paid only when the exact amount has settled.
Scan and pay without gas: the buyer signs an EIP 3009 authorisation on tUSD8, a relayer submits it, and the buyer spends no gas token.
AI agent payment with a spending cap: an agent pays signed quotes inside an owner controlled budget with a total cap, a per payment cap, a payee list and an expiry, revocable at any time.
Confirmation of payee: before paying, the app looks the seller address up in the Aevum identity registry and shows the result on screen.

## Live contracts on QDay Aevum testnet, chain 44005

SettleCheckout: 0x6a041F98390e352Db4Cdd2CC255061246A43a048
https://explorer-test.qday.info/address/0x6a041F98390e352Db4Cdd2CC255061246A43a048

AgentBudget: 0xa321Ef5A86f9E8e28226f0Ae7295987376c25dc7
https://explorer-test.qday.info/address/0xa321Ef5A86f9E8e28226f0Ae7295987376c25dc7

## Evidence transactions

SettleCheckout deployment: https://explorer-test.qday.info/tx/0x86cc7337f2e829c1942371a73d06443d3c5a12f8802cbafe7e246a5fd51d5c19
AgentBudget deployment: https://explorer-test.qday.info/tx/0x1168a5edad989b3147827346243d699faca047df71a41c0c4f41feda49eb1c76
Pay to address, 1.00 tUSD8 settled: https://explorer-test.qday.info/tx/0x5f9d74d46e48294ab96edc6cdcdbf149b1df9d6bd76340ce3301ffaa1e9425a1
Request payment, 0.75 tUSD8 settled: https://explorer-test.qday.info/tx/0x161138b510b5692292cb0cab531e49bd5bbceaef802550c5168128c91838f064
Scan and pay without gas, 0.50 tUSD8 settled: https://explorer-test.qday.info/tx/0x2131028ee3739f6c000a5138db5a7ca8237e3c8fb02015caa03c4f6f5a76a294
Agent budget created: https://explorer-test.qday.info/tx/0x12d895780ca69167a63212d4b3bcce754c6cfceb5205f062e26272fdb7d40f31
Agent payment inside budget, 0.50 tUSD8 settled: https://explorer-test.qday.info/tx/0xc711fb176f6568f1379ba28a199d67d04d23d4bedd54f4c71f0115bf9c8cfd2c
Agent payment above the per payment cap, refused by the chain: https://explorer-test.qday.info/tx/0xc54aba508a00a65f038a9edaea902b8419ceac1630ebf115d675721b00a37665

## Repository

https://github.com/Godson-droid/otto

The repository is public, carries the MIT licence from the starter kit with credit to the kit, and a stranger can run the whole project from the README.

## Demo video

Placeholder. The finished video sits in the demo folder of the project, runs 2 minutes and 1 second at 1080p, and shows the live dashboard, a request and its public invoice page, a gasless payment made during filming, the agent budget screen, and the refused above cap transaction on the explorer. Upload to YouTube as an unlisted video and paste the link here once Godson approves the upload.

Video link: PENDING UPLOAD APPROVAL

## Architecture summary

Two contracts divide the work. SettleCheckout is the only source of settlement truth. A seller signs an EIP 712 quote that binds the invoice, the payer, the exact amount and the expiry. The contract verifies the signature and moves tUSD8 either by a direct transfer from the payer or by an EIP 3009 authorisation relayed by a third party, using the quote hash as the authorisation nonce so one authorisation can only ever settle one invoice. AgentBudget is a gatekeeper with no custody. It checks a budget total cap, a per payment cap, a payee list and an expiry, then routes the payment through the same gasless path, and it can never mark anything paid itself. The web app is a Next.js interface built on the Viola UI design system. It creates and signs quotes in the browser, polls the contracts for settlement state, builds the dashboard from contract events, and checks payee addresses against the Aevum identity registry.

## Testing

68 of 68 tests pass, 55 unit tests and 13 fork tests against the real tUSD8 token on a fork of the Aevum testnet. The negative cases matter as much as the happy paths: wrong amount, wrong payer, expired quote, forged signature, double settlement, payment above the total cap, payment above the per payment cap, payee outside the list, expired budget and revoked budget all revert. The live deployment was also rechecked end to end in an independent QA pass, and every live figure in this package was read back from the chain.

## Built with

Solidity and Foundry for the contracts, with OpenZeppelin libraries. Next.js, TypeScript, wagmi and viem for the web app. Viola UI design tokens for the interface. QDay Aevum testnet for the live deployment, built from the Aevum starter kit by the QDay team.

## Requirements check against the challenge

Live on chain demo with real transactions: met. All four required flows settled on the public testnet, and the refusal is on chain too.
Public GitHub repository: met. https://github.com/Godson-droid/otto
Verified and tested contracts: met on testing, 68 of 68 with fork tests. Contract verification on the Aevum explorer is not offered by the explorer yet, so the full source sits in the public repository instead. This is a platform limit, not a missing deliverable.
Demo video: produced and ready, upload pending approval. This is the one field the form cannot be completed without.
README with architecture and run instructions: met.
Licence and starter kit credit: met, MIT licence and NOTICE file in the repository.
No keys or env files in the repository: met, confirmed by an automated scan and by the pushed tree listing.

## Gaps and open items for Godson

1. Demo video upload. The video is finished but not uploaded anywhere. DoraHacks needs a video link, so this needs your approval to upload to your YouTube as an unlisted video, the same route Reflex used.
2. Track choice. This package leads with Decentralized Payments and treats Native AI Assistants as the secondary angle. If the form allows only one track, Decentralized Payments is the safer home because all four required flows live there, and the agent budget still shows in the description.
3. Creative Agentic Prize. The challenge page lists a 100 dollar Creative Agentic Prize beside the 800, 500 and 200 dollar track prizes. Whether it is a separate award or part of the same pool was not confirmed in the scope pass. Worth a look at submission time, not a blocker.
4. Public app hosting. The web app runs from the repository and is fully shown in the video, but it is not hosted at a public URL. The challenge accepts a demo video in place of a live URL, so this is optional polish rather than a gap in the requirements.
5. Submit path check. Another builder reported seeing an invite only message when trying to submit to this challenge. Before the deadline, it is worth opening the Submit flow on your DoraHacks account once to confirm it accepts your Buidl, so any access problem surfaces early.
