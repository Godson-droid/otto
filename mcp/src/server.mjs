#!/usr/bin/env node
// Otto MCP server.
//
// Lets any MCP capable agent framework spend from an Otto budget on the
// Aevum testnet. The server adds no trust and holds no power of its own:
// it carries a merchant signed quote plus the agent's EIP-3009 authorisation
// to AgentBudget.executePayment, and the contracts enforce every limit
// (per payment cap, total cap, payee allowlist, budget expiry, revocation)
// before any token moves. Refusals are returned as structured results that
// name the contract check which refused, with the reverted transaction hash.
//
// Configuration (environment):
//   OTTO_AGENT_PRIVATE_KEY      the agent key the server signs with (needed for pay_bill)
//   OTTO_SUBMITTER_PRIVATE_KEY  optional gas payer for submissions (defaults to the agent key)
//   OTTO_RPC_URL                default https://rpc-test.qday.info
//   OTTO_CHAIN_ID               default 44005
//   OTTO_TOKEN_ADDRESS          default the live tUSD8 deployment
//   OTTO_BUDGET_ADDRESS         default the live AgentBudget deployment
//   OTTO_SETTLE_ADDRESSES       comma separated SettleCheckout deployments (for status lookups)
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { encodeFunctionData, isAddress, getAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import {
  config,
  walletFor,
  erc20Abi,
  settleAbi,
  budgetAbi,
  signAuth,
  decodeRefusal,
  budgetView,
  unitsToHuman,
} from './lib.mjs';

const cfg = config();
const pub = cfg.pub;
const agentAccount = cfg.agentKey ? privateKeyToAccount(cfg.agentKey) : null;
const submitter = cfg.submitterKey ? walletFor(cfg, cfg.submitterKey) : null;

const server = new McpServer({ name: 'otto-mcp', version: '0.1.0' });

function result(payload) {
  return {
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
  };
}
function failure(message) {
  return { content: [{ type: 'text', text: JSON.stringify({ outcome: 'error', message }) }], isError: true };
}

async function readBudget(budgetId) {
  return pub.readContract({ address: cfg.budgetContract, abi: budgetAbi, functionName: 'budgetOf', args: [BigInt(budgetId)] });
}

// ---------- the payment itself, shared by pay_bill and attempt_payment ----------
async function payBill({ budgetId, settle, quote, signature }) {
  if (!agentAccount || !submitter) {
    return failure('This server has no agent key configured (OTTO_AGENT_PRIVATE_KEY), so it is read only and cannot pay.');
  }
  if (!isAddress(settle)) return failure(`Not an address: ${settle}`);
  const settleAddr = getAddress(settle);
  const q = {
    invoiceId: quote.invoiceId,
    payer: getAddress(quote.payer),
    amount: BigInt(quote.amount),
    expiry: BigInt(quote.expiry),
  };
  if (q.payer.toLowerCase() !== agentAccount.address.toLowerCase()) {
    return result({
      outcome: 'refused',
      check: 'quote_payer_is_not_the_budget_agent',
      detail: `The quote names payer ${q.payer}; this server acts for agent ${agentAccount.address}. AgentBudget would refuse this with PayerNotAgent, so no transaction was sent.`,
      budgetId: Number(budgetId),
      invoiceId: q.invoiceId,
      tx: null,
    });
  }

  const auth = await signAuth(cfg, agentAccount, settleAddr, q);
  const args = [BigInt(budgetId), settleAddr, [q.invoiceId, q.payer, q.amount, q.expiry], signature, 0n, q.expiry, auth.v, auth.r, auth.s];

  // Ask the chain first, so a refusal can be named precisely. The real
  // transaction is still sent afterwards: a refusal that only exists in a
  // simulation is not evidence, so refusals land on chain like settlements do.
  let simulatedRefusal = null;
  try {
    await pub.simulateContract({
      address: cfg.budgetContract,
      abi: budgetAbi,
      functionName: 'executePayment',
      args,
      account: submitter.account.address,
    });
  } catch (e) {
    simulatedRefusal = decodeRefusal(e);
  }

  const data = encodeFunctionData({ abi: budgetAbi, functionName: 'executePayment', args });
  const nonce = await pub.getTransactionCount({ address: submitter.account.address, blockTag: 'pending' });
  let hash;
  try {
    hash = await submitter.client.sendTransaction({
      to: cfg.budgetContract,
      data,
      gas: 300000n,
      gasPrice: cfg.gasPrice,
      nonce,
      type: 'legacy',
    });
  } catch (e) {
    const refusal = decodeRefusal(e) || simulatedRefusal;
    return result({
      outcome: 'refused',
      check: refusal ? refusal.check : 'submission_failed',
      error: refusal ? refusal.error : undefined,
      detail: refusal
        ? 'The contract refused this payment before the transaction could be sent.'
        : `Submission failed: ${String(e.message || e).slice(0, 300)}`,
      budgetId: Number(budgetId),
      invoiceId: q.invoiceId,
      tx: null,
    });
  }
  const receipt = await pub.waitForTransactionReceipt({ hash, timeout: 180_000, pollingInterval: 500 });

  if (receipt.status === 'success') {
    const settled = await pub.readContract({
      address: settleAddr,
      abi: settleAbi,
      functionName: 'isSettled',
      args: [q.invoiceId, q.amount],
    });
    const st = await pub.readContract({ address: settleAddr, abi: settleAbi, functionName: 'settlementOf', args: [q.invoiceId] });
    const b = await readBudget(budgetId);
    return result({
      outcome: 'settled',
      tx: hash,
      block: Number(receipt.blockNumber),
      budgetId: Number(budgetId),
      invoiceId: q.invoiceId,
      settleCheckout: settleAddr,
      amount: q.amount.toString(),
      amountTusd8: unitsToHuman(q.amount),
      settledOnChain: settled,
      settledAmount: st.amount.toString(),
      settledAmountTusd8: unitsToHuman(st.amount),
      budgetSpent: b.spent.toString(),
      budgetSpentTusd8: unitsToHuman(b.spent),
      budgetRemaining: (b.totalCap - b.spent).toString(),
      budgetRemainingTusd8: unitsToHuman(b.totalCap - b.spent),
    });
  }

  const refusal = simulatedRefusal;
  return result({
    outcome: 'refused',
    tx: hash,
    block: Number(receipt.blockNumber),
    check: refusal ? refusal.check : 'reverted_on_chain',
    error: refusal ? refusal.error : undefined,
    errorArgs: refusal ? refusal.args : undefined,
    detail: refusal
      ? `AgentBudget/SettleCheckout refused this payment at the ${refusal.error} check. The transaction reverted on chain and no token moved.`
      : 'The transaction reverted on chain and no token moved; the revert carried no decodable custom error.',
    budgetId: Number(budgetId),
    invoiceId: q.invoiceId,
    amount: q.amount.toString(),
    amountTusd8: unitsToHuman(q.amount),
  });
}

// ---------- tools ----------
server.registerTool(
  'server_info',
  {
    description:
      'Describe this Otto MCP server: the chain, the contracts it talks to, and the agent address it acts for (if a key is configured). Read only.',
    inputSchema: {},
  },
  async () =>
    result({
      name: 'otto-mcp',
      chainId: cfg.chainId,
      rpcUrl: cfg.rpcUrl,
      token: cfg.token,
      agentBudgetContract: cfg.budgetContract,
      settleCheckouts: cfg.settles,
      agent: agentAccount ? agentAccount.address : null,
      submitter: submitter ? submitter.account.address : null,
      canPay: Boolean(agentAccount && submitter),
    })
);

server.registerTool(
  'list_budgets',
  {
    description:
      'List the AgentBudget budgets an agent address holds, read live from chain. Defaults to the agent this server is configured with.',
    inputSchema: { agent: z.string().optional().describe('Agent address. Defaults to the configured agent.') },
  },
  async ({ agent }) => {
    const who = agent ? getAddress(agent) : agentAccount?.address;
    if (!who) return failure('No agent address given and no OTTO_AGENT_PRIVATE_KEY configured.');
    const next = await pub.readContract({ address: cfg.budgetContract, abi: budgetAbi, functionName: 'nextBudgetId' });
    const budgets = [];
    for (let id = 1n; id < next; id++) {
      try {
        const b = await pub.readContract({ address: cfg.budgetContract, abi: budgetAbi, functionName: 'budgetOf', args: [id] });
        if (b.agent.toLowerCase() === who.toLowerCase()) budgets.push(budgetView(b, id));
      } catch {
        /* a gap in ids reads as not found; skip it */
      }
    }
    return result({ agent: who, budgets });
  }
);

server.registerTool(
  'budget_status',
  {
    description:
      "Read one budget's full state from chain: owner, agent, caps, spent, remaining, expiry, revoked state, which of the known SettleCheckout merchants are on its payee allowlist, and the agent's tUSD8 balance.",
    inputSchema: { budgetId: z.union([z.number(), z.string()]).describe('The on chain budget id.') },
  },
  async ({ budgetId }) => {
    let b;
    try {
      b = await readBudget(budgetId);
    } catch (e) {
      const refusal = decodeRefusal(e);
      return failure(`Budget ${budgetId} could not be read (${refusal ? refusal.error : 'not found'}).`);
    }
    const view = budgetView(b, budgetId);
    const sellers = [];
    for (const settle of cfg.settles) {
      try {
        const merchant = await pub.readContract({ address: settle, abi: settleAbi, functionName: 'merchant' });
        const allowed = await pub.readContract({
          address: cfg.budgetContract,
          abi: budgetAbi,
          functionName: 'isPayeeAllowed',
          args: [BigInt(budgetId), merchant],
        });
        sellers.push({ settleCheckout: settle, merchant, onAllowlist: allowed });
      } catch {
        sellers.push({ settleCheckout: settle, merchant: null, onAllowlist: null });
      }
    }
    const balance = await pub.readContract({ address: cfg.token, abi: erc20Abi, functionName: 'balanceOf', args: [b.agent] });
    return result({ ...view, sellers, agentTokenBalance: balance.toString(), agentTokenBalanceTusd8: unitsToHuman(balance) });
  }
);

const quoteSchema = z.object({
  invoiceId: z.string().describe('bytes32 invoice id from the signed quote (0x hex).'),
  payer: z.string().describe('The payer address named in the quote. Must be the budget agent.'),
  amount: z.string().describe('Exact amount in tUSD8 units (6 decimals), e.g. "50000" for 0.05 tUSD8.'),
  expiry: z.string().describe('Quote expiry, unix seconds.'),
});
const payBillSchema = {
  budgetId: z.union([z.number(), z.string()]).describe('The on chain budget id to spend from.'),
  settle: z.string().describe('The SettleCheckout contract the quote belongs to.'),
  quote: quoteSchema,
  signature: z.string().describe("The merchant's EIP-712 signature over the quote (0x hex, 65 bytes)."),
};

server.registerTool(
  'pay_bill',
  {
    description:
      'Pay one merchant signed Otto bill from a budget. The server signs the agent EIP-3009 authorisation (nonce = quote hash) and submits AgentBudget.executePayment. On success the settlement is read back from SettleCheckout and returned. On refusal the result names the contract check that refused (per payment cap, total cap, seller not on allowlist, budget expired or revoked, quote expired, bad quote signature, already settled, ...) and carries the reverted transaction hash. A refusal is a normal, reportable outcome of this tool, not a server error.',
    inputSchema: payBillSchema,
  },
  async (args) => payBill(args)
);

server.registerTool(
  'attempt_payment',
  {
    description:
      'Alias of pay_bill, sharing the same implementation. Attempts one merchant signed Otto bill against a budget and reports either the settlement (read back from chain) or the named contract check that refused it, with the reverted transaction hash.',
    inputSchema: payBillSchema,
  },
  async (args) => payBill(args)
);

await server.connect(new StdioServerTransport());
console.error('otto-mcp listening on stdio');
