/*
 * M01 database client (`ADR-0002`): Drizzle on the Neon serverless driver. The application
 * uses the pooled connection string from the environment; migrations run separately through
 * `drizzle.config.ts` with the direct string, so this module never sees one.
 *
 * `server-only` (`SEC-SECR-01`) keeps the pool off the client bundle.
 */

import 'server-only';
import { neonConfig, Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { getEnv } from '@/platform/config/env';
import * as schema from '@/platform/db/schema';

// Neon's WebSocket transport is required in serverless runtimes; keep it inert locally.
neonConfig.fetchConnectionCache = true;

const pool = new Pool({ connectionString: getEnv().DATABASE_URL });

export const db = drizzle(pool, { schema });

export type Db = typeof db;