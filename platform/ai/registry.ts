/*
 * Provider registry (`ADR-0005`): resolves the configured provider adapter.
 *
 * The registry reads the provider name and model from `platform/config/env.ts`
 * and instantiates the corresponding adapter. An unknown provider name causes
 * a startup error — no runtime fallback.
 *
 * Provider selection is configuration-only; features never name a provider.
 *
 * @see docs/02-architecture/adr/ADR-0005
 * @see docs/02-architecture/SDD.md §8.1
 */

import { Provider } from './types';
import type {
  ProviderConfig,
  ProviderMetadata,
} from './types';
import type { Env } from '@/platform/config/env';
import { createUnavailableError } from './errors';

/** Registered provider adapters. */
const providers: Record<string, ProviderMetadata> = {
  // Stub adapter for development (unblocks tests while BLK-003 is open)
  stub: {
    name: 'stub',
    Adapter: require('./adapters/stub').StubAdapter,
  },
  // Real provider adapters will be registered here when BLK-003 closes
  // openai: { name: 'openai', Adapter: require('./adapters/openai').OpenAIAdapter },
  // anthropic: { name: 'anthropic', Adapter: require('./adapters/anthropic').AnthropicAdapter },
  // ...
};

/**
 * Resolve the configured provider and model from environment configuration.
 *
 * @throws Error if the provider name is unknown (startup error, not runtime fallback).
 */
export function resolveProvider(): Provider {
  const envConfig = getEnvConfig();

  const metadata = providers[envConfig.AI_PROVIDER_ACTIVE];
  if (!metadata) {
    throw new Error(
      `Unknown AI provider: "${envConfig.AI_PROVIDER_ACTIVE}". ` +
        `Available providers: ${Object.keys(providers).join(', ')}. ` +
        `Check platform/config/env.ts.`
    );
  }

  const config: ProviderConfig = {
    name: envConfig.AI_PROVIDER_ACTIVE,
    model: envConfig.AI_MODEL,
    apiKey: envConfig.AI_API_KEY,
    baseURL: envConfig.AI_BASE_URL,
  };

  return new metadata.Adapter(config);
}

/**
 * Get the provider configuration from environment.
 *
 * This is a lightweight wrapper around the environment config to avoid
 * circular dependencies.
 */
function getEnvConfig(): Env {
  // Import here to avoid circular dependency at module load time
  const envConfig = require('@/platform/config/env');
  return envConfig.getEnv();
}

/**
 * Register a provider adapter (for testing or future runtime registration).
 *
 * This is primarily for testing; production code uses static registration.
 */
export function registerProvider(
  name: string,
  adapter: new (config: ProviderConfig) => Provider
): void {
  providers[name] = {
    name,
    Adapter: adapter,
  };
}

/**
 * Unregister a provider (for testing).
 */
export function unregisterProvider(name: string): void {
  delete providers[name];
}

/**
 * Get all registered provider names.
 */
export function getRegisteredProviders(): string[] {
  return Object.keys(providers);
}
