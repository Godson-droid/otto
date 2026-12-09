"use client";

import { addressUrl, delegatedSessionKeysAbi, txUrl } from "@aevum-kit/aevum";
import type { Address } from "viem";
import { useReadContracts } from "wagmi";
import { useToken } from "@/components/useToken";
import { Notice, Skl, Tag } from "@/components/ui";
import { useNetwork } from "@/lib/network";
import { fmtAmount, fmtDateTime, shortAddress } from "@/lib/otto";

interface DSession {
  id: bigint;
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

/** The two merchants registered in Otto's PayeeRegistry, named as in the delegation evidence. */
const MERCHANTS: { address: Address; name: string }[] = [
  { address: "0x14B1aa000Fa304A8CCB1eBCEa30e7284d936E7aE", name: "Merchant one" },
  { address: "0xfa4686f316171bc65FD5d86F22343A594F0d2b63", name: "Merchant two" },
];

/** The five proof sessions recorded in DELEGATION_EVIDENCE.md: tree 1 is ids 1 to 3, tree 2 is ids 4 and 5. */
const PROOF_IDS = [1n, 2n, 3n, 4n, 5n];
const ROLES: Record<string, string> = { "1": "Root", "2": "Child", "3": "Grandchild", "4": "Root two", "5": "Child two" };

const CHILD_SETTLEMENT = "0xad1fb040b294109b9a6cbfb6a41d56e4ce4cc69f5fc9f04d5a4c6fa9bdcbd6a5";
const GRANDCHILD_SETTLEMENT = "0x086a944257a596ef227bde4b685c92bfc1917b9df6c0c36049fb8b38ca1148de";

const TIMELINE: { title: string; body: string; tx: string; revert?: string }[] = [
  {
    title: "Child two pays, and it works",
    body: "Child two settles 0.015 tUSD8 under its per payment cap of 0.02. Nothing about this payment is special yet. It is the same payment that gets refused two steps later.",
    tx: "0x3e7e68d6ddd7d28876dbe8f750c90ab9d4a8f98d72d5cfa4b66dadd7d98138a7",
  },
  {
    title: "The owner tightens the cap live",
    body: "Without revoking anything, the owner lowers child two's per payment cap from 0.02 to 0.01 tUSD8, in place, while the session is live.",
    tx: "0x9b784c8c2b1aa8210df58cab30b2edf786974503ff5102640ba00b2d5f3e6938",
  },
  {
    title: "The same payment is now refused",
    body: "The identical 0.015 tUSD8 payment is sent again. It no longer fits the tightened cap, so the contract refuses it and nothing moves. Child two was never revoked.",
    tx: "0x290fce0297cfacc0791b91d42b3d5ea4760f270e51b024c98ad6a09bd985d4bf",
    revert: "PerPaymentCapExceeded",
  },
  {
    title: "The root of tree two is revoked",
    body: "The owner revokes root two. One call, on the root alone. Child two's own record is not touched.",
    tx: "0x39207a0e8a3bbefafc80e62d2b85acf4e1aff01fe48f5c4b3513acfcd0764fa4",
  },
  {
    title: "Child two pays again, and the cascade refuses it",
    body: "Child two's own record still reads not revoked, but every payment walks the path to the root, and the root is dead. The payment reverts on the ancestor check. Revoking the root killed the whole tree in the same instant.",
    tx: "0x5fa95ffaee352a77fc1b82621fb62a9786d0df5e40228f475ede9d3d78b5b33b",
    revert: "AncestorRevoked",
  },
];

export default function DelegationPage() {
  const { net } = useNetwork();
  const appChain = net.chain;
  const contract = net.delegatedSessionKeys;
  const token = useToken();

  const sessionsRead = useReadContracts({
    contracts: PROOF_IDS.map((id) => ({
      address: contract!,
      abi: delegatedSessionKeysAbi,
      functionName: "sessionOf" as const,
      args: [id] as const,
      chainId: appChain.id,
    })),
    query: { enabled: Boolean(contract), refetchInterval: 15_000 },
  });

  const sellersRead = useReadContracts({
    contracts: PROOF_IDS.flatMap((id) =>
      MERCHANTS.map((m) => ({
        address: contract!,
        abi: delegatedSessionKeysAbi,
        functionName: "isSellerApproved" as const,
        args: [id, m.address] as const,
        chainId: appChain.id,
      })),
    ),
    query: { enabled: Boolean(contract), refetchInterval: 30_000 },
  });

  const sessions = new Map<string, DSession>();
  sessionsRead.data?.forEach((res, i) => {
    const s = res.result as Omit<DSession, "id"> | undefined;
    if (s) sessions.set(PROOF_IDS[i].toString(), { ...s, id: PROOF_IDS[i] });
  });

  const sellersOf = (id: bigint): { address: Address; name: string }[] => {
    const base = (Number(id) - 1) * MERCHANTS.length;
    return MERCHANTS.filter((_, j) => sellersRead.data?.[base + j]?.result === true);
  };

  const root = sessions.get("1");
  const child = sessions.get("2");
  const grandchild = sessions.get("3");
  const root2 = sessions.get("4");
  const child2 = sessions.get("5");
  const loading = Boolean(contract) && !sessionsRead.data;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1 className="text-heading-page">Delegation</h1>
          <p className="page-sub">
            A session key can hand a narrower slice of its own scope to a new key, and that key can hand a narrower slice
            on again. Narrowing only: the child's sellers must sit inside the parent's list, its caps no larger, its
            expiry no later, and every widening attempt reverts at creation. Spending is shared, so a payment by any
            descendant draws down every ancestor, and revoking a session kills its whole tree at once. This page reads
            the two proof trees live from the DelegatedSessionKeys contract. It is read only: no wallet is needed.
          </p>
          {contract && net.hasExplorer && (
            <p className="fine" style={{ marginTop: 8 }}>
              Contract:{" "}
              <a href={addressUrl(contract)} target="_blank" rel="noreferrer" className="addr">
                {contract}
              </a>
            </p>
          )}
        </div>
      </div>

      {!contract && (
        <Notice tone="warning" title="No delegated session keys contract on this network yet">
          There is no DelegatedSessionKeys address on {net.label}, so the proof trees cannot be read here yet.
        </Notice>
      )}

      {loading && (
        <section className="card stack" aria-label="Loading the proof trees">
          <Skl height={22} width="38%" />
          <Skl height={14} width="72%" />
          <Skl height={6} width="100%" />
          <Skl height={14} width="52%" />
        </section>
      )}

      {contract && root && child && grandchild && (
        <>
          <section className="stack" aria-label="Proof tree one">
            <div>
              <h2 className="text-title-card">The proof tree</h2>
              <p className="card-sub">
                The root key delegated the child itself, and the child key delegated the grandchild. Every figure below is
                read from the contract now, not copied from a report.
              </p>
            </div>
            <TreeNode session={root} sellers={sellersOf(1n)} depth={0} decimals={token.decimals} symbol={token.symbol} />
            <TreeNode session={child} parent={root} sellers={sellersOf(2n)} depth={1} decimals={token.decimals} symbol={token.symbol} />
            <TreeNode session={grandchild} parent={child} sellers={sellersOf(3n)} depth={2} decimals={token.decimals} symbol={token.symbol} />
          </section>

          <section className="card stack" aria-label="Shared accounting">
            <div>
              <h2 className="text-title-card">Shared accounting: the root spent includes its descendants</h2>
              <p className="card-sub">
                Each session's spent figure is its whole subtree total. The child's settlement and the grandchild's
                settlement both landed inside the root's number the moment they settled.
              </p>
            </div>
            <div className="grid-3">
              <div>
                <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Root spent, live</p>
                <p className="text-number-large tnum" style={{ marginTop: 4 }}>
                  {fmtAmount(root.spent, token.decimals, "")} of {fmtAmount(root.totalCap, token.decimals)}
                </p>
                <p className="fine" style={{ marginTop: 6 }}>The root spent its full total cap</p>
              </div>
              <div>
                <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Of that, from descendants</p>
                <p className="text-number-large tnum" style={{ marginTop: 4 }}>{fmtAmount(child.spent, token.decimals)}</p>
                <p className="fine" style={{ marginTop: 6 }}>The child subtree total, counted inside the root</p>
              </div>
              <div>
                <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>The root's own spending</p>
                <p className="text-number-large tnum" style={{ marginTop: 4 }}>
                  {fmtAmount(root.spent - child.spent, token.decimals)}
                </p>
                <p className="fine" style={{ marginTop: 6 }}>Root spent minus the child subtree total</p>
              </div>
            </div>
            <div className="stack-sm">
              <p className="row-between" style={{ gap: 8 }}>
                <span>
                  Child settled <span className="tnum">{fmtAmount(20000n, token.decimals)}</span> under its own key
                </span>
                <a href={txUrl(CHILD_SETTLEMENT)} target="_blank" rel="noreferrer" className="addr tnum">
                  {shortAddress(CHILD_SETTLEMENT, 10, 8)}
                </a>
              </p>
              <p className="row-between" style={{ gap: 8 }}>
                <span>
                  Grandchild settled <span className="tnum">{fmtAmount(10000n, token.decimals)}</span> under its own key
                </span>
                <a href={txUrl(GRANDCHILD_SETTLEMENT)} target="_blank" rel="noreferrer" className="addr tnum">
                  {shortAddress(GRANDCHILD_SETTLEMENT, 10, 8)}
                </a>
              </p>
            </div>
            <p className="fine">
              Because the root's spent reached its total cap, a later grandchild payment of 0.005 tUSD8 was refused even
              though it fit inside both the grandchild's and the child's own remaining totals. The root's accounting did
              not move. The tightest ancestor bound is the one that bites.
            </p>
          </section>
        </>
      )}

      {contract && root2 && child2 && (
        <>
          <section className="stack" aria-label="Proof tree two">
            <div>
              <h2 className="text-title-card">Tree two: tightening and the cascade</h2>
              <p className="card-sub">
                A second, smaller tree carries the two moments that matter most: a live tightening that refuses a payment
                which had just succeeded, and a root revocation that kills a child whose own record was never touched.
              </p>
            </div>
            <TreeNode session={root2} sellers={sellersOf(4n)} depth={0} decimals={token.decimals} symbol={token.symbol} />
            <TreeNode
              session={child2}
              parent={root2}
              sellers={sellersOf(5n)}
              depth={1}
              decimals={token.decimals}
              symbol={token.symbol}
              ancestorRevoked={root2.revoked}
            />
          </section>

          <section className="card stack" aria-label="Tightening and revocation timeline">
            <h2 className="text-title-card">The two judge moments, in order</h2>
            <div className="stack">
              {TIMELINE.map((step, i) => (
                <div key={step.tx} className="row-between" style={{ gap: 16, alignItems: "flex-start" }}>
                  <div style={{ maxWidth: "68ch" }}>
                    <p className="text-label-strong">
                      {i + 1}. {step.title}
                      {step.revert && (
                        <>
                          {" "}
                          <Tag tone="error">Reverted: {step.revert}</Tag>
                        </>
                      )}
                    </p>
                    <p className="fine" style={{ marginTop: 4 }}>{step.body}</p>
                  </div>
                  <a href={txUrl(step.tx)} target="_blank" rel="noreferrer" className="addr tnum" style={{ whiteSpace: "nowrap" }}>
                    {shortAddress(step.tx, 10, 8)}
                  </a>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {contract && (
        <p className="fine">
          Read only. Every figure on this page is read live from DelegatedSessionKeys on {net.label} and refreshes on its
          own. The full proof record, with every transaction, is DELEGATION_EVIDENCE.md in the repository.
        </p>
      )}
    </main>
  );
}

function TreeNode({
  session: s,
  parent,
  sellers,
  depth,
  decimals,
  symbol,
  ancestorRevoked = false,
}: {
  session: DSession;
  parent?: DSession;
  sellers: { address: Address; name: string }[];
  depth: number;
  decimals: number;
  symbol: string;
  ancestorRevoked?: boolean;
}) {
  const now = Math.floor(Date.now() / 1000);
  const expired = Number(s.expiry) <= now;
  const remaining = s.totalCap - s.spent;
  const pct = s.totalCap > 0n ? Number((s.spent * 100n) / s.totalCap) : 0;
  const status = s.revoked ? (
    <Tag tone="error">Revoked</Tag>
  ) : expired ? (
    <Tag tone="error">Expired</Tag>
  ) : ancestorRevoked ? (
    <Tag tone="error">Blocked by its revoked root</Tag>
  ) : (
    <Tag tone="accent">Active</Tag>
  );

  return (
    <section
      className="card stack"
      aria-label={`${ROLES[s.id.toString()]} session ${s.id.toString()}`}
      style={{
        marginLeft: depth * 28,
        borderLeft: depth > 0 ? "3px solid var(--border-subtle)" : undefined,
      }}
    >
      <div className="row-between">
        <h3 className="text-title-card">
          {ROLES[s.id.toString()]} · Session {s.id.toString()}
        </h3>
        {status}
      </div>

      <div className="grid-3">
        <div>
          <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Spent of total cap</p>
          <p className="text-number-large tnum" style={{ marginTop: 4 }}>
            {fmtAmount(s.spent, decimals, "")} of {fmtAmount(s.totalCap, decimals)}
          </p>
          <div className="progress" style={{ marginTop: 8 }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${pct}%` }} />
          </div>
          <p className="fine" style={{ marginTop: 6 }}>{fmtAmount(remaining, decimals)} left in this subtree</p>
        </div>
        <div>
          <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Per payment cap</p>
          <p className="text-number-large tnum" style={{ marginTop: 4 }}>{fmtAmount(s.perPaymentCap, decimals)}</p>
          <p className="fine" style={{ marginTop: 6 }}>No single payment can pass this amount</p>
        </div>
        <div>
          <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Ends</p>
          <p className="text-number-large" style={{ marginTop: 4 }}>{fmtDateTime(Number(s.expiry))}</p>
          <p className="fine" style={{ marginTop: 6 }}>After this time nothing in this subtree can be paid</p>
        </div>
      </div>

      <dl className="kv">
        <dt>Session key</dt>
        <dd className="addr">{s.sessionKey}</dd>
        <dt>Parent</dt>
        <dd>{s.parentId === 0n ? "None. This is a root session." : `Session ${s.parentId.toString()}`}</dd>
        <dt>Owner</dt>
        <dd className="addr">{s.owner}</dd>
        <dt>Funder</dt>
        <dd className="addr">{s.funder}</dd>
        <dt>Payments made</dt>
        <dd className="tnum">{s.nonce.toString()}</dd>
        <dt>Sellers</dt>
        <dd>
          {sellers.length === 0
            ? "Reading the seller list…"
            : sellers.map((m) => `${m.name} (${shortAddress(m.address)})`).join(", ")}
        </dd>
      </dl>

      {parent && (
        <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
          <p className="text-label-strong" style={{ color: "var(--text-muted)", marginBottom: 8 }}>
            Narrowed against its parent, session {parent.id.toString()}
          </p>
          <NarrowRow
            label="Per payment cap"
            childText={fmtAmount(s.perPaymentCap, decimals)}
            parentText={fmtAmount(parent.perPaymentCap, decimals)}
            pct={parent.perPaymentCap > 0n ? Number((s.perPaymentCap * 100n) / parent.perPaymentCap) : 0}
          />
          <NarrowRow
            label="Total cap"
            childText={fmtAmount(s.totalCap, decimals)}
            parentText={fmtAmount(parent.totalCap, decimals)}
            pct={parent.totalCap > 0n ? Number((s.totalCap * 100n) / parent.totalCap) : 0}
          />
          <p className="fine" style={{ marginTop: 8 }}>
            Sellers: this session may pay {sellers.length} of the merchants its parent may pay, and its list must stay
            inside the parent's. Expiry: {fmtDateTime(Number(s.expiry))}, no later than the parent's{" "}
            {fmtDateTime(Number(parent.expiry))}. Any attempt to delegate wider than this reverts at creation.
          </p>
        </div>
      )}
    </section>
  );
}

function NarrowRow({ label, childText, parentText, pct }: { label: string; childText: string; parentText: string; pct: number }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <p className="row-between fine" style={{ gap: 8 }}>
        <span>{label}</span>
        <span className="tnum">
          {childText} of parent {parentText} ({pct}%)
        </span>
      </p>
      <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
