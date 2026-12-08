// Otto agent identity registration driver.
// Registers Otto's two December 2026 campaign agents in the AgentIdentityRegistry
// on the Aevum testnet (chain 44005), each linked to the AgentBudget contract
// their budgets live on, then reads every registration back from chain state.
// Keys come from the otto env files at runtime and are never printed.
// Usage: node tools/identity/register-agents.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../../examples/package.json', import.meta.url));
const { createPublicClient, createWalletClient, http, defineChain, parseAbi, decodeEventLog } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');

const OTTO = process.env.OTTO_DIR || fileURLToPath(new URL('../../', import.meta.url)).replace(/\/+$/, '');
const RPC = 'https://rpc-test.qday.info';
const REGISTRY = '0x2fFBC0cD1bcB74022cDc5Ee478ECf92547D2033F';
const AGENT_BUDGET = '0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA';
const DOC = 'https://github.com/Godson-droid/otto/blob/main/IDENTITY_REGISTRY.md';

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

const abi = parseAbi([
  'function register(string name, string agentURI, address agentWallet, address budgetContract) returns (uint256 agentId)',
  'function nextAgentId() view returns (uint256)',
  'function ownerOf(uint256 agentId) view returns (address)',
  'function getAgentWallet(uint256 agentId) view returns (address)',
  'function nameOf(uint256 agentId) view returns (string)',
  'function tokenURI(uint256 agentId) view returns (string)',
  'function budgetContractOf(uint256 agentId) view returns (address)',
  'function agentIdOfWallet(address wallet) view returns (uint256)',
  'event Registered(uint256 indexed agentId, string agentURI, address indexed owner)',
]);

const pub = createPublicClient({ chain, transport: http(RPC, { retryCount: 5, retryDelay: 800 }) });
const deployer = privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY);
const wallet = createWalletClient({ account: deployer, chain, transport: http(RPC, { retryCount: 5, retryDelay: 800 }) });

const agents = [
  { name: 'agent1', address: env.AGENT_ADDRESS, uri: `${DOC}#agent1` },
  { name: 'agent2', address: env.AGENT2_ADDRESS, uri: `${DOC}#agent2` },
];

const results = { registry: REGISTRY, agentBudget: AGENT_BUDGET, registrations: [] };

for (const a of agents) {
  const existing = await pub.readContract({ address: REGISTRY, abi, functionName: 'agentIdOfWallet', args: [a.address] });
  if (existing !== 0n) {
    console.log(`${a.name}: already registered as id ${existing}, skipping`);
    results.registrations.push({ name: a.name, wallet: a.address, agentId: existing.toString(), tx: null, note: 'already registered' });
    continue;
  }
  const hash = await wallet.writeContract({
    address: REGISTRY,
    abi,
    functionName: 'register',
    args: [a.name, a.uri, a.address, AGENT_BUDGET],
  });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(`register ${a.name} failed: ${hash}`);
  let agentId = null;
  for (const log of receipt.logs) {
    try {
      const ev = decodeEventLog({ abi, data: log.data, topics: log.topics });
      if (ev.eventName === 'Registered') agentId = ev.args.agentId;
    } catch {}
  }
  // Read the registration back from chain state; nothing is taken on trust.
  const [owner, w, name, uri, budgetContract, byWallet] = await Promise.all([
    pub.readContract({ address: REGISTRY, abi, functionName: 'ownerOf', args: [agentId] }),
    pub.readContract({ address: REGISTRY, abi, functionName: 'getAgentWallet', args: [agentId] }),
    pub.readContract({ address: REGISTRY, abi, functionName: 'nameOf', args: [agentId] }),
    pub.readContract({ address: REGISTRY, abi, functionName: 'tokenURI', args: [agentId] }),
    pub.readContract({ address: REGISTRY, abi, functionName: 'budgetContractOf', args: [agentId] }),
    pub.readContract({ address: REGISTRY, abi, functionName: 'agentIdOfWallet', args: [a.address] }),
  ]);
  const readback = {
    owner,
    wallet: w,
    name,
    tokenURI: uri,
    budgetContract,
    agentIdOfWallet: byWallet.toString(),
  };
  const ok =
    owner.toLowerCase() === deployer.address.toLowerCase() &&
    w.toLowerCase() === a.address.toLowerCase() &&
    name === a.name &&
    budgetContract.toLowerCase() === AGENT_BUDGET.toLowerCase() &&
    byWallet === agentId;
  console.log(`${a.name}: id ${agentId} tx ${hash} readback ${ok ? 'VERIFIED' : 'MISMATCH'}`);
  if (!ok) throw new Error(`readback mismatch for ${a.name}: ${JSON.stringify(readback)}`);
  results.registrations.push({ name: a.name, wallet: a.address, agentId: agentId.toString(), tx: hash, readback });
}

fs.writeFileSync(`${OTTO}/tools/identity/registrations.json`, JSON.stringify(results, null, 2));
console.log('wrote tools/identity/registrations.json');
