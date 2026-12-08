// Verify DelegatedSessionKeys source on the Aevum explorer, following the
// route recorded in EXPLORER_VERIFICATION.md: the explorer's Etherscan
// compatible API (module=contract, action=verifysourcecode) with the
// standard JSON input taken from the project's own foundry build info,
// trimmed to the contract's import closure. Compiler solc
// v0.8.24+commit.e11b9ed9, EVM Shanghai, optimiser on at 200 runs, MIT.
// Before submitting, the deployment transaction is re read from chain and
// its input compared against the locally compiled creation bytecode; the
// constructor arguments submitted are the tail of that deployment input.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const OTTO = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/+$/, '');
const API = 'https://explorer-test.qday.info/api';
const RPC = 'https://rpc-test.qday.info';
const ADDRESS = process.argv[2];
const DEPLOY_TX = process.argv[3];
if (!ADDRESS || !DEPLOY_TX) throw new Error('usage: verify-explorer.mjs <address> <deployTx>');

async function rpc(method, params) {
  const res = await fetch(RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const j = await res.json();
  if (j.error) throw new Error(`${method}: ${JSON.stringify(j.error)}`);
  return j.result;
}

// ---- collect the project sources, keyed as foundry keys them ----
// This foundry build writes build info without the compiler input, so the
// standard JSON input is rebuilt from the same files and the settings in
// contracts/foundry.toml (solc 0.8.24, Shanghai, optimiser 200 runs) — the
// settings EXPLORER_VERIFICATION.md records. The bytecode comparison below
// and the explorer's own compilation both fail loudly if they are wrong.
const biDir = `${OTTO}/contracts/out/build-info`;
let pathList = null;
for (const f of fs.readdirSync(biDir)) {
  if (!f.endsWith('.json')) continue;
  const j = JSON.parse(fs.readFileSync(`${biDir}/${f}`, 'utf8'));
  const paths = Object.values(j.source_id_to_path || {});
  if (paths.some((p) => p === 'src/DelegatedSessionKeys.sol')) pathList = paths;
}
if (!pathList) throw new Error('build info for DelegatedSessionKeys not found; run forge build');
const allSources = {};
for (const p of pathList) {
  const full = `${OTTO}/contracts/${p}`;
  if (fs.existsSync(full)) allSources[p] = { content: fs.readFileSync(full, 'utf8') };
}

// ---- trim the standard JSON input to the import closure ----
const REMAPPINGS = [
  ['@openzeppelin/contracts/', 'lib/openzeppelin-contracts/contracts/'],
  ['forge-std/', 'lib/forge-std/src/'],
];
function resolveImport(fromPath, imp) {
  if (imp.startsWith('.')) {
    const dir = fromPath.split('/').slice(0, -1);
    for (const part of imp.split('/')) {
      if (part === '.') continue;
      if (part === '..') dir.pop();
      else dir.push(part);
    }
    return dir.join('/');
  }
  for (const [prefix, target] of REMAPPINGS) {
    if (imp.startsWith(prefix)) return target + imp.slice(prefix.length);
  }
  return imp;
}
function closure(entry) {
  const seen = new Set();
  const queue = [entry];
  while (queue.length) {
    const p = queue.pop();
    if (seen.has(p)) continue;
    seen.add(p);
    const content = allSources[p]?.content;
    if (!content) continue;
    for (const m of content.matchAll(/import\s+(?:[^'"]*from\s+)?['"]([^'"]+)['"]/g)) {
      queue.push(resolveImport(p, m[1]));
    }
  }
  return seen;
}
const keep = closure('src/DelegatedSessionKeys.sol');
const sources = {};
for (const p of keep) {
  if (allSources[p]) sources[p] = allSources[p];
}
console.log('sources in closure:', Object.keys(sources).join(', '));
const standardJson = {
  language: 'Solidity',
  sources,
  settings: {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: 'shanghai',
    remappings: REMAPPINGS.map(([a, b]) => `${a}=${b}`),
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode', 'evm.deployedBytecode'] } },
  },
};

// ---- compare the deployment input against local creation bytecode ----
const artifact = JSON.parse(
  fs.readFileSync(`${OTTO}/contracts/out/DelegatedSessionKeys.sol/DelegatedSessionKeys.json`, 'utf8')
);
const creation = artifact.bytecode.object.replace(/^0x/, '');
const tx = await rpc('eth_getTransactionByHash', [DEPLOY_TX]);
const input = tx.input.replace(/^0x/, '');
if (!input.startsWith(creation)) throw new Error('deployment input does not start with the local creation bytecode');
const ctorArgs = input.slice(creation.length);
console.log('deployment input matches local creation bytecode; constructor args tail:', ctorArgs);

// ---- submit verification ----
async function api(params) {
  const body = new URLSearchParams(params);
  const res = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
  return res.json();
}
const submit = await api({
  module: 'contract',
  action: 'verifysourcecode',
  contractaddress: ADDRESS,
  sourceCode: JSON.stringify(standardJson),
  codeformat: 'solidity-standard-json-input',
  contractname: 'src/DelegatedSessionKeys.sol:DelegatedSessionKeys',
  compilerversion: 'v0.8.24+commit.e11b9ed9',
  licenseType: '2', // MIT
  constructorArguements: ctorArgs,
});
console.log('submit:', JSON.stringify(submit));
let status = null;
if (submit.status === '1') {
  const guid = submit.result;
  // ---- poll for the result ----
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 4000));
    const check = await api({ module: 'contract', action: 'checkverifystatus', guid });
    console.log('check:', JSON.stringify(check));
    if (check.result && /Pass - Verified/i.test(check.result)) {
      status = check.result;
      break;
    }
    if (check.result && /fail/i.test(check.result)) throw new Error(`verification failed: ${check.result}`);
  }
  if (!status) throw new Error('verification did not reach a verdict in time');
} else if (/already verified/i.test(JSON.stringify(submit))) {
  status = 'already verified before this run';
} else {
  throw new Error('verification submission was not accepted');
}

// ---- read back the verified state (explorer v2 API) ----
const res = await fetch(`https://explorer-test.qday.info/api/v2/smart-contracts/${ADDRESS}`);
const entry = await res.json();
console.log(
  'readback: name =', entry?.name,
  '| is_verified =', entry?.is_verified,
  '| compiler =', entry?.compiler_version,
  '| optimisation runs =', entry?.optimization_runs,
  '| evm =', entry?.evm_version,
  '| source length =', (entry?.source_code || '').length
);
if (!entry || entry.name !== 'DelegatedSessionKeys' || entry.is_verified !== true) {
  throw new Error('read back does not show the verified contract');
}
console.log('EXPLORER VERIFY: PASS -', status);
