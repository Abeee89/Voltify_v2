import { defineConfig } from 'drizzle-kit';

/*
 * Drizzle CLI configuration (`PROJECT-STRUCTURE.md` section 6: migrations in
 * `platform/db/migrations/`).
 *
 * The CLI runs outside the application runtime, so it reads the variable directly instead of
 * importing `platform/config/env.ts`, whose `server-only` marker throws in a plain Node process.
 * `ENVIRONMENT-VARIABLES.md` section 1 assigns `DATABASE_URL` to `platform/db`.
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: './platform/db/schema/*.ts',
  out: './platform/db/migrations',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
  strict: true,
  verbose: true,
});
