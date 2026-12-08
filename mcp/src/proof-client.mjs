#!/usr/bin/env node
// End to end proof of the Otto MCP server, run by the maintainer.
//
// Spawns the server over stdio exactly as any MCP client would, with the
// trial agent key supplied through the environment (OTTO_AGENT_PRIVATE_KEY),
// then runs the published trial script: list the trial budget, read its
// status, settle the proof quote, and attempt the two refusal quotes.
// Outcomes are written to mcp/trial-proof.json. Exits nonzero if any
// outcome differs from the expected one.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const MCP_DIR = fileURLToPath(new URL('../', import.meta.url)).replace(/\/+$/, '');
const state = JSON.parse(fs.readFileSync(`${MCP_DIR}/trial-state.json`, 'utf8'));
if (!process.env.OTTO_AGENT_PRIVATE_KEY) {
  console.error('Set OTTO_AGENT_PRIVATE_KEY to the trial agent key (see mcp/README.md) before running the proof.');
  process.exit(1);
}

const transport = new StdioClientTransport({
  command: 'node',
  args: [`${MCP_DIR}/src/server.mjs`],
  env: { ...process.env },
  stderr: 'inherit',
});
const client = new Client({ name: 'otto-mcp-proof', version: '0.1.0' });
await client.connect(transport);

async function call(name, args) {
  const res = await client.callTool({ name, arguments: args });
  const text = res.content.find((c) => c.type === 'text')?.text || '{}';
  const parsed = JSON.parse(text);
  console.log(`\n### ${name}\n${JSON.stringify(parsed, null, 2)}`);
  return parsed;
}

const tools = await client.listTools();
console.log('tools:', tools.tools.map((t) => t.name).join(', '));

const proof = { ranAt: new Date().toISOString(), budgetId: state.budgetId, steps: {} };
proof.steps.serverInfo = await call('server_info', {});
proof.steps.listBudgets = await call('list_budgets', {});
proof.steps.statusBefore = await call('budget_status', { budgetId: state.budgetId });

const payArgs = (q) => ({ budgetId: state.budgetId, settle: q.settle, quote: q.quote, signature: q.signature });
proof.steps.proofSettle = await call('pay_bill', payArgs(state.quotes.proofSettle2));
proof.steps.overCap = await call('pay_bill', payArgs(state.quotes.overCap));
proof.steps.sellerNotListed = await call('attempt_payment', payArgs(state.quotes.sellerNotListed));
proof.steps.statusAfter = await call('budget_status', { budgetId: state.budgetId });

await client.close();

const expect = [
  ['proof settles', proof.steps.proofSettle.outcome === 'settled' && proof.steps.proofSettle.settledOnChain === true],
  ['over cap refused at per payment cap', proof.steps.overCap.outcome === 'refused' && proof.steps.overCap.check === 'per_payment_cap_exceeded' && Boolean(proof.steps.overCap.tx)],
  ['unlisted seller refused at allowlist', proof.steps.sellerNotListed.outcome === 'refused' && proof.steps.sellerNotListed.check === 'seller_not_on_allowlist' && Boolean(proof.steps.sellerNotListed.tx)],
  ['budget spent is exactly the two genuine proof payments', proof.steps.statusAfter.spent === '100000'],
];
let ok = true;
for (const [name, pass] of expect) {
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}`);
  if (!pass) ok = false;
}
proof.expectations = Object.fromEntries(expect);
fs.writeFileSync(`${MCP_DIR}/trial-proof.json`, JSON.stringify(proof, null, 2) + '\n');
console.log('\nproof written to', `${MCP_DIR}/trial-proof.json`);
process.exit(ok ? 0 : 1);
