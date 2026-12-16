import { and, eq, ne } from 'drizzle-orm';
import { pathToFileURL } from 'node:url';
import { hashCredential } from '../../auth/credential-hash.ts';
import { academicYears, accounts, subjects, users } from '../schema/index.ts';
import {
  createSeedDb,
  parseFlags,
  seedConnectionString,
  seedNow,
  type SeedDb,
} from './connection.ts';
import { seededUuid } from './namespace.ts';

/*
 * The reference tier (`SEED-DATA-STRATEGY.md` sections 3, 5 and 7): the rows every environment needs
 * before anyone signs in, and the only tier that may run against production.
 *
 * M01 covers the part of the catalog whose tables exist: the active academic year, the subject, and
 * the administrator from the environment. The eight simulations, five badges, three prompt versions
 * and the CP rows of section 3 belong to tables that arrive with their own milestones (F-135), so
 * this file grows by adding a step, not by changing how a run works.
 *
 * Each step reads its natural key first (section 5), then writes only what is absent or changed: the
 * report says which of the two happened, a second run writes nothing, and `--dry-run` performs the
 * same reads and prints the same plan without a single write.
 */

export const REFERENCE_YEAR = {
  name: '2025/2026',
  starts_on: new Date('2025-07-14T00:00:00.000Z'),
  ends_on: new Date('2026-06-30T00:00:00.000Z'),
} as const;

export const REFERENCE_SUBJECT = {
  code: 'DDTK',
  name: 'Dasar-Dasar Teknik Ketenagalistrikan',
  phase: 'E',
} as const;

/** One line of the run report, in the order the steps ran. */
export type SeedStep = string;

export interface ReferenceOutcome {
  readonly steps: readonly SeedStep[];
  readonly academicYearId: string;
  readonly subjectId: string;
}

export interface ReferenceOptions {
  readonly dryRun: boolean;
  readonly now: Date;
  /** Section 3: in production the script refuses to touch an administrator that already exists. */
  readonly production: boolean;
}

/** The administrator of section 3, read from the environment and never from a literal. */
export function readAdminEnvironment(): { name: string; email: string; secret: string } {
  const name = process.env.SEED_ADMIN_NAME;
  const email = process.env.SEED_ADMIN_EMAIL;
  const secret = process.env.SEED_ADMIN_SECRET;
  const missing = [
    name === undefined || name.trim() === '' ? 'SEED_ADMIN_NAME' : undefined,
    email === undefined || email.trim() === '' ? 'SEED_ADMIN_EMAIL' : undefined,
    secret === undefined || secret === '' ? 'SEED_ADMIN_SECRET' : undefined,
  ].filter((key): key is string => key !== undefined);
  if (missing.length > 0) {
    throw new Error(
      `The reference tier creates one administrator from the environment (SEED-DATA-STRATEGY.md section 3); set ${missing.join(', ')}.`,
    );
  }
  return { name: name as string, email: email as string, secret: secret as string };
}

/** The active academic year, upserted on `name` with the dates of section 3. */
async function upsertAcademicYear(
  db: SeedDb,
  options: ReferenceOptions,
  steps: SeedStep[],
): Promise<string> {
  const { dryRun, now } = options;
  const [existing] = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(eq(academicYears.name, REFERENCE_YEAR.name));

  if (dryRun) {
    steps.push(
      existing === undefined
        ? `would insert academic_years ${REFERENCE_YEAR.name} (active)`
        : `would update academic_years ${REFERENCE_YEAR.name} (active)`,
    );
    return existing?.id ?? seededUuid(REFERENCE_YEAR.name);
  }

  // The partial unique index `academic_years_one_active` allows one active row, so any other active
  // year is retired first: the two statements can then not fight over that index.
  await db
    .update(academicYears)
    .set({ is_active: false, updated_at: now })
    .where(and(eq(academicYears.is_active, true), ne(academicYears.name, REFERENCE_YEAR.name)));

  const [row] = await db
    .insert(academicYears)
    .values({ id: existing?.id ?? seededUuid(REFERENCE_YEAR.name), ...REFERENCE_YEAR, is_active: true })
    .onConflictDoUpdate({
      target: academicYears.name,
      set: {
        starts_on: REFERENCE_YEAR.starts_on,
        ends_on: REFERENCE_YEAR.ends_on,
        is_active: true,
        updated_at: now,
      },
    })
    .returning({ id: academicYears.id });
  if (row === undefined) throw new Error('academic_years row is missing after its own upsert');
  steps.push(
    `academic_years ${REFERENCE_YEAR.name} ${existing === undefined ? 'inserted' : 'updated'} (active)`,
  );
  return row.id;
}

/** The subject of section 3, upserted on `code`. */
async function upsertSubject(
  db: SeedDb,
  options: ReferenceOptions,
  steps: SeedStep[],
): Promise<string> {
  const { dryRun, now } = options;
  const [existing] = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(eq(subjects.code, REFERENCE_SUBJECT.code));

  if (dryRun) {
    steps.push(
      existing === undefined
        ? `would insert subjects ${REFERENCE_SUBJECT.code}`
        : `would update subjects ${REFERENCE_SUBJECT.code}`,
    );
    return existing?.id ?? seededUuid(REFERENCE_SUBJECT.code);
  }

  const [row] = await db
    .insert(subjects)
    .values({ id: existing?.id ?? seededUuid(REFERENCE_SUBJECT.code), ...REFERENCE_SUBJECT, is_active: true })
    .onConflictDoUpdate({
      target: subjects.code,
      set: {
        name: REFERENCE_SUBJECT.name,
        phase: REFERENCE_SUBJECT.phase,
        is_active: true,
        updated_at: now,
      },
    })
    .returning({ id: subjects.id });
  if (row === undefined) throw new Error('subjects row is missing after its own upsert');
  steps.push(`subjects ${REFERENCE_SUBJECT.code} ${existing === undefined ? 'inserted' : 'updated'}`);
  return row.id;
}

/**
 * The administrator of section 3, skipped when the account already exists (section 5: "skip if
 * present, unless `--reset-demo`") - except in production, where an existing administrator is a
 * refusal rather than a skip: changing an administrator's credential is an administrative action
 * rather than a seed.
 */
async function upsertAdmin(db: SeedDb, options: ReferenceOptions, steps: SeedStep[]): Promise<void> {
  const { dryRun, now, production } = options;
  const admin = readAdminEnvironment();
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, admin.email));

  if (existing !== undefined) {
    if (production) {
      throw new Error(
        `The administrator ${admin.email} already exists in production. Changing an administrator's credential is an administrative action, not a seed (SEED-DATA-STRATEGY.md section 3).`,
      );
    }
    steps.push(`users ${admin.email} already present - skipped`);
    return;
  }

  if (dryRun) {
    steps.push(`would insert users ${admin.email} (admin) and its credential account`);
    return;
  }

  const adminUserId = seededUuid(admin.email);
  await db.insert(users).values({
    id: adminUserId,
    name: admin.name,
    email: admin.email,
    role: 'admin',
    status: 'active',
    created_at: now,
    updated_at: now,
  });
  await db.insert(accounts).values({
    user_id: adminUserId,
    provider_id: 'credential',
    account_id: adminUserId,
    password_hash: await hashCredential(admin.secret),
    password_updated_at: now,
    created_at: now,
    updated_at: now,
  });
  steps.push(`users ${admin.email} inserted (admin)`);
  steps.push(`accounts ${adminUserId} credential hash inserted`);
}

/** Writes the reference rows and answers the identifiers the demo tier builds on. */
export async function runReferenceSeed(
  db: SeedDb,
  options: ReferenceOptions,
): Promise<ReferenceOutcome> {
  const steps: SeedStep[] = [];
  const academicYearId = await upsertAcademicYear(db, options, steps);
  const subjectId = await upsertSubject(db, options, steps);
  await upsertAdmin(db, options, steps);

  return { steps, academicYearId, subjectId };
}

/**
 * The command of section 7 for this tier: any environment, `--confirm` required in production, and
 * every affected row printed. `import.meta.url` is compared with `process.argv[1]` so that
 * `demo.ts`, which imports this module, runs the command exactly once - its own.
 */
async function main(): Promise<void> {
  const flags = parseFlags(process.argv.slice(2));
  const dryRun = flags.has('--dry-run');
  const production = process.env.NODE_ENV === 'production';
  if (production && !flags.has('--confirm')) {
    throw new Error('The reference tier needs --confirm to write to production (SEED-DATA-STRATEGY.md section 7).');
  }

  const connectionString = seedConnectionString();
  const now = seedNow();
  const { pool, db } = createSeedDb(connectionString);
  try {
    const outcome = await runReferenceSeed(db, { dryRun, now, production });
    for (const step of outcome.steps) console.log(`reference: ${step}`);
    console.log(dryRun ? 'reference: dry run, nothing written' : 'reference: done');
  } finally {
    await pool.end();
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
