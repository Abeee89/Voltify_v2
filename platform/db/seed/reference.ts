import { and, eq, ne } from 'drizzle-orm';
import { pathToFileURL } from 'node:url';
import { hashCredential } from '../../auth/credential-hash.ts';
import { academicYears, accounts, cpMappings, subjects, users } from '../schema/index.ts';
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
 * M02 adds the six provisional CP rows of `CURRICULUM-MAPPING.md` §1 on top of the subject and the
 * administrator; the eight simulations, five badges and three prompt versions still wait on their
 * own tables and milestones (F-135).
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

/**
 * The six structural CP rows of `CURRICULUM-MAPPING.md` §1. The codes are identifiers of this
 * platform, never official curriculum codes; every row stays `provisional` until school validation.
 */
export const REFERENCE_CP_ROWS = [
  {
    cp_code: 'CP-DDTK-01',
    element: 'Keselamatan dan kesehatan kerja listrik',
    statement:
      'Hazard kejut listrik, proteksi sentuh langsung dan tidak langsung, serta fungsi pengaman.',
  },
  {
    cp_code: 'CP-DDTK-02',
    element: 'Besaran dan konsep dasar kelistrikan',
    statement: 'Muatan, tegangan, arus, hambatan, daya, dan energi.',
  },
  {
    cp_code: 'CP-DDTK-03',
    element: 'Komponen pasif dan material penghantar',
    statement:
      'Resistor, kode warna, kapasitor, induktor, jenis kabel, dan KHA menurut PUIL.',
  },
  {
    cp_code: 'CP-DDTK-04',
    element: 'Rangkaian listrik arus searah',
    statement:
      'Hukum Ohm, Hukum Kirchhoff, seri, paralel, campuran, pembagi tegangan dan arus.',
  },
  {
    cp_code: 'CP-DDTK-05',
    element: 'Alat ukur dan alat uji kelistrikan',
    statement:
      'Prinsip kerja, pembacaan skala, pemilihan batas ukur, dan prosedur K3 multimeter serta tang ampere.',
  },
  {
    cp_code: 'CP-DDTK-06',
    element: 'Arus bolak-balik dan penerangan dasar',
    statement:
      'Gelombang sinusoidal 50 Hz 220 V, segitiga daya, dan pengawatan saklar satu fasa.',
  },
] as const;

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

/**
 * Upserts the six provisional CP rows on `(subject_id, cp_code)`. A row already validated by the
 * school is never overwritten by the seed (strategy §5); an existing provisional row is refreshed.
 */
async function upsertCpRows(
  db: SeedDb,
  options: ReferenceOptions,
  subjectId: string,
  steps: SeedStep[],
): Promise<void> {
  const { dryRun } = options;
  for (const row of REFERENCE_CP_ROWS) {
    const [existing] = await db
      .select({ id: cpMappings.id, validation_status: cpMappings.validation_status })
      .from(cpMappings)
      .where(and(eq(cpMappings.subject_id, subjectId), eq(cpMappings.cp_code, row.cp_code)))
      .limit(1);
    if (existing?.validation_status === 'validated') {
      steps.push(`cp_mappings ${row.cp_code} validated - skipped`);
      continue;
    }
    if (dryRun) {
      steps.push(
        existing === undefined
          ? `would insert cp_mappings ${row.cp_code} (provisional)`
          : `would update cp_mappings ${row.cp_code} (provisional)`,
      );
      continue;
    }
    if (existing !== undefined) {
      await db
        .update(cpMappings)
        .set({ element: row.element, statement: row.statement })
        .where(eq(cpMappings.id, existing.id));
      steps.push(`cp_mappings ${row.cp_code} updated (provisional)`);
      continue;
    }
    await db.insert(cpMappings).values({
      id: seededUuid(`cp:${row.cp_code}`),
      subject_id: subjectId,
      cp_code: row.cp_code,
      element: row.element,
      statement: row.statement,
      validation_status: 'provisional',
    });
    steps.push(`cp_mappings ${row.cp_code} inserted (provisional)`);
  }
}

/** Writes the reference rows and answers the identifiers the demo tier builds on. */
export async function runReferenceSeed(
  db: SeedDb,
  options: ReferenceOptions,
): Promise<ReferenceOutcome> {
  const steps: SeedStep[] = [];
  const academicYearId = await upsertAcademicYear(db, options, steps);
  const subjectId = await upsertSubject(db, options, steps);
  await upsertCpRows(db, options, subjectId, steps);
  await upsertAdmin(db, options, steps);
  await seedSimulations(db, options, steps);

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

// --- Simulations (C03-05, U-319) -------------------------------------------

/**
 * Seeds the eight simulation catalog rows from the registry (C03-05, U-319).
 * Idempotent through `seededUuid` - rerun writes no duplicate row.
 */
async function seedSimulations(
  db: SeedDb,
  options: ReferenceOptions,
  steps: SeedStep[],
): Promise<void> {
  const catalogRows = [
    {
      key: 'resistor-color-code',
      name: 'Kode Warna Resistor',
      engine_version: '1.0.0',
      topic_tag: 'dasar-komponen',
      description: 'Pelajari cara membaca kode warna resistor berdasarkan standar IEC 60062.',
      is_enabled: true,
    },
    {
      key: 'ohm-law',
      name: 'Hukum Ohm',
      engine_version: '1.0.0',
      topic_tag: 'hukum-ohm',
      description: 'Simulasikan hubungan antara tegangan, hambatan, dan arus menggunakan hukum Ohm.',
      is_enabled: true,
    },
    {
      key: 'series-parallel',
      name: 'Rangkaian Seri dan Paralel',
      engine_version: '1.0.0',
      topic_tag: 'rangkaian',
      description: 'Pelajari karakteristik rangkaian seri dan paralel beserta hukum Kirchhoff.',
      is_enabled: true,
    },
    {
      key: 'power-energy',
      name: 'Daya dan Energi Listrik',
      engine_version: '1.0.0',
      topic_tag: 'daya-energi',
      description: 'Hitung daya aktif, reaktif, dan semu serta energi listrik.',
      is_enabled: true,
    },
    {
      key: 'meter-reading',
      name: 'Pembacaan Alat Ukur',
      engine_version: '1.0.0',
      topic_tag: 'pengukuran',
      description: 'Pelajari cara menggunakan multimeter untuk mengukur tegangan, arus, dan hambatan.',
      is_enabled: true,
    },
    {
      key: 'cable-sizing',
      name: 'Pemilihan Penampang Kabel',
      engine_version: '1.0.0',
      topic_tag: 'instalasi',
      description: 'Hitung penampang kabel yang sesuai untuk beban listrik berdasarkan standar PUIL.',
      is_enabled: true,
    },
    {
      key: 'protection-device',
      name: 'Pengaman Listrik',
      engine_version: '1.0.0',
      topic_tag: 'proteksi',
      description: 'Simulasikan MCB, fuse, dan ELCB untuk melindungi rangkaian listrik.',
      is_enabled: true,
    },
    {
      key: 'wiring-installation',
      name: 'Instalasi Penerangan',
      engine_version: '1.0.0',
      topic_tag: 'instalasi',
      description: 'Pelajari instalasi penerangan satu arah, dua arah, dan intermediate.',
      is_enabled: true,
    },
  ];

  for (const row of catalogRows) {
    await db
      .insert(simulations)
      .values({
        id: seededUuid(),
        ...row,
      })
      .onConflictDoNothing({
        target: simulations.key,
      });

    steps.push(`seeded simulation: ${row.key}`);
  }
}
