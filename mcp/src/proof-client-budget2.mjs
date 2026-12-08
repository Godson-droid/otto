#!/usr/bin/env node
// End to end proof of the Otto MCP server against the SECOND trial budget
// (created by trial-extend.mjs), run by the maintainer.
//
// Spawns the server over stdio exactly as any MCP client would, with the
// trial agent key supplied through the environment (OTTO_AGENT_PRIVATE_KEY),
// then runs the second budget's trial script: read its status, settle the
// proof quote (0.05 tUSD8, the smallest sensible spend), and attempt the
// over cap quote, which must refuse on chain. The rest of the budget is left
// for judges. Outcomes are written to mcp/trial-proof-budget2.json and the
// proof hashes are merged into mcp/trial-state.json under budget2.proof.
// Exits nonzero if any outcome differs from the expected one.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const MCP_DIR = fileURLToPath(new URL('../', import.meta.url)).replace(/\/+$/, '');
const STATE = `${MCP_DIR}/trial-state.json`;
const state = JSON.parse(fs.readFileSync(STATE, 'utf8'));
if (!state.budget2) {
  console.error('trial-state.json has no budget2; run src/trial-extend.mjs first.');
  process.exit(1);
}
if (state.budget2.proof) {
  console.error('budget2 already has a recorded proof; refusing to spend from it again.');
  process.exit(1);
}
if (!process.env.OTTO_AGENT_PRIVATE_KEY) {
  console.error('Set OTTO_AGENT_PRIVATE_KEY to the trial agent key (see mcp/README.md) before running the proof.');
  process.exit(1);
}
const BUDGET_ID = state.budget2.budgetId;

const transport = new StdioClientTransport({
  command: 'node',
  args: [`${MCP_DIR}/src/server.mjs`],
  env: { ...process.env },
  stderr: 'inherit',
});
const client = new Client({ name: 'otto-mcp-proof-budget2', version: '0.1.0' });
await client.connect(transport);

async function call(name, args) {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content.find((c) => c.type === 'text')?.text || '{}';
  const parsed = JSON.parse(text);
  console.log(`\n### ${name}\n${JSON.stringify(parsed, null, 2)}`);
  return parsed;
}

const proof = { ranAt: new Date().toISOString(), budgetId: BUDGET_ID, steps: {} };
proof.steps.serverInfo = await call('server_info', {});
proof.steps.statusBefore = await call('budget_status', { budgetId: BUDGET_ID });

const payArgs = (q) => ({ budgetId: BUDGET_ID, settle: q.settle, quote: q.quote, signature: q.signature });
proof.steps.proofSettle = await call('pay_bill', payArgs(state.quotes.proofSettleBudget2));
proof.steps.overCap = await call('pay_bill', payArgs(state.quotes.overCapBudget2));
proof.steps.statusAfter = await call('budget_status', { budgetId: BUDGET_ID });

await client.close();

const expect = [
  ['proof settles', proof.steps.proofSettle.outcome === 'settled' && proof.steps.proofSettle.settledOnChain === true],
  ['over cap refused at per payment cap', proof.steps.overCap.outcome === 'refused' && proof.steps.overCap.check === 'per_payment_cap_exceeded' && Boolean(proof.steps.overCap.tx)],
  ['budget spent is exactly the one genuine proof payment', proof.steps.statusAfter.spent === '50000'],
];
let ok = true;
for (const [name, pass] of expect) {
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}`);
  if (!pass) ok = false;
}
proof.expectations = Object.fromEntries(expect);
fs.writeFileSync(`${MCP_DIR}/trial-proof-budget2.json`, JSON.stringify(proof, null, 2) + '\n');
console.log('\nproof written to', `${MCP_DIR}/trial-proof-budget2.json`);

if (ok) {
  state.budget2.proof = {
    ranAt: proof.ranAt,
    settleTx: proof.steps.proofSettle.tx,
    settleBlock: proof.steps.proofSettle.block,
    settleAmountTusd8: '0.05',
    refusalTx: proof.steps.overCap.tx,
    refusalBlock: proof.steps.overCap.block,
    refusalCheck: proof.steps.overCap.check,
    spentAfterTusd8: '0.05',
    remainingAfterTusd8: '0.35',
  };
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2) + '\n');
  console.log('budget2.proof merged into', STATE);
}
process.exit(ok ? 0 : 1);
