export interface Agent {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: 'security' | 'defi' | 'analytics' | 'code' | 'creative';
  avatarEmoji: string;
  priceUsd: number;
  payToAddress: string;
  totalQueries: number;
  rating: number;
  avgLatencyMs: number;
  tags: string[];
}

export interface X402PaymentChallenge {
  error: 'payment_required';
  scheme: 'exact';
  network: string; // e.g. eip155:2368
  asset: 'pieUSD';
  price: string;
  payTo: string;
  facilitatorUrl: string;
  challengeId: string;
  expiresAt: number;
}

export interface X402SettlementReceipt {
  id: string;
  challengeId: string;
  agentId: string;
  payer: string;
  amountUsd: number;
  asset: string;
  txHash: string;
  blockNumber: number;
  timestamp: number;
  status: 'confirmed' | 'simulated';
}

export interface QueryRequest {
  agentId: string;
  prompt: string;
  payerAddress?: string;
  paymentSignature?: string;
}

export interface QueryResponse {
  success: boolean;
  queryId: string;
  agentId: string;
  prompt: string;
  result: string;
  executionTimeMs: number;
  costUsd: number;
  receipt?: X402SettlementReceipt;
}

export interface MarketplaceStats {
  totalAgents: number;
  totalQueriesServed: number;
  totalVolumeUsd: number;
  network: string;
  chainId: number;
  gasPriceGwei: number;
}

/** Maximum accepted prompt length, guarding against oversized payloads. */
export const MAX_PROMPT_LENGTH = 4000;

/** Maximum accepted agent id length. */
export const MAX_AGENT_ID_LENGTH = 128;

const EVM_ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/;

/**
 * Returns true when the value is a non-empty, bounded-length string.
 */
function isNonEmptyString(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
}

/**
 * Boundary check for untrusted query payloads received over HTTP.
 * Validates shape and field constraints without mutating the input.
 */
export function isValidQueryRequest(value: unknown): value is QueryRequest {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  if (!isNonEmptyString(candidate.agentId, MAX_AGENT_ID_LENGTH)) {
    return false;
  }

  if (!isNonEmptyString(candidate.prompt, MAX_PROMPT_LENGTH)) {
    return false;
  }

  if (
    candidate.payerAddress !== undefined &&
    (typeof candidate.payerAddress !== 'string' || !EVM_ADDRESS_PATTERN.test(candidate.payerAddress))
  ) {
    return false;
  }

  if (
    candidate.paymentSignature !== undefined &&
    (typeof candidate.paymentSignature !== 'string' || candidate.paymentSignature.trim().length === 0)
  ) {
    return false;
  }

  return true;
}

/**
 * Throws a descriptive error when a query request fails validation.
 * Intended for route handlers that want a clear 400-level failure reason.
 */
export function assertValidQueryRequest(value: unknown): asserts value is QueryRequest {
  if (!isValidQueryRequest(value)) {
    throw new Error(
      `Invalid query request: expected { agentId: string, prompt: string (<= ${MAX_PROMPT_LENGTH} chars), optional payerAddress (0x-prefixed 40 hex chars) and non-empty paymentSignature }`,
    );
  }
}

/**
 * Boundary check for x402 payment challenges before they are trusted
 * or forwarded to a client.
 */
export function isValidX402Challenge(value: unknown): value is X402PaymentChallenge {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  if (candidate.error !== 'payment_required' || candidate.scheme !== 'exact' || candidate.asset !== 'pieUSD') {
    return false;
  }

  if (
    !isNonEmptyString(candidate.network, 64) ||
    !isNonEmptyString(candidate.price, 64) ||
    !isNonEmptyString(candidate.payTo, 128) ||
    !isNonEmptyString(candidate.facilitatorUrl, 512) ||
    !isNonEmptyString(candidate.challengeId, 128)
  ) {
    return false;
  }

  if (typeof candidate.expiresAt !== 'number' || !Number.isFinite(candidate.expiresAt)) {
    return false;
  }

  return true;
}

/**
 * Defensive check for settlement receipts so callers never persist
 * partially-populated or malformed receipt objects.
 */
export function isValidSettlementReceipt(value: unknown): value is X402SettlementReceipt {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  if (
    !isNonEmptyString(candidate.id, 128) ||
    !isNonEmptyString(candidate.challengeId, 128) ||
    !isNonEmptyString(candidate.agentId, MAX_AGENT_ID_LENGTH) ||
    !isNonEmptyString(candidate.payer, 128) ||
    !isNonEmptyString(candidate.asset, 64) ||
    !isNonEmptyString(candidate.txHash, 128)
  ) {
    return false;
  }

  if (typeof candidate.amountUsd !== 'number' || !Number.isFinite(candidate.amountUsd) || candidate.amountUsd < 0) {
    return false;
  }

  if (typeof candidate.blockNumber !== 'number' || !Number.isFinite(candidate.blockNumber) || candidate.blockNumber < 0) {
    return false;
  }

  if (typeof candidate.timestamp !== 'number' || !Number.isFinite(candidate.timestamp)) {
    return false;
  }

  if (candidate.status !== 'confirmed' && candidate.status !== 'simulated') {
    return false;
  }

  return true;
}
