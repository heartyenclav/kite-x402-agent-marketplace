import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

/**
 * Zod schema describing the backend runtime configuration.
 *
 * All fields are optional when parsing raw input: missing values fall back to
 * the defaults declared here, and string inputs are coerced to numbers where
 * applicable (useful for environment variables, which are always strings).
 *
 * - `port`: HTTP port the API server listens on (default `4001`).
 * - `kiteNetwork`: Kite Chain target network, `mainnet` or `testnet` (default `testnet`).
 * - `kiteRpcUrl`: JSON-RPC endpoint for the selected network.
 * - `kiteChainId`: Chain ID matching `kiteNetwork` (default `2368`, the testnet ID).
 * - `facilitatorUrl`: x402 facilitator base URL used to settle payments.
 * - `payToAddress`: 20-byte hex address (`0x` + 40 hex chars) that receives payments.
 * - `simulationMode`: when unset or `"true"` (case-insensitive) payments are simulated;
 *   any other value disables simulation.
 * - `defaultPriceUsd`: fallback per-query price in USD, must be at least `0.0001`.
 */
export const configSchema = z.object({
  port: z.coerce.number().default(4001),
  kiteNetwork: z.enum(['mainnet', 'testnet']).default('testnet'),
  kiteRpcUrl: z.string().url().default('https://rpc-testnet.gokite.ai'),
  kiteChainId: z.coerce.number().default(2368),
  facilitatorUrl: z.string().url().default('https://facilitator.pieverse.io/v2'),
  payToAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/).default('0x71C8343e393746677722F7885C6894b34F080094'),
  simulationMode: z
    .string()
    .optional()
    .transform((val) => val === undefined || val.toLowerCase() === 'true'),
  defaultPriceUsd: z.coerce.number().min(0.0001).default(0.002),
});

/** Fully validated, defaulted configuration object produced by {@link configSchema}. */
export type Config = z.infer<typeof configSchema>;

/**
 * Parse and validate a raw configuration object against {@link configSchema}.
 *
 * @param raw - Raw key/value pairs, typically sourced from `process.env`.
 * @returns The validated configuration with all defaults applied.
 * @throws {z.ZodError} If any provided value fails validation (e.g. malformed URL
 *   or `payToAddress`, or a price below `0.0001`).
 */
export function validateConfig(raw: Record<string, unknown>): Config {
  return configSchema.parse(raw);
}

/**
 * Process-wide configuration loaded from environment variables at module import.
 *
 * Fails fast on startup if any supplied env var is invalid.
 */
export const config = validateConfig({
  port: process.env.PORT,
  kiteNetwork: process.env.KITE_NETWORK,
  kiteRpcUrl: process.env.KITE_RPC_URL,
  kiteChainId: process.env.KITE_CHAIN_ID,
  facilitatorUrl: process.env.FACILITATOR_URL,
  payToAddress: process.env.PAY_TO_ADDRESS,
  simulationMode: process.env.SIMULATION_MODE,
  defaultPriceUsd: process.env.DEFAULT_PRICE_USD,
});
