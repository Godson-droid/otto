#!/usr/bin/env node
// One time setup for the Otto break it challenge (Option C).
//
// Mirrors trial-setup.mjs, but on a fully separate wallet so the judge
// trial budgets 14 and 15 stay untouched: a fresh challenge agent is
// funded with exactly 0.50 tUSD8 plus 0.02 tQDAY of gas, a dedicated
// budget is created for it on AgentBudget, a throwaway SettleCheckout
// whose merchant is NOT on the allowlist is deployed (the original trial
// stranger merchant key was discarded at trial setup, so a new stranger
// checkout is deployed the same way), and the challenge quotes are signed.
//
// Funding sources: the tUSD8 comes from merchant two, the project wallet
// that currently holds the float (the original trial sources, deployer
// and payer one, no longer hold 0.50 tUSD8 between them); the gas comes
// from the deployer, as in the trial setup.
//
// Public artefacts go to mcp/challenge-state.json. The challenge agent
// key is written to /tmp/otto-challenge-key (mode 600) for the proof run
// and the README step, and is published in mcp/README.md by design.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { encodeFunctionData, encodeDeployData, parseUnits, keccak256, toBytes } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { config, walletFor, loadProjectEnv, erc20Abi, settleAbi, budgetAbi, signQuote } from './lib.mjs';

const MCP_DIR = fileURLToPath(new URL('../', import.meta.url)).replace(/\/+$/, '');
const OTTO = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/+$/, '');
const STATE = `${MCP_DIR}/challenge-state.json`;
if (fs.existsSync(STATE)) {
  console.error(`Refusing to rerun: ${STATE} already exists. The challenge is already set up.`);
  process.exit(1);
}

const cfg = config();
const pub = cfg.pub;
const env = loadProjectEnv(OTTO);

const deployer = walletFor(cfg, env.DEPLOYER_PRIVATE_KEY);
const merchant1 = privateKeyToAccount(env.MERCHANT_PRIVATE_KEY);
const merchant2 = privateKeyToAccount(env.MERCHANT2_PRIVATE_KEY);
const merchant2Wallet = walletFor(cfg, env.MERCHANT2_PRIVATE_KEY);

const challengeKey = generatePrivateKey();
const challengeAgent = privateKeyToAccount(challengeKey);
const strangerMerchant = privateKeyToAccount(generatePrivateKey()); // signing only, discarded after setup

console.log('challenge agent address:', challengeAgent.address);
console.log('stranger merchant address:', strangerMerchant.address);

// Confirm the challenge address is new and unused on chain.
const [nonce0, tokenBal0, nativeBal0, code0] = await Promise.all([
  pub.getTransactionCount({ address: challengeAgent.address }),
  pub.readContract({ address: cfg.token, abi: erc20Abi, functionName: 'balanceOf', args: [challengeAgent.address] }),
  pub.getBalance({ address: challengeAgent.address }),
  pub.getCode({ address: challengeAgent.address }),
]);
if (nonce0 !== 0 || tokenBal0 !== 0n || nativeBal0 !== 0n || (code0 && code0 !== '0x')) {
  throw new Error('generated challenge address is not unused on chain; aborting');
}
console.log('challenge address confirmed unused: nonce 0, balances 0, no code');

fs.writeFileSync('/tmp/otto-challenge-key', challengeKey + '\n', { mode: 0o600 });

// ---------- send helper (legacy, 1 gwei, explicit nonce, like the trial) ----------
async function send(w, { to, data, gas, value = 0n }) {
  const nonce = await pub.getTransactionCount({ address: w.account.address, blockTag: 'pending' });
  const hash = await w.client.sendTransaction({ to, data, gas, value, gasPrice: cfg.gasPrice, nonce, type: 'legacy' });
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000, pollingInterval: 500 });
  if (r.status !== 'success') throw new Error(`tx reverted: ${hash}`);
  return { hash, block: Number(r.blockNumber) };
}
const transferData = (to, amount) => encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [to, amount] });

// ---------- fund the challenge agent: exactly 0.50 tUSD8 and 0.02 tQDAY ----------
const funding = [];
funding.push({
  kind: 'fund_tusd8',
  from: merchant2Wallet.account.address,
  ...(await send(merchant2Wallet, { to: cfg.token, data: transferData(challengeAgent.address, parseUnits('0.50', 6)), gas: 80000n })),
  amountTusd8: '0.50',
});
funding.push({
  kind: 'fund_gas',
  from: deployer.account.address,
  ...(await send(deployer, { to: challengeAgent.address, data: '0x', gas: 21000n, value: parseUnits('0.02', 18) })),
  amountTqday: '0.02',
});
console.log('funding done:', funding.map((f) => f.hash).join(', '));
const fundedBal = await pub.readContract({ address: cfg.token, abi: erc20Abi, functionName: 'balanceOf', args: [challengeAgent.address] });
if (fundedBal !== parseUnits('0.50', 6)) throw new Error(`challenge agent tUSD8 balance after funding is ${fundedBal}, expected 500000`);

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

// ---------- create the challenge budget (owner: deployer, as budgets 14 and 15) ----------
const expiry = 1797724800; // 2026-12-20T00:00:00Z, the brief's fixed expiry
const totalCap = parseUnits('0.50', 6);
const perPaymentCap = parseUnits('0.10', 6);
const nextId = await pub.readContract({ address: cfg.budgetContract, abi: budgetAbi, functionName: 'nextBudgetId' });
const createData = encodeFunctionData({
  abi: budgetAbi,
  functionName: 'createBudget',
  args: [challengeAgent.address, totalCap, perPaymentCap, BigInt(expiry), [merchant1.address, merchant2.address]],
});
const created = await send(deployer, { to: cfg.budgetContract, data: createData, gas: 400000n });
const budgetId = Number(nextId);
const onChain = await pub.readContract({ address: cfg.budgetContract, abi: budgetAbi, functionName: 'budgetOf', args: [BigInt(budgetId)] });
if (onChain.agent.toLowerCase() !== challengeAgent.address.toLowerCase()) throw new Error('budget id mismatch after creation');
console.log(`challenge budget created: id ${budgetId}, tx ${created.hash}`);

// ---------- sign the challenge quotes ----------
const SETTLE1 = cfg.settles[0];
async function makeQuote(tag, settleAddr, merchantAcct, amount) {
  const q = {
    invoiceId: keccak256(toBytes(`otto-mcp-challenge-${tag}`)),
    payer: challengeAgent.address,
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
  proofSettle: await makeQuote('proof-settle', SETTLE1, merchant1, parseUnits('0.05', 6)),
  judgeSettle: await makeQuote('judge-settle', SETTLE1, merchant1, parseUnits('0.05', 6)),
  overCap: await makeQuote('over-cap', SETTLE1, merchant1, parseUnits('0.15', 6)),
  sellerNotListed: await makeQuote('seller-not-listed', strangerSettle, strangerMerchant, parseUnits('0.05', 6)),
};

const state = {
  challenge: 'otto-mcp-break-it-challenge',
  chainId: cfg.chainId,
  agentBudgetContract: cfg.budgetContract,
  token: cfg.token,
  challengeAgent: challengeAgent.address,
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
console.log('challenge budget id:', budgetId);
