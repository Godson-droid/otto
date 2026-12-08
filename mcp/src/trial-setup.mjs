#!/usr/bin/env node
// One time setup for the Otto MCP judge trial.
//
// Creates a dedicated trial agent wallet (never a campaign wallet), funds it
// from the project's own testnet float, creates a small live budget for it on
// AgentBudget, deploys a throwaway SettleCheckout whose merchant is NOT on
// the budget allowlist (so judges can watch a seller_not_on_allowlist
// refusal), and signs the trial quotes.
//
// Public artefacts (addresses, budget id, funding hashes, signed quotes) are
// written to mcp/trial-state.json. The trial agent's private key is printed
// ONCE to stdout so it can be pasted into mcp/README.md, which is the one
// place the project owner has directed it to be published. The stranger
// merchant key is generated in memory, used to sign one quote, and discarded.
//
// Funding plan (total tUSD8 exposure 0.50, the budget's total cap):
//   deployer -> trial agent   0.08 tUSD8 + 0.02 tQDAY (gas)
//   payer1   -> trial agent   0.42 tUSD8
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { encodeFunctionData, encodeDeployData, parseUnits, keccak256, toBytes } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { config, walletFor, loadProjectEnv, erc20Abi, settleAbi, budgetAbi, signQuote } from './lib.mjs';

const MCP_DIR = fileURLToPath(new URL('../', import.meta.url)).replace(/\/+$/, '');
const OTTO = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/+$/, '');
const STATE = `${MCP_DIR}/trial-state.json`;
if (fs.existsSync(STATE)) {
  console.error(`Refusing to rerun: ${STATE} already exists. The trial is already set up.`);
  process.exit(1);
}

const cfg = config();
const pub = cfg.pub;
const env = loadProjectEnv(OTTO);

const deployer = walletFor(cfg, env.DEPLOYER_PRIVATE_KEY);
const payer1 = walletFor(cfg, env.PAYER_PRIVATE_KEY);
const merchant1 = privateKeyToAccount(env.MERCHANT_PRIVATE_KEY);
const merchant2 = privateKeyToAccount(env.MERCHANT2_PRIVATE_KEY);

const trialKey = generatePrivateKey();
const trialAgent = privateKeyToAccount(trialKey);
const strangerMerchant = privateKeyToAccount(generatePrivateKey()); // signing only, discarded after setup

console.log('trial agent address:', trialAgent.address);
console.log('stranger merchant address:', strangerMerchant.address);

// ---------- send helper (legacy, 1 gwei, explicit nonce, like the campaign) ----------
async function send(w, { to, data, gas, value = 0n }) {
  const nonce = await pub.getTransactionCount({ address: w.account.address, blockTag: 'pending' });
  const hash = await w.client.sendTransaction({ to, data, gas, value, gasPrice: cfg.gasPrice, nonce, type: 'legacy' });
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000, pollingInterval: 500 });
  if (r.status !== 'success') throw new Error(`tx reverted: ${hash}`);
  return { hash, block: Number(r.blockNumber) };
}
const transferData = (to, amount) => encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [to, amount] });

// ---------- fund the trial agent ----------
const funding = [];
funding.push({
  kind: 'fund_tusd8',
  from: deployer.account.address,
  ...(await send(deployer, { to: cfg.token, data: transferData(trialAgent.address, parseUnits('0.08', 6)), gas: 80000n })),
  amountTusd8: '0.08',
});
funding.push({
  kind: 'fund_gas',
  from: deployer.account.address,
  ...(await send(deployer, { to: trialAgent.address, data: '0x', gas: 21000n, value: parseUnits('0.02', 18) })),
  amountTqday: '0.02',
});
funding.push({
  kind: 'fund_tusd8',
  from: payer1.account.address,
  ...(await send(payer1, { to: cfg.token, data: transferData(trialAgent.address, parseUnits('0.42', 6)), gas: 80000n })),
  amountTusd8: '0.42',
});
console.log('funding done:', funding.map((f) => f.hash).join(', '));

// ---------- deploy the stranger SettleCheckout (merchant not allowlisted) ----------
const artifact = JSON.parse(fs.readFileSync(`${OTTO}/contracts/out/SettleCheckout.sol/SettleCheckout.json`, 'utf8'));
const deployAbi = [
  ...settleAbi,
  { type: 'constructor', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'address' }] },
];
const deployData = encodeDeployData({ abi: deployAbi, bytecode: artifact.bytecode.object, args: [cfg.token, strangerMerchant.address] });
const deployNonce = await pub.getTransactionCount({ address: deployer.account.address, blockTag: 'pending' });
const deployHash = await deployer.client.sendTransaction({
  data: deployData,
  gas: 1200000n,
  gasPrice: cfg.gasPrice,
  nonce: deployNonce,
  type: 'legacy',
});
const deployReceipt = await pub.waitForTransactionReceipt({ hash: deployHash, timeout: 180_000, pollingInterval: 500 });
if (deployReceipt.status !== 'success') throw new Error(`stranger settle deploy reverted: ${deployHash}`);
const strangerSettle = deployReceipt.contractAddress;
console.log('stranger SettleCheckout:', strangerSettle, 'deploy tx:', deployHash);

// ---------- create the trial budget (owner: deployer) ----------
const block = await pub.getBlock();
const expiry = Number(block.timestamp) + 4 * 24 * 3600; // a few days out
const totalCap = parseUnits('0.50', 6);
const perPaymentCap = parseUnits('0.10', 6);
const nextId = await pub.readContract({ address: cfg.budgetContract, abi: budgetAbi, functionName: 'nextBudgetId' });
const createData = encodeFunctionData({
  abi: budgetAbi,
  functionName: 'createBudget',
  args: [trialAgent.address, totalCap, perPaymentCap, BigInt(expiry), [merchant1.address, merchant2.address]],
});
const created = await send(deployer, { to: cfg.budgetContract, data: createData, gas: 400000n });
const budgetId = Number(nextId);
const onChain = await pub.readContract({ address: cfg.budgetContract, abi: budgetAbi, functionName: 'budgetOf', args: [BigInt(budgetId)] });
if (onChain.agent.toLowerCase() !== trialAgent.address.toLowerCase()) throw new Error('budget id mismatch after creation');
console.log(`trial budget created: id ${budgetId}, tx ${created.hash}`);

// ---------- sign the trial quotes ----------
const SETTLE1 = cfg.settles[0];
async function makeQuote(tag, settleAddr, merchantAcct, amount) {
  const q = {
    invoiceId: keccak256(toBytes(`otto-mcp-trial-${tag}`)),
    payer: trialAgent.address,
    amount,
    expiry: BigInt(expiry),
  };
  const signature = await signQuote(cfg, merchantAcct, settleAddr, q);
  return {
    settle: settleAddr,
    quote: { invoiceId: q.invoiceId, payer: q.payer, amount: q.amount.toString(), expiry: q.expiry.toString() },
    signature,
  };
}
const quotes = {
  // The quote the maintainer's own proof settles (already settled by the time a judge reads the docs).
  proofSettle: await makeQuote('proof-settle', SETTLE1, merchant1, parseUnits('0.05', 6)),
  // Fresh quotes for the judge to settle.
  judgeSettle1: await makeQuote('judge-settle-1', SETTLE1, merchant1, parseUnits('0.05', 6)),
  judgeSettle2: await makeQuote('judge-settle-2', SETTLE1, merchant1, parseUnits('0.05', 6)),
  // Properly signed, but above the per payment cap: PerPaymentCapExceeded.
  overCap: await makeQuote('over-cap', SETTLE1, merchant1, parseUnits('0.15', 6)),
  // Properly signed by the stranger merchant, whose SettleCheckout is not on the allowlist: PayeeNotAllowed.
  sellerNotListed: await makeQuote('seller-not-listed', strangerSettle, strangerMerchant, parseUnits('0.05', 6)),
};

const state = {
  trial: 'otto-mcp-judge-trial',
  chainId: cfg.chainId,
  agentBudgetContract: cfg.budgetContract,
  token: cfg.token,
  trialAgent: trialAgent.address,
  budgetId,
  budgetOwner: deployer.account.address,
  budgetTx: created.hash,
  terms: {
    totalCapTusd8: '0.50',
    perPaymentCapTusd8: '0.10',
    expiry,
    expiryIso: new Date(expiry * 1000).toISOString(),
    approvedSellers: [merchant1.address, merchant2.address],
  },
  strangerSettle,
  strangerSettleDeployTx: deployHash,
  strangerMerchant: strangerMerchant.address,
  funding,
  quotes,
};
fs.writeFileSync(STATE, JSON.stringify(state, null, 2) + '\n');
console.log('state written to', STATE);
console.log('');
console.log('=== TRIAL AGENT PRIVATE KEY (publish in mcp/README.md only) ===');
console.log(trialKey);
console.log('=== END TRIAL KEY ===');
