#!/usr/bin/env node
// Add one more signed trial quote to mcp/trial-state.json.
//
// Usage: node src/trial-quotes.mjs <stateKey> <invoiceTag> <amountTusd8> <settleIndex|stranger>
// Merchant keys come from the project env files at run time and are never
// printed. Only the signed quote (public data) is stored.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseUnits, keccak256, toBytes } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { config, loadProjectEnv, signQuote } from './lib.mjs';

const MCP_DIR = fileURLToPath(new URL('../', import.meta.url)).replace(/\/+$/, '');
const OTTO = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/+$/, '');
const STATE = `${MCP_DIR}/trial-state.json`;
const [key, tag, amount, which] = process.argv.slice(2);
if (!key || !tag || !amount || !which) {
  console.error('usage: trial-quotes.mjs <stateKey> <invoiceTag> <amountTusd8> <settleIndex|stranger>');
  process.exit(1);
}
const state = JSON.parse(fs.readFileSync(STATE, 'utf8'));
if (state.quotes[key]) {
  console.error(`quotes.${key} already exists; refusing to overwrite.`);
  process.exit(1);
}
const cfg = config();
const env = loadProjectEnv(OTTO);
let settleAddr;
let merchantAcct;
if (which === 'stranger') {
  // The stranger merchant key existed only inside trial-setup's process and
  // was discarded, so no new stranger quotes can be minted. This branch is
  // here to fail loudly rather than silently sign with the wrong key.
  console.error('stranger quotes cannot be re minted: the throwaway merchant key was discarded at setup, by design.');
  process.exit(1);
} else {
  settleAddr = cfg.settles[Number(which)];
  merchantAcct = privateKeyToAccount(Number(which) === 0 ? env.MERCHANT_PRIVATE_KEY : env.MERCHANT2_PRIVATE_KEY);
}
const q = {
  invoiceId: keccak256(toBytes(`otto-mcp-trial-${tag}`)),
  payer: state.trialAgent,
  amount: parseUnits(amount, 6),
  expiry: BigInt(state.terms.expiry),
};
const signature = await signQuote(cfg, merchantAcct, settleAddr, q);
state.quotes[key] = {
  settle: settleAddr,
  quote: { invoiceId: q.invoiceId, payer: q.payer, amount: q.amount.toString(), expiry: q.expiry.toString() },
  signature,
};
fs.writeFileSync(STATE, JSON.stringify(state, null, 2) + '\n');
console.log(`added quotes.${key}: invoice ${q.invoiceId}, amount ${amount} tUSD8, settle ${settleAddr}`);
