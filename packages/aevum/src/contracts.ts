import { parseAbi, type Address } from "viem";

/** tUSD8 on Aevum testnet: a USDC-style token (FiatTokenV2) with 6 decimals, EIP-2612 and EIP-3009. */
export const TUSD8_ADDRESS: Address = "0x456569838f1d43009A91ebA4263147Afd7233483";
export const TUSD8_DECIMALS = 6;

/** EIP-712 domain of tUSD8. MockUSD8 (local) uses the same name and version. */
export function tusd8Domain(chainId: number, verifyingContract: Address) {
  return { name: "tUSD8", version: "2", chainId, verifyingContract } as const;
}

export const erc20Abi = parseAbi([
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
]);

export const eip3009Abi = parseAbi([
  "function authorizationState(address authorizer, bytes32 nonce) view returns (bool)",
  "function transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s)",
  "function receiveWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s)",
]);

/** ERC-8004 style identity registry found on Aevum testnet (Confirmation of Payee). */
export const IDENTITY_REGISTRY_ADDRESS: Address = "0xF45E7f39Caba1d2055f613970575a7e7069636Be";

export const identityRegistryAbi = parseAbi([
  "function balanceOf(address owner) view returns (uint256)",
  "function ownerOf(uint256 agentId) view returns (address)",
  "function tokenURI(uint256 agentId) view returns (string)",
  "event Registered(uint256 indexed agentId, string agentURI, address indexed owner)",
]);

/** ABI of contracts/src/AgentIdentityRegistry.sol (Otto: ERC-8004 shaped agent identities). */
export const ottoAgentIdentityRegistryAbi = parseAbi([
  "function nextAgentId() view returns (uint256)",
  "function register(string name, string agentURI, address agentWallet, address budgetContract) returns (uint256 agentId)",
  "function ownerOf(uint256 agentId) view returns (address)",
  "function balanceOf(address owner) view returns (uint256)",
  "function tokenURI(uint256 agentId) view returns (string)",
  "function nameOf(uint256 agentId) view returns (string)",
  "function getAgentWallet(uint256 agentId) view returns (address)",
  "function budgetContractOf(uint256 agentId) view returns (address)",
  "function identityOf(uint256 agentId) view returns (address owner, address wallet, address budgetContract, string name, string agentURI)",
  "function agentIdOfWallet(address wallet) view returns (uint256)",
  "function setAgentWallet(uint256 agentId, address newWallet)",
  "function setAgentURI(uint256 agentId, string newURI)",
  "function setBudgetContract(uint256 agentId, address budgetContract)",
  "function transferFrom(address from, address to, uint256 agentId)",
  "event Registered(uint256 indexed agentId, string agentURI, address indexed owner)",
  "event AgentWalletSet(uint256 indexed agentId, address indexed wallet)",
  "event AgentURISet(uint256 indexed agentId, string agentURI)",
  "event BudgetContractSet(uint256 indexed agentId, address indexed budgetContract)",
  "event Transfer(address indexed from, address indexed to, uint256 indexed agentId)",
  "error AgentNotFound(uint256 agentId)",
  "error NotAgentOwner(uint256 agentId, address caller)",
  "error ZeroAddress()",
  "error EmptyName()",
  "error WalletAlreadyRegistered(address wallet)",
]);

/** ABI of contracts/src/PayeeRegistry.sol (Otto: ERC-8004 shaped payee identities). */
export const payeeRegistryAbi = parseAbi([
  "function nextPayeeId() view returns (uint256)",
  "function register(string name, string payeeURI, address payeeWallet, address settleContract) returns (uint256 payeeId)",
  "function ownerOf(uint256 payeeId) view returns (address)",
  "function balanceOf(address owner) view returns (uint256)",
  "function tokenURI(uint256 payeeId) view returns (string)",
  "function nameOf(uint256 payeeId) view returns (string)",
  "function getPayeeWallet(uint256 payeeId) view returns (address)",
  "function settleContractOf(uint256 payeeId) view returns (address)",
  "function identityOf(uint256 payeeId) view returns (address owner, address wallet, address settleContract, string name, string payeeURI)",
  "function payeeIdOfWallet(address wallet) view returns (uint256)",
  "function setPayeeWallet(uint256 payeeId, address newWallet)",
  "function setPayeeURI(uint256 payeeId, string newURI)",
  "function setSettleContract(uint256 payeeId, address settleContract)",
  "function transferFrom(address from, address to, uint256 payeeId)",
  "event Registered(uint256 indexed payeeId, string payeeURI, address indexed owner)",
  "event PayeeWalletSet(uint256 indexed payeeId, address indexed wallet)",
  "event PayeeURISet(uint256 indexed payeeId, string payeeURI)",
  "event SettleContractSet(uint256 indexed payeeId, address indexed settleContract)",
  "event Transfer(address indexed from, address indexed to, uint256 indexed payeeId)",
  "error PayeeNotFound(uint256 payeeId)",
  "error NotPayeeOwner(uint256 payeeId, address caller)",
  "error ZeroAddress()",
  "error EmptyName()",
  "error WalletAlreadyRegistered(address wallet)",
]);

/** ABI of contracts/src/PayeeIdentityGate.sol (Otto: fail closed isRegistered payee gate). */
export const payeeIdentityGateAbi = parseAbi([
  "function isRegistered(address payee) view returns (bool)",
  "function registry() view returns (address)",
  "function owner() view returns (address)",
  "function setRegistry(address registry_)",
  "function transferOwnership(address to)",
  "event RegistrySet(address indexed registry)",
  "event OwnershipTransferred(address indexed from, address indexed to)",
  "error NotGateOwner(address caller)",
  "error ZeroAddress()",
]);

/** ABI of contracts/src/SettleCheckout.sol (Otto: merchant signed quotes). */
export const settleCheckoutAbi = parseAbi([
  "function token() view returns (address)",
  "function merchant() view returns (address)",
  "function DOMAIN_SEPARATOR() view returns (bytes32)",
  "function quoteHash((bytes32 invoiceId, address payer, uint256 amount, uint256 expiry) quote) view returns (bytes32)",
  "function authorizationNonce((bytes32 invoiceId, address payer, uint256 amount, uint256 expiry) quote) view returns (bytes32)",
  "function pay((bytes32 invoiceId, address payer, uint256 amount, uint256 expiry) quote, bytes signature)",
  "function payWithAuthorization((bytes32 invoiceId, address payer, uint256 amount, uint256 expiry) quote, bytes signature, uint256 validAfter, uint256 validBefore, uint8 v, bytes32 r, bytes32 s)",
  "function settlementOf(bytes32 invoiceId) view returns ((address payer, uint256 amount, uint64 paidAt, bytes32 quoteHash))",
  "function isSettled(bytes32 invoiceId, uint256 amount) view returns (bool)",
  "event InvoicePaid(bytes32 indexed invoiceId, address indexed payer, uint256 amount, bytes32 quoteHash)",
  "error AlreadySettled(bytes32 invoiceId)",
  "error QuoteExpired(bytes32 invoiceId, uint256 expiry)",
  "error InvalidQuoteSignature()",
  "error WrongPayer(address quotedPayer, address actualPayer)",
  "error ZeroAmount()",
  "error ZeroAddress()",
]);

/** ABI of contracts/src/AgentBudget.sol (Otto: capped agent payment mandates). */
export const agentBudgetAbi = parseAbi([
  "function token() view returns (address)",
  "function nextBudgetId() view returns (uint256)",
  "function createBudget(address agent, uint256 totalCap, uint256 perPaymentCap, uint256 expiry, address[] payees) returns (uint256 budgetId)",
  "function addPayee(uint256 budgetId, address payee)",
  "function removePayee(uint256 budgetId, address payee)",
  "function revokeBudget(uint256 budgetId)",
  "function executePayment(uint256 budgetId, address settle, (bytes32 invoiceId, address payer, uint256 amount, uint256 expiry) quote, bytes signature, uint256 validAfter, uint256 validBefore, uint8 v, bytes32 r, bytes32 s)",
  "function budgetOf(uint256 budgetId) view returns ((address owner, address agent, uint256 totalCap, uint256 perPaymentCap, uint256 spent, uint256 expiry, bool revoked))",
  "function isPayeeAllowed(uint256 budgetId, address payee) view returns (bool)",
  "function remaining(uint256 budgetId) view returns (uint256)",
  "event BudgetCreated(uint256 indexed budgetId, address indexed owner, address indexed agent, uint256 totalCap, uint256 perPaymentCap, uint256 expiry)",
  "event PayeeAdded(uint256 indexed budgetId, address indexed payee)",
  "event PayeeRemoved(uint256 indexed budgetId, address indexed payee)",
  "event BudgetRevoked(uint256 indexed budgetId)",
  "event AgentPayment(uint256 indexed budgetId, address indexed agent, address indexed payee, uint256 amount, bytes32 invoiceId, bytes32 quoteHash)",
  "error BudgetNotFound(uint256 budgetId)",
  "error NotBudgetOwner(uint256 budgetId, address caller)",
  "error BudgetRevokedError(uint256 budgetId)",
  "error BudgetExpired(uint256 budgetId, uint256 expiry)",
  "error PayerNotAgent(address quotedPayer, address agent)",
  "error PayeeNotAllowed(address payee)",
  "error PerPaymentCapExceeded(uint256 amount, uint256 perPaymentCap)",
  "error TotalBudgetExceeded(uint256 amount, uint256 remaining)",
  "error WrongToken(address settleToken)",
  "error ZeroAddress()",
  "error InvalidCaps()",
  "error InvalidExpiry()",
]);

/** ABI of contracts/src/SessionKeys.sol (Otto: scoped session keys, enforced on chain). */
export const sessionKeysAbi = parseAbi([
  "function token() view returns (address)",
  "function payeeGate() view returns (address)",
  "function nextSessionId() view returns (uint256)",
  "function createSession(address sessionKey, address funder, uint256 perPaymentCap, uint256 totalCap, uint256 expiry, address[] sellers) returns (uint256 sessionId)",
  "function addSeller(uint256 sessionId, address seller)",
  "function removeSeller(uint256 sessionId, address seller)",
  "function revokeSession(uint256 sessionId)",
  "function sessionOf(uint256 sessionId) view returns ((address owner, address sessionKey, address funder, uint256 perPaymentCap, uint256 totalCap, uint256 spent, uint256 expiry, uint256 nonce, bool revoked))",
  "function isSellerApproved(uint256 sessionId, address seller) view returns (bool)",
  "function remaining(uint256 sessionId) view returns (uint256)",
  "event SessionCreated(uint256 indexed sessionId, address indexed owner, address indexed sessionKey, address funder, uint256 perPaymentCap, uint256 totalCap, uint256 expiry)",
  "event SellerAdded(uint256 indexed sessionId, address indexed seller)",
  "event SellerRemoved(uint256 indexed sessionId, address indexed seller)",
  "event SessionRevoked(uint256 indexed sessionId)",
  "event SessionPayment(uint256 indexed sessionId, address indexed sessionKey, address indexed seller, address funder, uint256 amount, bytes32 invoiceId, bytes32 quoteHash)",
  "error SessionNotFound(uint256 sessionId)",
  "error NotSessionOwner(uint256 sessionId, address caller)",
  "error SessionRevokedError(uint256 sessionId)",
  "error SessionExpired(uint256 sessionId, uint256 expiry)",
  "error SellerNotApproved(address seller)",
  "error SellerNotRegistered(address seller)",
  "error PerPaymentCapExceeded(uint256 amount, uint256 perPaymentCap)",
  "error TotalCapExceeded(uint256 amount, uint256 remaining)",
  "error IntentMismatch()",
  "error IntentStale(uint256 deadline)",
  "error BadNonce(uint256 expected, uint256 given)",
  "error InvalidSessionSignature()",
  "error QuotePayerNotSession(address quotedPayer)",
  "error WrongToken(address settleToken)",
  "error ZeroAddress()",
  "error InvalidCaps()",
  "error InvalidExpiry()",
]);

/** ABI of contracts/src/DelegatedSessionKeys.sol (Otto: delegable session keys, narrowing only). */
export const delegatedSessionKeysAbi = parseAbi([
  "function token() view returns (address)",
  "function payeeGate() view returns (address)",
  "function nextSessionId() view returns (uint256)",
  "function createSession(address sessionKey, address funder, uint256 perPaymentCap, uint256 totalCap, uint256 expiry, address[] sellers) returns (uint256 sessionId)",
  "function delegateSession(uint256 parentId, address childKey, uint256 perPaymentCap, uint256 totalCap, uint256 expiry, address[] sellers) returns (uint256 sessionId)",
  "function addSeller(uint256 sessionId, address seller)",
  "function removeSeller(uint256 sessionId, address seller)",
  "function tightenPerPaymentCap(uint256 sessionId, uint256 newCap)",
  "function tightenTotalCap(uint256 sessionId, uint256 newCap)",
  "function tightenExpiry(uint256 sessionId, uint256 newExpiry)",
  "function revokeSession(uint256 sessionId)",
  "function sessionOf(uint256 sessionId) view returns ((address owner, address sessionKey, address funder, uint256 parentId, uint256 perPaymentCap, uint256 totalCap, uint256 spent, uint256 expiry, uint256 nonce, bool revoked))",
  "function isSellerApproved(uint256 sessionId, address seller) view returns (bool)",
  "function remaining(uint256 sessionId) view returns (uint256)",
  "event SessionCreated(uint256 indexed sessionId, uint256 indexed parentId, address indexed owner, address sessionKey, address funder, uint256 perPaymentCap, uint256 totalCap, uint256 expiry)",
  "event SellerAdded(uint256 indexed sessionId, address indexed seller)",
  "event SellerRemoved(uint256 indexed sessionId, address indexed seller)",
  "event SessionRevoked(uint256 indexed sessionId)",
  "event PerPaymentCapTightened(uint256 indexed sessionId, uint256 perPaymentCap)",
  "event TotalCapTightened(uint256 indexed sessionId, uint256 totalCap)",
  "event ExpiryTightened(uint256 indexed sessionId, uint256 expiry)",
  "event SessionPayment(uint256 indexed sessionId, address indexed sessionKey, address indexed seller, address funder, uint256 amount, bytes32 invoiceId, bytes32 quoteHash)",
  "error SessionNotFound(uint256 sessionId)",
  "error NotSessionOwner(uint256 sessionId, address caller)",
  "error NotDelegator(uint256 sessionId, address caller)",
  "error NotSessionManager(uint256 sessionId, address caller)",
  "error SessionRevokedError(uint256 sessionId)",
  "error SessionExpired(uint256 sessionId, uint256 expiry)",
  "error AncestorRevoked(uint256 sessionId, uint256 ancestorId)",
  "error AncestorExpired(uint256 sessionId, uint256 ancestorId, uint256 expiry)",
  "error SellerNotApproved(address seller)",
  "error SellerNotRegistered(address seller)",
  "error SellerNotInParent(uint256 parentId, address seller)",
  "error PerPaymentCapExceeded(uint256 amount, uint256 perPaymentCap)",
  "error TotalCapExceeded(uint256 amount, uint256 remaining)",
  "error PerPaymentCapTooWide(uint256 given, uint256 parentCap)",
  "error TotalCapTooWide(uint256 given, uint256 parentRemaining)",
  "error ExpiryTooLate(uint256 given, uint256 parentExpiry)",
  "error CapBelowSpent(uint256 given, uint256 spent)",
  "error WideningAttempt(uint256 sessionId)",
  "error IntentMismatch()",
  "error IntentStale(uint256 deadline)",
  "error BadNonce(uint256 expected, uint256 given)",
  "error InvalidSessionSignature()",
  "error QuotePayerNotSession(address quotedPayer)",
  "error WrongToken(address settleToken)",
  "error ZeroAddress()",
  "error InvalidCaps()",
  "error InvalidExpiry()",
]);

/** ABI of contracts/src/Checkout.sol. */
export const checkoutAbi = parseAbi([
  "function token() view returns (address)",
  "function merchant() view returns (address)",
  "function pay(bytes32 orderId, uint256 amount)",
  "function payWithAuthorization(bytes32 orderId, address from, uint256 amount, uint256 validAfter, uint256 validBefore, uint8 v, bytes32 r, bytes32 s)",
  "function authorizationNonce(bytes32 orderId) view returns (bytes32)",
  "function isPaid(bytes32 orderId) view returns (bool)",
  "function paymentOf(bytes32 orderId) view returns ((address payer, uint64 paidAt, uint256 amount))",
  "event Paid(bytes32 indexed orderId, address indexed payer, uint256 amount)",
  "error AlreadyPaid(bytes32 orderId)",
  "error ZeroAmount()",
  "error ZeroAddress()",
]);
