#!/usr/bin/env node
// One time extension of the Otto MCP judge trial.
//
// Budget 14 (the original trial budget) expires 2026-12-12T23:23:39Z, in the
// middle of the hackathon judging window (12 to 14 December 2026). This
// script creates a second trial budget for the SAME trial agent, from the
// SAME owner, sized to the trial wallet's remaining balance (0.40 tUSD8, no
// new funding), with an expiry of 2026-12-20T00:00:00Z so the trial's settle
// path stays live through the whole judging window and beyond. It also
// signs the second budget's trial quotes (proof settle, two judge settles,
// one over cap refusal), whose quote expiry matches the new budget.
//
// Everything is recorded in mcp/trial-state.json under `budget2` and the
// `*Budget2` quote keys. Budget 14's record and quotes are untouched.
// Refuses to run twice. The trial agent key is never read or printed here;
// the proof run (proof-client-budget2.mjs) takes it from the environment,
// exactly like the first proof.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { encodeFunctionData, parseUnits, keccak256, toBytes } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { config, walletFor, loadProjectEnv, budgetAbi, signQuote } from './lib.mjs';

const MCP_DIR = fileURLToPath(new URL('../', import.meta.url)).replace(/\/+$/, '');
const OTTO = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/+$/, '');
const STATE = `${MCP_DIR}/trial-state.json`;
const state = JSON.parse(fs.readFileSync(STATE, 'utf8'));
if (state.budget2) {
  console.error('Refusing to rerun: trial-state.json already records budget2. The trial is already extended.');
  process.exit(1);
}

const cfg = config();
const pub = cfg.pub;
const env = loadProjectEnv(OTTO);

const deployer = walletFor(cfg, env.DEPLOYER_PRIVATE_KEY);
const merchant1 = privateKeyToAccount(env.MERCHANT_PRIVATE_KEY);
const merchant2 = privateKeyToAccount(env.MERCHANT2_PRIVATE_KEY);
if (deployer.account.address.toLowerCase() !== state.budgetOwner.toLowerCase()) {
  throw new Error(`deployer ${deployer.account.address} is not budget 14's owner ${state.budgetOwner}`);
}

// ---------- send helper (legacy, 1 gwei, explicit nonce, like the setup) ----------
async function send(w, { to, data, gas, value = 0n }) {
  const nonce = await pub.getTransactionCount({ address: w.account.address, blockTag: 'pending' });
  const hash = await w.client.sendTransaction({ to, data, gas, value, gasPrice: cfg.gasPrice, nonce, type: 'legacy' });
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000, pollingInterval: 500 });
  if (r.status !== 'success') throw new Error(`tx reverted: ${hash}`);
  return { hash, block: Number(r.blockNumber) };
}

// ---------- create the second trial budget (owner: deployer, same as budget 14) ----------
const EXPIRY = 1797724800; // 2026-12-20T00:00:00Z; the contract requires only expiry > now
const totalCap = parseUnits('0.40', 6); // the trial wallet's remaining balance; no new funding
const perPaymentCap = parseUnits('0.10', 6);
const nextId = await pub.readContract({ address: cfg.budgetContract, abi: budgetAbi, functionName: 'nextBudgetId' });
const createData = encodeFunctionData({
  abi: budgetAbi,
  functionName: 'createBudget',
  args: [state.trialAgent, totalCap, perPaymentCap, BigInt(EXPIRY), [merchant1.address, merchant2.address]],
});
const created = await send(deployer, { to: cfg.budgetContract, data: createData, gas: 400000n });
const budgetId = Number(nextId);
const onChain = await pub.readContract({ address: cfg.budgetContract, abi: budgetAbi, functionName: 'budgetOf', args: [BigInt(budgetId)] });
if (onChain.agent.toLowerCase() !== state.trialAgent.toLowerCase()) throw new Error('budget id mismatch after creation');
if (onChain.owner.toLowerCase() !== deployer.account.address.toLowerCase()) throw new Error('budget owner mismatch after creation');
if (onChain.totalCap !== totalCap || onChain.perPaymentCap !== perPaymentCap || Number(onChain.expiry) !== EXPIRY) {
  throw new Error('budget terms mismatch after creation');
}
console.log(`second trial budget created: id ${budgetId}, tx ${created.hash}`);

// ---------- sign the second budget's trial quotes (expiry matches the new budget) ----------
const SETTLE1 = cfg.settles[0];
async function makeQuote(tag, amount) {
  const q = {
    invoiceId: keccak256(toBytes(`otto-mcp-trial-${tag}`)),
    payer: state.trialAgent,
    amount,
    expiry: BigInt(EXPIRY),
  };
  const signature = await signQuote(cfg, merchant1, SETTLE1, q);
  return {
    settle: SETTLE1,
    quote: { invoiceId: q.invoiceId, payer: q.payer, amount: q.amount.toString(), expiry: q.expiry.toString() },
    signature,
  };
}
state.quotes.proofSettleBudget2 = await makeQuote('budget2-proof-settle', parseUnits('0.05', 6));
state.quotes.judgeSettleBudget2_1 = await makeQuote('budget2-judge-settle-1', parseUnits('0.05', 6));
state.quotes.judgeSettleBudget2_2 = await makeQuote('budget2-judge-settle-2', parseUnits('0.05', 6));
state.quotes.overCapBudget2 = await makeQuote('budget2-over-cap', parseUnits('0.15', 6));

state.budget2 = {
  budgetId,
  budgetOwner: deployer.account.address,
  budgetTx: created.hash,
  terms: {
    totalCapTusd8: '0.40',
    perPaymentCapTusd8: '0.10',
    expiry: EXPIRY,
    expiryIso: new Date(EXPIRY * 1000).toISOString(),
    approvedSellers: [merchant1.address, merchant2.address],
  },
  note: 'Created by trial-extend.mjs so the judge trial covers the full judging window (12 to 14 December 2026); budget 14 expires 2026-12-12T23:23:39Z. Same agent, same owner, same sellers as budget 14. No new funding: the total cap is the trial wallet balance left after budget 14.',
};
fs.writeFileSync(STATE, JSON.stringify(state, null, 2) + '\n');
console.log('state updated at', STATE);
