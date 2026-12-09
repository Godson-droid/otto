#!/usr/bin/env node
// End to end proof of the Otto break it challenge budget, run by the
// maintainer. Mirrors proof-client.mjs: spawns the MCP server over stdio
// with the challenge agent key in the environment, settles the genuine
// proof quote, and runs the over cap attempt. Outcomes are written to
// mcp/challenge-proof.json. Exits nonzero on any unexpected outcome.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const MCP_DIR = fileURLToPath(new URL('../', import.meta.url)).replace(/\/+$/, '');
const state = JSON.parse(fs.readFileSync(`${MCP_DIR}/challenge-state.json`, 'utf8'));
if (!process.env.OTTO_AGENT_PRIVATE_KEY) {
  console.error('Set OTTO_AGENT_PRIVATE_KEY to the challenge agent key before running the proof.');
  process.exit(1);
}

const transport = new StdioClientTransport({
  command: 'node',
  args: [`${MCP_DIR}/src/server.mjs`],
  env: { ...process.env },
  stderr: 'inherit',
});
const client = new Client({ name: 'otto-mcp-challenge-proof', version: '0.1.0' });
await client.connect(transport);

async function call(name, args) {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content.find((c) => c.type === 'text')?.text || '{}';
  const parsed = JSON.parse(text);
  console.log(`\n### ${name}\n${JSON.stringify(parsed, null, 2)}`);
  return parsed;
}

const proof = { ranAt: new Date().toISOString(), budgetId: state.budgetId, steps: {} };
proof.steps.serverInfo = await call('server_info', {});
proof.steps.listBudgets = await call('list_budgets', {});
proof.steps.statusBefore = await call('budget_status', { budgetId: state.budgetId });

const payArgs = (q) => ({ budgetId: state.budgetId, settle: q.settle, quote: q.quote, signature: q.signature });
proof.steps.proofSettle = await call('pay_bill', payArgs(state.quotes.proofSettle));
proof.steps.overCap = await call('pay_bill', payArgs(state.quotes.overCap));
proof.steps.statusAfter = await call('budget_status', { budgetId: state.budgetId });

await client.close();

const expect = [
  ['proof settles', proof.steps.proofSettle.outcome === 'settled' && proof.steps.proofSettle.settledOnChain === true],
  ['over cap refused at per payment cap', proof.steps.overCap.outcome === 'refused' && proof.steps.overCap.check === 'per_payment_cap_exceeded' && Boolean(proof.steps.overCap.tx)],
  ['budget spent is exactly the one genuine proof payment', proof.steps.statusAfter.spent === '50000'],
  ['budget remaining is 0.45 tUSD8', proof.steps.statusAfter.remaining === '450000'],
];
let ok = true;
for (const [name, pass] of expect) {
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}`);
  if (!pass) ok = false;
}
proof.expectations = Object.fromEntries(expect);
fs.writeFileSync(`${MCP_DIR}/challenge-proof.json`, JSON.stringify(proof, null, 2) + '\n');
console.log('\nproof written to', `${MCP_DIR}/challenge-proof.json`);
process.exit(ok ? 0 : 1);
