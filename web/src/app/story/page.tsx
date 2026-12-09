"use client";

import { agentBudgetAbi, delegatedSessionKeysAbi, settleCheckoutAbi, txUrl } from "@aevum-kit/aevum";
import type { Address, Hex } from "viem";
import Link from "next/link";
import { useReadContracts } from "wagmi";
import { useToken } from "@/components/useToken";
import { Notice, Skl, Tag } from "@/components/ui";
import { repoUrl } from "@/lib/env";
import { useNetwork } from "@/lib/network";
import { fmtAmount, fmtDateTime, shortAddress } from "@/lib/otto";

/**
 * The four moments on this page, each one a real transaction whose receipt was
 * read back over the chain RPC before it was featured here. Sources:
 * mcp/challenge-state.json and mcp/scoreboard.md for steps one and two, and
 * DELEGATION_EVIDENCE.md for steps three and four. The figures beside each
 * moment are read live from the contracts; the amounts inside the prose are
 * the amounts those transactions carried, as their receipts and replays show.
 */

/** Merchant one's SettleCheckout, the checkout the challenge budget pays through. */
const SETTLE_ONE: Address = "0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf";
const BUDGET_ID = 16n;
const CHALLENGE_AGENT: Address = "0x3F2De5f0853e7b9987c7ED98aa8eF689a17cF1f4";

/** Step one: the challenge budget's genuine settlement, from the maintainer proof set. */
const SETTLE_TX = "0x79d2b2202be948cab4d2d00cd7c95a56e171d55677fdc5ee22f56ccf2aaae7f2";
const SETTLE_INVOICE: Hex = "0x0f4aa3b1e1e057060f22ae28d29628c3ef0038d222d1d6b0ad2095e8f3e2ad44";
const SETTLE_AMOUNT = 50000n;

/** Step two: the over cap refusal against the same budget. Offered 0.15 against a cap of 0.10, decoded by replay. */
const OVERCAP_TX = "0x67a80e307f7a6b33653765c3d14bde75721da29005bae217b0d3f538200040c7";
const OVERCAP_OFFERED = 150000n;

/** Step three: the delegation proof tree, sessions 1 to 3 on DelegatedSessionKeys. */
const CHILD_CREATE_TX = "0x1bf99bfbecd9434cf919432886e29cab39fcaa9a94d8a33fb2dbb71efece8973";
const GRANDCHILD_CREATE_TX = "0xb71ec9e21668128c09e9bb265ae946ee1f707a225492538cbd0f58e336a7a7d7";
const CHILD_SETTLE_TX = "0xad1fb040b294109b9a6cbfb6a41d56e4ce4cc69f5fc9f04d5a4c6fa9bdcbd6a5";
const GRANDCHILD_SETTLE_TX = "0x086a944257a596ef227bde4b685c92bfc1917b9df6c0c36049fb8b38ca1148de";

/** Step four: tree two, sessions 4 and 5. Tightening first, then the cascade. */
const CHILD2_SETTLE_TX = "0x3e7e68d6ddd7d28876dbe8f750c90ab9d4a8f98d72d5cfa4b66dadd7d98138a7";
const TIGHTEN_TX = "0x9b784c8c2b1aa8210df58cab30b2edf786974503ff5102640ba00b2d5f3e6938";
const TIGHTEN_REFUSAL_TX = "0x290fce0297cfacc0791b91d42b3d5ea4760f270e51b024c98ad6a09bd985d4bf";
const ROOT2_REVOKE_TX = "0x39207a0e8a3bbefafc80e62d2b85acf4e1aff01fe48f5c4b3513acfcd0764fa4";
const CASCADE_REFUSAL_TX = "0x5fa95ffaee352a77fc1b82621fb62a9786d0df5e40228f475ede9d3d78b5b33b";

const TREE_ONE_IDS = [1n, 2n, 3n];
const TREE_TWO_IDS = [4n, 5n];
const ROLES: Record<string, string> = { "1": "Root", "2": "Child", "3": "Grandchild", "4": "Root two", "5": "Child two" };
const SELLER_SCOPE: Record<string, string> = {
  "1": "Both campaign merchants",
  "2": "Merchant one only",
  "3": "Merchant one only",
  "4": "Both campaign merchants",
  "5": "Merchant one only",
};

interface Budget {
  owner: Address;
  agent: Address;
  totalCap: bigint;
  perPaymentCap: bigint;
  spent: bigint;
  expiry: bigint;
  revoked: boolean;
}

interface Settlement {
  payer: Address;
  amount: bigint;
  paidAt: bigint;
  quoteHash: Hex;
}

interface DSession {
  owner: Address;
  sessionKey: Address;
  funder: Address;
  parentId: bigint;
  perPaymentCap: bigint;
  totalCap: bigint;
  spent: bigint;
  expiry: bigint;
  nonce: bigint;
  revoked: boolean;
}

export default function StoryPage() {
  const { net } = useNetwork();
  const appChain = net.chain;
  const budgetContract = net.agentBudget;
  const delegated = net.delegatedSessionKeys;
  const token = useToken();

  const budgetRead = useReadContracts({
    contracts: [
      {
        address: budgetContract!,
        abi: agentBudgetAbi,
        functionName: "budgetOf" as const,
        args: [BUDGET_ID] as const,
        chainId: appChain.id,
      },
      {
        address: SETTLE_ONE,
        abi: settleCheckoutAbi,
        functionName: "settlementOf" as const,
        args: [SETTLE_INVOICE] as const,
        chainId: appChain.id,
      },
      {
        address: SETTLE_ONE,
        abi: settleCheckoutAbi,
        functionName: "isSettled" as const,
        args: [SETTLE_INVOICE, SETTLE_AMOUNT] as const,
        chainId: appChain.id,
      },
    ],
    query: { enabled: Boolean(budgetContract), refetchInterval: 30_000 },
  });
  const budget = budgetRead.data?.[0]?.result as Budget | undefined;
  const settlement = budgetRead.data?.[1]?.result as Settlement | undefined;
  const settled = budgetRead.data?.[2]?.result as boolean | undefined;

  const sessionsRead = useReadContracts({
    contracts: [...TREE_ONE_IDS, ...TREE_TWO_IDS].map((sid) => ({
      address: delegated!,
      abi: delegatedSessionKeysAbi,
      functionName: "sessionOf" as const,
      args: [sid] as const,
      chainId: appChain.id,
    })),
    query: { enabled: Boolean(delegated), refetchInterval: 30_000 },
  });
  const sessionOf = (sid: bigint): DSession | undefined => {
    const idx = [...TREE_ONE_IDS, ...TREE_TWO_IDS].findIndex((x) => x === sid);
    return sessionsRead.data?.[idx]?.result as DSession | undefined;
  };
  const root = sessionOf(1n);
  const child = sessionOf(2n);
  const grandchild = sessionOf(3n);
  const root2 = sessionOf(4n);
  const child2 = sessionOf(5n);
  const loading = Boolean(budgetContract) && !budgetRead.data;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1 className="text-heading-page">The story in four moments</h1>
          <p className="page-sub">
            Four real moments from the live record, in the order they happened. A bill settles. A bill is refused, and
            the check that stopped it is named. A session hands a narrower slice of itself to a new key. A root is
            revoked, and its child dies in the same instant. Every figure on this page is read from the contracts now,
            and every moment links to its transaction on the explorer. No wallet is needed, and no other page is
            needed. Two minutes, start to finish.
          </p>
        </div>
      </div>

      {!budgetContract && (
        <Notice tone="warning" title="The story lives on the Aevum testnet">
          The budgets and sessions in this story sit on the Aevum testnet. Switch networks in the top bar to read them
          live.
        </Notice>
      )}

      {loading && (
        <section className="card stack" aria-label="Reading the story">
          <Skl height={22} width="38%" />
          <Skl height={14} width="72%" />
          <Skl height={14} width="52%" />
        </section>
      )}

      <section className="card stack" aria-label="Step one, a bill settles">
        <div className="row-between">
          <h2 className="text-title-card">One. A bill settles, exactly as quoted</h2>
          {settled ? <Tag tone="accent">Settled on chain</Tag> : <Tag>Reading</Tag>}
        </div>
        <p className="card-sub" style={{ maxWidth: "68ch" }}>
          Merchant one signed a bill for {fmtAmount(SETTLE_AMOUNT, token.decimals)} naming the challenge agent as the
          payer. The agent authorised the payment, and AgentBudget checked the signed quote, the seller and the budget
          caps before it paid. The checkout then recorded the settlement at exactly the quoted amount. Nothing more
          moved, and nothing less was paid.
        </p>
        <div className="grid-3">
          <div>
            <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Amount settled, read live</p>
            <p className="text-number-large tnum" style={{ marginTop: 4 }}>
              {settlement ? fmtAmount(settlement.amount, token.decimals) : "…"}
            </p>
            <p className="fine" style={{ marginTop: 6 }}>The amount the checkout itself recorded for this bill</p>
          </div>
          <div>
            <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Paid by</p>
            <p className="text-number-large tnum" style={{ marginTop: 4 }}>
              {settlement ? shortAddress(settlement.payer, 8, 6) : "…"}
            </p>
            <p className="fine" style={{ marginTop: 6 }}>The challenge agent, {shortAddress(CHALLENGE_AGENT, 8, 6)}, spending under budget 16</p>
          </div>
          <div>
            <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Budget 16 spent, live</p>
            <p className="text-number-large tnum" style={{ marginTop: 4 }}>
              {budget ? `${fmtAmount(budget.spent, token.decimals, "")} of ${fmtAmount(budget.totalCap, token.decimals)}` : "…"}
            </p>
            <p className="fine" style={{ marginTop: 6 }}>
              {settlement ? `This bill settled on ${fmtDateTime(Number(settlement.paidAt))}` : "Reading the budget"}
            </p>
          </div>
        </div>
        <TxRow label="The settlement transaction" tx={SETTLE_TX} />
      </section>

      <section className="card stack" aria-label="Step two, a bill is refused">
        <div className="row-between">
          <h2 className="text-title-card">Two. A bill is refused, and the check is named</h2>
          <Tag tone="error">Refused: PerPaymentCapExceeded</Tag>
        </div>
        <p className="card-sub" style={{ maxWidth: "68ch" }}>
          Four blocks later, the same budget was offered a bill for {fmtAmount(OVERCAP_OFFERED, token.decimals)}. The
          per payment cap on budget 16 is {budget ? fmtAmount(budget.perPaymentCap, token.decimals) : "0.10 tUSD8"}, so
          the call reverted at the cap check and nothing moved. A refusal costs the sender the gas of one failed
          transaction, and nothing else. It protects everything else: the budget stayed intact, the wallet kept its
          balance, and the money this bill tried to move stayed exactly where it was.
        </p>
        <div className="grid-3">
          <div>
            <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Offered</p>
            <p className="text-number-large tnum" style={{ marginTop: 4 }}>{fmtAmount(OVERCAP_OFFERED, token.decimals)}</p>
            <p className="fine" style={{ marginTop: 6 }}>The amount inside the refused call, decoded by replaying it</p>
          </div>
          <div>
            <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Allowed</p>
            <p className="text-number-large tnum" style={{ marginTop: 4 }}>
              {budget ? fmtAmount(budget.perPaymentCap, token.decimals) : "…"}
            </p>
            <p className="fine" style={{ marginTop: 6 }}>The per payment cap on budget 16, read live</p>
          </div>
          <div>
            <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Moved by the refusal</p>
            <p className="text-number-large tnum" style={{ marginTop: 4 }}>{fmtAmount(0n, token.decimals)}</p>
            <p className="fine" style={{ marginTop: 6 }}>A reverted call moves no money, by construction</p>
          </div>
        </div>
        <TxRow label="The refused transaction" tx={OVERCAP_TX} />
      </section>

      <section className="card stack" aria-label="Step three, a session delegates and narrows">
        <div>
          <h2 className="text-title-card">Three. A session delegates, and each child is narrower</h2>
          <p className="card-sub" style={{ maxWidth: "68ch", marginTop: 8 }}>
            A root session key delegated a child session to a new key, and the child key delegated a grandchild.
            Delegation can only narrow. Each child may pay fewer sellers than its parent, with lower caps and an expiry
            no later, and any attempt to delegate wider reverts while the child is being created. Spending is shared,
            so what the grandchild spent also counted against the child and the root.
          </p>
        </div>
        {[root, child, grandchild].map((s, i) => {
          const sid = TREE_ONE_IDS[i];
          return (
            <div key={sid.toString()} className="row-between" style={{ gap: 16, alignItems: "flex-start" }}>
              <div style={{ maxWidth: "68ch" }}>
                <p className="text-label-strong">
                  {ROLES[sid.toString()]} · Session {sid.toString()}
                </p>
                <p className="fine" style={{ marginTop: 4 }}>
                  {s ? (
                    <>
                      Per payment cap <span className="tnum">{fmtAmount(s.perPaymentCap, token.decimals)}</span>, total
                      cap <span className="tnum">{fmtAmount(s.totalCap, token.decimals)}</span>, spent{" "}
                      <span className="tnum">{fmtAmount(s.spent, token.decimals)}</span>. Sellers:{" "}
                      {SELLER_SCOPE[sid.toString()]}.
                    </>
                  ) : (
                    "Reading this session from the contract…"
                  )}
                </p>
              </div>
            </div>
          );
        })}
        <div className="stack-sm">
          <TxRow label="The root key delegates the child" tx={CHILD_CREATE_TX} />
          <TxRow label="The child key delegates the grandchild" tx={GRANDCHILD_CREATE_TX} />
          <TxRow label="The child settles 0.02 tUSD8 under its own key" tx={CHILD_SETTLE_TX} />
          <TxRow label="The grandchild settles 0.01 tUSD8 under its own key" tx={GRANDCHILD_SETTLE_TX} />
        </div>
      </section>

      <section className="card stack" aria-label="Step four, the root is revoked and the child dies">
        <div>
          <h2 className="text-title-card">Four. The root is revoked, and the child dies</h2>
          <p className="card-sub" style={{ maxWidth: "68ch", marginTop: 8 }}>
            A second tree shows control while a session is live. Child two settled a payment of 0.015 tUSD8. The owner
            then tightened its per payment cap from 0.02 down to 0.01, in place, without revoking anything, and the
            same payment sent again was refused at the tightened cap.
          </p>
          <p className="card-sub" style={{ maxWidth: "68ch" }}>
            Then the owner revoked the root of that tree. Child two was never revoked, and its own record still reads
            not revoked, as the live figures below show. Its next payment reverted anyway, at the ancestor check,
            because every payment walks the path from the paying session up to the root. Revoking the root ended the
            whole tree at once.
          </p>
        </div>
        <div className="grid-3">
          <div>
            <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Root two, live</p>
            <p style={{ marginTop: 6 }}>
              {root2 ? (
                root2.revoked ? <Tag tone="error">Revoked</Tag> : <Tag tone="accent">Active</Tag>
              ) : (
                <Tag>Reading</Tag>
              )}
            </p>
            <p className="fine" style={{ marginTop: 6 }}>Revoked by its owner in the transaction below</p>
          </div>
          <div>
            <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Child two, live</p>
            <p style={{ marginTop: 6 }}>
              {child2 ? (
                child2.revoked ? <Tag tone="error">Revoked</Tag> : <Tag tone="accent">Not revoked</Tag>
              ) : (
                <Tag>Reading</Tag>
              )}
            </p>
            <p className="fine" style={{ marginTop: 6 }}>Its own record was never touched. It still cannot pay.</p>
          </div>
          <div>
            <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Child two per payment cap, live</p>
            <p className="text-number-large tnum" style={{ marginTop: 4 }}>
              {child2 ? fmtAmount(child2.perPaymentCap, token.decimals) : "…"}
            </p>
            <p className="fine" style={{ marginTop: 6 }}>Tightened down from 0.02 while the session was live</p>
          </div>
        </div>
        <div className="stack-sm">
          <TxRow label="Child two settles 0.015 tUSD8" tx={CHILD2_SETTLE_TX} />
          <TxRow label="The owner tightens the cap live" tx={TIGHTEN_TX} />
          <TxRow label="The same payment is refused at the tightened cap" tx={TIGHTEN_REFUSAL_TX} tag="Refused: PerPaymentCapExceeded" />
          <TxRow label="The owner revokes root two" tx={ROOT2_REVOKE_TX} />
          <TxRow label="Child two pays again, and the cascade refuses it" tx={CASCADE_REFUSAL_TX} tag="Refused: AncestorRevoked" />
        </div>
      </section>

      <section className="card stack" aria-label="Where to go next">
        <div>
          <h2 className="text-title-card">Where to go next</h2>
          <p className="card-sub">Three doors, depending on how much more of the record you want.</p>
        </div>
        <div className="stack-sm">
          <p className="row-between" style={{ gap: 8 }}>
            <span>
              <strong>The Challenge page.</strong> The open invitation, the published key, and every attempt against
              budget 16 read from the chain as it lands.
            </span>
            <Link href="/challenge" className="addr" style={{ whiteSpace: "nowrap" }}>
              Open the challenge
            </Link>
          </p>
          <p className="row-between" style={{ gap: 8 }}>
            <span>
              <strong>The Delegation page.</strong> Both proof trees read live from the contract, session by session,
              with the tightening and revocation timeline.
            </span>
            <Link href="/delegation" className="addr" style={{ whiteSpace: "nowrap" }}>
              Open delegation
            </Link>
          </p>
          <p className="row-between" style={{ gap: 8 }}>
            <span>
              <strong>The one command verifier.</strong> Run <span className="tnum">node verify-all.mjs</span> from
              the repository root, and the whole record is rebuilt from chain state and checked end to end.
            </span>
            <a href={repoUrl} target="_blank" rel="noreferrer" className="addr" style={{ whiteSpace: "nowrap" }}>
              Open the repository
            </a>
          </p>
        </div>
      </section>

      <p className="fine">
        Read only. The transactions above were checked against their receipts before this page was written, and the
        figures beside them are read live from AgentBudget, SettleCheckout and DelegatedSessionKeys on {net.label}.
      </p>
    </main>
  );
}

function TxRow({ label, tx, tag }: { label: string; tx: string; tag?: string }) {
  return (
    <p className="row-between" style={{ gap: 8 }}>
      <span>
        {label}
        {tag && (
          <>
            {" "}
            <Tag tone="error">{tag}</Tag>
          </>
        )}
      </span>
      <a href={txUrl(tx)} target="_blank" rel="noreferrer" className="addr tnum" style={{ whiteSpace: "nowrap" }}>
        {shortAddress(tx, 10, 8)}
      </a>
    </p>
  );
}
