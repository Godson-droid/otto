// Otto payee identity registration driver.
// Registers Otto's two December 2026 campaign merchants in the PayeeRegistry
// on the Aevum testnet (chain 44005), each linked to the SettleCheckout
// contract its quotes settle through, then reads every registration back
// from chain state, including the PayeeIdentityGate's isRegistered answer
// for both merchants and for an unregistered control address.
// Keys come from the otto env files at runtime and are never printed.
// Usage: node tools/identity/register-payees.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../../examples/package.json', import.meta.url));
const { createPublicClient, createWalletClient, http, defineChain, parseAbi, decodeEventLog } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');

const OTTO = process.env.OTTO_DIR || fileURLToPath(new URL('../../', import.meta.url)).replace(/\/+$/, '');
const RPC = 'https://rpc-test.qday.info';
const PAYEE_REGISTRY = '0x1988838d0a4432df9c38f7d4c0e4aea71af28fc8';
const PAYEE_GATE = '0xb5b4726f096245ac75056e7649d72bed5587f763';
const SETTLE1 = '0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf';
const SETTLE2 = '0x91ABE344F88c312362bB9DE5a1E71B1461971b67';
const DOC = 'https://github.com/Godson-droid/otto/blob/main/IDENTITY_REGISTRY.md';
const CONTROL = '0x000000000000000000000000000000000000dEaD';

const chain = defineChain({
  id: 44005,
  name: 'Aevum testnet',
  nativeCurrency: { name: 'tQDAY', symbol: 'tQDAY', decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});

function loadEnv(path) {
  const out = {};
  for (const line of fs.readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

const env = { ...loadEnv(`${OTTO}/.env`), ...loadEnv(`${OTTO}/.env.live`), ...loadEnv(`${OTTO}/.env.campaign`) };

const registryAbi = parseAbi([
  'function register(string name, string payeeURI, address payeeWallet, address settleContract) returns (uint256 payeeId)',
  'function ownerOf(uint256 payeeId) view returns (address)',
  'function getPayeeWallet(uint256 payeeId) view returns (address)',
  'function nameOf(uint256 payeeId) view returns (string)',
  'function tokenURI(uint256 payeeId) view returns (string)',
  'function settleContractOf(uint256 payeeId) view returns (address)',
  'function payeeIdOfWallet(address wallet) view returns (uint256)',
  'event Registered(uint256 indexed payeeId, string payeeURI, address indexed owner)',
]);
const gateAbi = parseAbi(['function isRegistered(address payee) view returns (bool)', 'function registry() view returns (address)']);

const pub = createPublicClient({ chain, transport: http(RPC, { retryCount: 5, retryDelay: 800 }) });
const deployer = privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY);
const wallet = createWalletClient({ account: deployer, chain, transport: http(RPC, { retryCount: 5, retryDelay: 800 }) });

const gateRegistry = await pub.readContract({ address: PAYEE_GATE, abi: gateAbi, functionName: 'registry' });
console.log(`gate points at registry: ${gateRegistry}`);
if (gateRegistry.toLowerCase() !== PAYEE_REGISTRY.toLowerCase()) throw new Error('gate registry mismatch');

const payees = [
  { name: 'merchant1', address: env.MERCHANT_ADDRESS, settle: SETTLE1, uri: `${DOC}#merchant1` },
  { name: 'merchant2', address: env.MERCHANT2_ADDRESS, settle: SETTLE2, uri: `${DOC}#merchant2` },
];

const results = { payeeRegistry: PAYEE_REGISTRY, payeeGate: PAYEE_GATE, registrations: [], gateChecks: {} };

for (const p of payees) {
  const existing = await pub.readContract({ address: PAYEE_REGISTRY, abi: registryAbi, functionName: 'payeeIdOfWallet', args: [p.address] });
  if (existing !== 0n) {
    console.log(`${p.name}: already registered as payee id ${existing}, skipping`);
    results.registrations.push({ name: p.name, wallet: p.address, payeeId: existing.toString(), tx: null, note: 'already registered' });
    continue;
  }
  const hash = await wallet.writeContract({
    address: PAYEE_REGISTRY,
    abi: registryAbi,
    functionName: 'register',
    args: [p.name, p.uri, p.address, p.settle],
  });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`register ${p.name} failed: ${hash}`);
  let payeeId = null;
  for (const log of receipt.logs) {
    try {
      const ev = decodeEventLog({ abi: registryAbi, data: log.data, topics: log.topics });
      if (ev.eventName === 'Registered') payeeId = ev.args.payeeId;
    } catch {}
  }
  const [owner, w, name, uri, settleContract, byWallet, gateSays] = await Promise.all([
    pub.readContract({ address: PAYEE_REGISTRY, abi: registryAbi, functionName: 'ownerOf', args: [payeeId] }),
    pub.readContract({ address: PAYEE_REGISTRY, abi: registryAbi, functionName: 'getPayeeWallet', args: [payeeId] }),
    pub.readContract({ address: PAYEE_REGISTRY, abi: registryAbi, functionName: 'nameOf', args: [payeeId] }),
    pub.readContract({ address: PAYEE_REGISTRY, abi: registryAbi, functionName: 'tokenURI', args: [payeeId] }),
    pub.readContract({ address: PAYEE_REGISTRY, abi: registryAbi, functionName: 'settleContractOf', args: [payeeId] }),
    pub.readContract({ address: PAYEE_REGISTRY, abi: registryAbi, functionName: 'payeeIdOfWallet', args: [p.address] }),
    pub.readContract({ address: PAYEE_GATE, abi: gateAbi, functionName: 'isRegistered', args: [p.address] }),
  ]);
  const readback = {
    owner,
    wallet: w,
    name,
    tokenURI: uri,
    settleContract,
    payeeIdOfWallet: byWallet.toString(),
    gateIsRegistered: gateSays,
  };
  const ok =
    owner.toLowerCase() === deployer.address.toLowerCase() &&
    w.toLowerCase() === p.address.toLowerCase() &&
    name === p.name &&
    settleContract.toLowerCase() === p.settle.toLowerCase() &&
    byWallet === payeeId &&
    gateSays === true;
  console.log(`${p.name}: payee id ${payeeId} tx ${hash} readback ${ok ? 'VERIFIED' : 'MISMATCH'}`);
  if (!ok) throw new Error(`readback mismatch for ${p.name}: ${JSON.stringify(readback)}`);
  results.registrations.push({ name: p.name, wallet: p.address, settleContract: p.settle, payeeId: payeeId.toString(), tx: hash, readback });
  results.gateChecks[p.name] = gateSays;
}

const control = await pub.readContract({ address: PAYEE_GATE, abi: gateAbi, functionName: 'isRegistered', args: [CONTROL] });
console.log(`gate control (unregistered ${CONTROL}): isRegistered = ${control}`);
if (control !== false) throw new Error('gate did not fail closed for the control address');
results.gateChecks.controlUnregistered = control;

const evidencePath = `${OTTO}/tools/identity/registrations.json`;
const evidence = JSON.parse(fs.readFileSync(evidencePath, 'utf8'));
evidence.payees = results;
fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2));
console.log('recorded payees in tools/identity/registrations.json');
