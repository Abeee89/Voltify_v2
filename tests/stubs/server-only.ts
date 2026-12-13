/*
 * Test-time stand-in for the `server-only` marker package.
 *
 * The real package throws outside a React Server Component graph; Vitest runs in plain Node, so
 * `vitest.config.ts` resolves the marker to this module. Production behaviour is unchanged: a
 * client component that imports `platform/config/env.ts` still fails the Next.js build
 * (`SEC-SECR-01`).
 */
export {};
