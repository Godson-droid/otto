import { isAddress, type Address, type Chain } from "viem";
import { aevumFork, aevumTestnet, localAnvil } from "@aevum-kit/aevum";

export type NetworkKey = "aevum" | "fork" | "local";

export interface Network {
  key: NetworkKey;
  /** Short name for the network switcher. */
  label: string;
  chain: Chain;
  /** Your Checkout on this network, if you deployed one. */
  checkout?: Address;
  /** Otto's SettleCheckout (merchant signed quotes) on this network. */
  settle?: Address;
  /** Otto's AgentBudget (capped agent mandates) on this network. */
  agentBudget?: Address;
  /** Otto's AgentIdentityRegistry (ERC-8004 shaped agent identities) on this network. */
  identityRegistry?: Address;
  /** Otto's SessionKeys (scoped session keys, enforced on chain) on this network. */
  sessionKeys?: Address;
  /** Otto's DelegatedSessionKeys (delegable session keys, narrowing only) on this network. */
  delegatedSessionKeys?: Address;
  /** Otto's PayeeIdentityGate (the fail closed payee check the session seller gate consults) on this network. */
  payeeGate?: Address;
  /** Only scan events from this block onward on the Activity page. */
  deployBlock?: bigint;
  /** Explorer links only make sense on the real testnet. */
  hasExplorer: boolean;
}

const address = (v: string | undefined): Address | undefined => (v && isAddress(v.trim()) ? (v.trim() as Address) : undefined);
const block = (v: string | undefined): bigint | undefined => (v && /^\d+$/.test(v.trim()) ? BigInt(v.trim()) : undefined);

// NEXT_PUBLIC_* values must be written out in full so Next.js can inline them into the browser bundle.
const all: Record<NetworkKey, Network> = {
  aevum: {
    key: "aevum",
    label: "Aevum testnet",
    chain: aevumTestnet,
    checkout: address(process.env.NEXT_PUBLIC_CHECKOUT_AEVUM),
    settle: address(process.env.NEXT_PUBLIC_SETTLE_AEVUM),
    // Otto's own agent budget contract, deployed for this entry. Same
    // reasoning as the identity registry below: the address is public, the
    // default lives here in code, and NEXT_PUBLIC_AGENT_BUDGET_AEVUM
    // overrides it.
    agentBudget: address(process.env.NEXT_PUBLIC_AGENT_BUDGET_AEVUM) ?? "0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA",
    // Otto's own identity registry, deployed for this entry. A contract address is
    // public — it ships in the browser bundle either way — so, like the
    // WalletConnect project id below, the default lives here in code and keeps the
    // hosted build working with no dashboard env change. Set
    // NEXT_PUBLIC_IDENTITY_REGISTRY_AEVUM to override it.
    identityRegistry: address(process.env.NEXT_PUBLIC_IDENTITY_REGISTRY_AEVUM) ?? "0x2fFBC0cD1bcB74022cDc5Ee478ECf92547D2033F",
    // Otto's own session keys and payee gate, deployed for this entry. Same
    // reasoning as the identity registry above: the addresses are public, the
    // defaults live here in code, and NEXT_PUBLIC_SESSION_KEYS_AEVUM /
    // NEXT_PUBLIC_PAYEE_GATE_AEVUM override them.
    sessionKeys: address(process.env.NEXT_PUBLIC_SESSION_KEYS_AEVUM) ?? "0xf16E620D4372EFf291f179d39f47a91783FFED88",
    delegatedSessionKeys: address(process.env.NEXT_PUBLIC_DELEGATED_SESSION_KEYS_AEVUM) ?? "0x74fcfd6f91f821c51076bd8b972b2a0c35491679",
    payeeGate: address(process.env.NEXT_PUBLIC_PAYEE_GATE_AEVUM) ?? "0xB5B4726F096245aC75056E7649d72bed5587f763",
    deployBlock: block(process.env.NEXT_PUBLIC_DEPLOY_BLOCK_AEVUM),
    hasExplorer: true,
  },
  fork: {
    key: "fork",
    label: "Local fork",
    chain: aevumFork,
    checkout: address(process.env.NEXT_PUBLIC_CHECKOUT_FORK),
    settle: address(process.env.NEXT_PUBLIC_SETTLE_FORK),
    agentBudget: address(process.env.NEXT_PUBLIC_AGENT_BUDGET_FORK),
    identityRegistry: address(process.env.NEXT_PUBLIC_IDENTITY_REGISTRY_FORK),
    sessionKeys: address(process.env.NEXT_PUBLIC_SESSION_KEYS_FORK),
    delegatedSessionKeys: address(process.env.NEXT_PUBLIC_DELEGATED_SESSION_KEYS_FORK),
    payeeGate: address(process.env.NEXT_PUBLIC_PAYEE_GATE_FORK),
    deployBlock: block(process.env.NEXT_PUBLIC_DEPLOY_BLOCK_FORK),
    hasExplorer: false,
  },
  local: {
    key: "local",
    label: "Local anvil",
    chain: localAnvil,
    checkout: address(process.env.NEXT_PUBLIC_CHECKOUT_LOCAL),
    settle: address(process.env.NEXT_PUBLIC_SETTLE_LOCAL),
    agentBudget: address(process.env.NEXT_PUBLIC_AGENT_BUDGET_LOCAL),
    identityRegistry: address(process.env.NEXT_PUBLIC_IDENTITY_REGISTRY_LOCAL),
    sessionKeys: address(process.env.NEXT_PUBLIC_SESSION_KEYS_LOCAL),
    delegatedSessionKeys: address(process.env.NEXT_PUBLIC_DELEGATED_SESSION_KEYS_LOCAL),
    payeeGate: address(process.env.NEXT_PUBLIC_PAYEE_GATE_LOCAL),
    deployBlock: undefined,
    hasExplorer: false,
  },
};

const requested = (process.env.NEXT_PUBLIC_NETWORKS ?? "aevum")
  .split(",")
  .map((k) => k.trim())
  .filter((k): k is NetworkKey => k in all);

/** The networks the app offers, in the order of NEXT_PUBLIC_NETWORKS. The first one is the default. */
export const networks: [Network, ...Network[]] = (() => {
  const keys = [...new Set(requested)];
  const list = (keys.length ? keys : (["aevum"] as NetworkKey[])).map((k) => all[k]);
  return list as [Network, ...Network[]];
})();

export const defaultNetwork = networks[0];

export function networkByChainId(chainId: number | undefined): Network | undefined {
  return networks.find((n) => n.chain.id === chainId);
}

export function networkByKey(key: string | null | undefined): Network | undefined {
  return networks.find((n) => n.key === key);
}

/**
 * Otto's WalletConnect (Reown) project id. A project id is a public client
 * identifier, not a secret — it ships in the browser bundle either way — so,
 * following the Reflex precedent, the default lives here in code. That keeps
 * the hosted Vercel build working with no dashboard env change. Set
 * NEXT_PUBLIC_WC_PROJECT_ID (web/.env.local locally) to override it.
 */
export const WALLETCONNECT_PROJECT_ID = "5940522633ad9fc623dd1fb3f00b05f4";

export const walletConnectProjectId =
  process.env.NEXT_PUBLIC_WC_PROJECT_ID?.trim() || WALLETCONNECT_PROJECT_ID || undefined;

/** Where the "Source" links and the clone command on the Docs page point. Override it for a fork or a preview deploy. */
export const repoUrl = (process.env.NEXT_PUBLIC_REPO_URL?.trim() || "https://github.com/Godson-droid/otto").replace(/\.git$|\/+$/g, "");

/** The QDay testnet faucet, where an empty wallet gets its first testnet coins. Override it for a fork or a preview deploy. */
export const faucetUrl = (process.env.NEXT_PUBLIC_FAUCET_URL?.trim() || "https://faucet.qday.info/en").replace(/\/+$/g, "");
