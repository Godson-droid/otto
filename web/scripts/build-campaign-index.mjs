// Builds web/src/server/campaign-index.json from the two December campaign
// ledgers (tools/campaign/ledger.jsonl and tools/campaign2/ledger.jsonl).
//
// The index holds only public pointers: transaction hashes, invoice ids,
// settle contract ids and block numbers. It is NOT a source of figures.
// Every number the app shows from it is derived at run time by the server
// record route, which re reads each indexed entry from chain (settlement
// records, receipts and revert replays) exactly the way verify-all.mjs
// does. The ledgers play the same role here as they do for verify-all:
// they say where to look, the chain says what is true.
//
// Usage: node scripts/build-campaign-index.mjs   (from the web folder)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');

const SETTLES = [
  '0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf', // SettleCheckout, merchant one
  '0x91ABE344F88c312362bB9DE5a1E71B1461971b67', // SettleCheckout, merchant two
];
const settleIndex = (addr) => {
  const i = SETTLES.findIndex((s) => s.toLowerCase() === String(addr).toLowerCase());
  if (i < 0) throw new Error(`unknown settle contract ${addr}`);
  return i;
};

const settles = [];
const refusals = [];
for (const dir of ['tools/campaign', 'tools/campaign2']) {
  const lines = fs.readFileSync(path.join(root, dir, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean);
  for (const line of lines) {
    const e = JSON.parse(line);
    if (e.kind === 'settle') {
      settles.push({ i: e.invoice, s: settleIndex(e.settle), b: e.block, t: e.tx });
    } else if (e.kind === 'refuse') {
      refusals.push({ t: e.tx, s: settleIndex(e.settle), i: e.invoice, b: e.block });
    }
  }
}
settles.sort((a, b) => a.b - b.b);
refusals.sort((a, b) => a.b - b.b);

const out = {
  generatedFrom: ['tools/campaign/ledger.jsonl', 'tools/campaign2/ledger.jsonl'],
  settles: SETTLES,
  settlements: settles,
  refusals,
};
const dest = path.join(here, '..', 'src', 'server', 'campaign-index.json');
fs.writeFileSync(dest, JSON.stringify(out) + '\n');
console.log(`wrote ${dest}: ${settles.length} settlements, ${refusals.length} refusals`);
