import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import * as schema from '../schema/index.ts';

/*
 * The seed's own database handle.
 *
 * A seed is not part of the application bundle: it runs as a plain Node process
 * (`node --conditions=react-server platform/db/seed/<tier>.ts`, `SEED-DATA-STRATEGY.md` section 7),
 * where the `@/` path alias does not resolve and `server-only` refuses to load. It therefore builds
 * its own pool from `DATABASE_URL`, exactly as `drizzle.config.ts` does for migrations, and imports
 * the schema through a relative path. The connection string is never read through
 * `platform/config/env.ts`, so a seed run cannot pick up the rest of the application's configuration
 * or cache it.
 */

/** The pooled connection string, or a refusal that names the variable. */
export function seedConnectionString(): string {
  const value = process.env.DATABASE_URL;
  if (value === undefined || value.trim() === '') {
    throw new Error('DATABASE_URL is not set. The seed writes through the same pooled string as the application.');
  }
  return value;
}

/** The host of a connection string, for the environment guards below. */
export function connectionHost(connectionString: string): string {
  return new URL(connectionString).hostname;
}

/**
 * The pool and the Drizzle handle of a seed run. Nothing here configures the driver: the pool reads
 * the same Neon defaults as `platform/db/client.ts`, and a seed sets no option of its own.
 */
export function createSeedDb(connectionString: string) {
  const pool = new Pool({ connectionString });
  return { pool, db: drizzle(pool, { schema }) };
}

export type SeedDb = ReturnType<typeof createSeedDb>['db'];

/**
 * A Neon branch does not announce whether it is a development, staging or production branch: the
 * endpoint name in the host is generated (`ep-polished-forest-bisb3qn0`), so the host can only
 * prove that it is local, or that its name carries one of the environment words. Everything else
 * needs the operator to say so, which is the `--allow-demo-host` flag of `demo.ts`.
 */
export function isDevelopmentHost(host: string): boolean {
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local')) {
    return true;
  }
  return /(^|[.-])(dev|development|staging|test|local)([.-]|$)/i.test(host);
}

/** The command-line flags of a seed run, parsed once. */
export function parseFlags(argv: readonly string[]): Set<string> {
  return new Set(argv.filter((argument) => argument.startsWith('--')));
}


/**
 * The one clock of a run (`SEED-DATA-STRATEGY.md` section 6 rule 2): every relative timestamp is
 * computed from `SEED_NOW`, which defaults to the run time and can be set so a screenshot or a
 * fixture is reproducible.
 */
export function seedNow(): Date {
  const value = process.env.SEED_NOW;
  if (value === undefined || value.trim() === '') return new Date();
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`SEED_NOW is not a date: ${value}`);
  }
  return parsed;
}