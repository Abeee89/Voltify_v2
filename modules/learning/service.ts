import 'server-only';
import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/platform/db/client';
import {
  cpMappings,
  learningModules,
  materialChunks,
  moduleObjectives,
  moduleSections,
  moduleSimulationLinks,
} from '@/platform/db/schema';
import { buildSectionChunks, topicTagForCpCode } from '@/platform/content/chunking';
import { AppError, isAppError } from '@/platform/errors/app-error';
import { enrolledSubjectIds, taughtSubjectIds } from '@/modules/classes';
import { requireRole, type Actor } from '@/modules/identity';
import {
  archiveModuleSchema,
  COGNITIVE_LEVELS,
  deleteSectionSchema,
  learningFields,
  MODULE_STATUSES,
  publishModuleSchema,
  reorderSectionsSchema,
  saveModuleMetaSchema,
  saveModuleSchema,
  PUBLICATION_GAP_MESSAGES,
  publicationGaps,
  saveObjectiveSchema,
  saveSectionSchema,
  SECTION_CONTENT_TYPES,
  sectionOrderProblem,
} from './schema';

/*
 * Learning modules (`FR-LEARN-001`..`FR-LEARN-007`, `API-SPEC.md` section 5, T02-001).
 *
 * The rules this file implements, in the order the contract states them:
 * - the guard runs first, so a student on an authoring operation is `FORBIDDEN` whatever the
 *   payload, and OP-LEARN-07 adds `admin` to the teacher it already allows (`API-SPEC.md` §5);
 * - ownership is one named predicate, `ownedModuleWhere`: `learning_modules.author_id = $actor`
 *   (`AUTH-RBAC.md` §5, ADR-0008). A foreign module and a module that never existed leave through
 *   the same `NOT_FOUND` with byte-identical bodies;
 * - a published module is frozen: OP-LEARN-05 refuses a section delete on it, and the two other
 *   authoring operations read the same status, so the content a student is reading cannot change
 *   under them. A draft and an archived module stay editable, because republication is
 *   `archived` → `published` with a new content revision (`DATABASE-CONSTRAINTS.md` §2);
 * - ordering is enforced by the database, never by a read that a second writer can invalidate:
 *   `learning_modules_subject_order_key` and `module_sections_order_key` answer `CONFLICT`, and
 *   OP-LEARN-03 applies a permutation in one transaction (§3 of this file explains the two-phase
 *   write that a plain unique index requires);
 * - a state transition and everything it implies commit together (`API-SPEC.md` §2, no partial
 *   success).
 *
 * Obligations of the frozen contract still owned by a later milestone are recorded as findings:
 * - OP-LEARN-06 and OP-LEARN-07 now write and delete `material_chunks` (C02-05); the vector itself
 *   stays null until M04 selects a provider (`BLK-003`, F-161);
 * - the per-hour limits of §12 (60, 120 and 5) need a persisted counter the M02 schema does not
 *   have (F-141, the same gap as F-124);
 * - the audit row OP-LEARN-05 and OP-LEARN-07 owe needs `audit_logs`, which no milestone has
 *   created yet (F-142, the same gap as F-126).
 */

/** The sentence an authoring call answers when the module is already published. */
const PUBLISHED_MODULE_MESSAGE =
  'Modul yang sudah terbit tidak dapat diubah. Arsipkan modul terlebih dahulu.';
/** The sentence OP-LEARN-01 answers when the position in the subject is taken. */
const DUPLICATE_MODULE_ORDER_MESSAGE = 'Urutan modul sudah dipakai pada mata pelajaran ini.';
/** The sentence OP-LEARN-02 answers when the position in the module is taken. */
const DUPLICATE_SECTION_ORDER_MESSAGE = 'Urutan bagian sudah dipakai di modul ini.';
/** The sentence OP-LEARN-04 answers when the objective code is taken inside the module. */
const DUPLICATE_OBJECTIVE_CODE_MESSAGE =
  'Kode tujuan pembelajaran sudah dipakai di modul ini.';

interface PostgresError {
  readonly code?: string;
  readonly constraint?: string;
}

/**
 * The `code`/`constraint` pair of a driver error, read through the wrappers drizzle and the Neon
 * driver put around it (`DrizzleQueryError.cause`). `undefined` for anything else, including an
 * `AppError` a transaction callback threw on purpose. Same reader as `modules/classes/service.ts`.
 */
function postgresError(error: unknown): PostgresError | undefined {
  if (isAppError(error)) return undefined;
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== 'object' || current === null) return undefined;
    const candidate = current as { code?: unknown; constraint?: unknown; cause?: unknown };
    if (typeof candidate.code === 'string') {
      return {
        code: candidate.code,
        constraint: typeof candidate.constraint === 'string' ? candidate.constraint : undefined,
      };
    }
    current = candidate.cause;
  }
  return undefined;
}

/** Whether the failure is the unique violation of one named index, never a bare `23505`. */
function isUniqueViolation(error: unknown, constraint: string): boolean {
  const failure = postgresError(error);
  return failure?.code === '23505' && failure.constraint === constraint;
}

/** Whether the failure is the foreign-key violation of one named constraint. */
function isForeignKeyViolation(error: unknown, constraint: string): boolean {
  const failure = postgresError(error);
  return failure?.code === '23503' && failure.constraint === constraint;
}

/** An identifier that is not a UUID cannot name a row: the read surface answers not-found. */
function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** `AUTH-RBAC.md` §5, as one predicate: the module belongs to the caller (ADR-0008). */
function ownedModuleWhere(teacherId: string) {
  return eq(learningModules.author_id, teacherId);
}

interface OwnedModule {
  readonly id: string;
  readonly status: string;
  readonly published_at: Date | null;
}

/**
 * The module of an authoring operation. A module of another author and a module identifier that
 * never existed answer the same `NOT_FOUND`. `executor` is the transaction handle when the caller
 * already holds one, so the ownership read and the write it guards see the same snapshot.
 */
async function loadOwnedModule(
  actor: Actor,
  moduleId: string,
  executor: Pick<typeof db, 'select'> = db,
): Promise<OwnedModule> {
  if (!isUuid(moduleId)) throw new AppError('NOT_FOUND');
  const [row] = await executor
    .select({
      id: learningModules.id,
      status: learningModules.status,
      published_at: learningModules.published_at,
    })
    .from(learningModules)
    .where(and(eq(learningModules.id, moduleId), ownedModuleWhere(actor.userId)))
    .limit(1);
  if (!row) throw new AppError('NOT_FOUND');
  return row;
}

/** The status gate every authoring operation shares; OP-LEARN-05 states it for a section delete. */
function assertEditable(owned: OwnedModule): void {
  if (owned.status === 'published') {
    throw new AppError('CONFLICT', { fields: { module_id: PUBLISHED_MODULE_MESSAGE } });
  }
}

export interface OkResult {
  readonly ok: true;
}

export interface ModuleIdResult {
  readonly module_id: string;
}

export interface SectionIdResult {
  readonly section_id: string;
}

export interface ObjectiveIdResult {
  readonly objective_id: string;
}

/** The three ways a `learning_modules` write can fail on a frozen constraint. */
function translateModuleWrite(error: unknown): never {
  if (isUniqueViolation(error, 'learning_modules_subject_order_key')) {
    throw new AppError('CONFLICT', { fields: { order_index: DUPLICATE_MODULE_ORDER_MESSAGE } });
  }
  if (isForeignKeyViolation(error, 'learning_modules_subject_id_fkey')) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { subject_id: 'Mata pelajaran tidak ditemukan.' },
    });
  }
  if (isForeignKeyViolation(error, 'learning_modules_cp_mapping_id_fkey')) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { cp_mapping_id: 'Capaian pembelajaran tidak ditemukan.' },
    });
  }
  throw error;
}

/**
 * OP-LEARN-01: the author creates a module of a subject, or edits the metadata of an owned module
 * that is not published. The position inside the subject is the unique key, so the second writer of
 * one position answers `CONFLICT` even when both requests pass the ownership read.
 */
export async function saveModuleMeta(headers: Headers, input: unknown): Promise<ModuleIdResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = saveModuleMetaSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: learningFields(parsed.error) });
  }
  const data = parsed.data;
  // An empty summary is the absence of a summary, not a paragraph of whitespace.
  const summary = data.summary !== undefined && data.summary.length > 0 ? data.summary : null;

  if (data.module_id !== undefined) {
    const owned = await loadOwnedModule(actor, data.module_id);
    assertEditable(owned);
    try {
      await db
        .update(learningModules)
        .set({
          subject_id: data.subject_id,
          title: data.title,
          summary,
          cp_mapping_id: data.cp_mapping_id ?? null,
          order_index: data.order_index,
        })
        .where(eq(learningModules.id, owned.id));
    } catch (error) {
      translateModuleWrite(error);
    }
    return { module_id: owned.id };
  }

  try {
    const [row] = await db
      .insert(learningModules)
      .values({
        subject_id: data.subject_id,
        title: data.title,
        summary,
        cp_mapping_id: data.cp_mapping_id ?? null,
        order_index: data.order_index,
        status: 'draft',
        author_id: actor.userId,
      })
      .returning({ id: learningModules.id });
    return { module_id: row?.id ?? '' };
  } catch (error) {
    translateModuleWrite(error);
  }
}

/**
 * OP-LEARN-02: one section of one owned, not published module. The body is sanitised by the schema
 * before it reaches the column, so the stored Markdown carries no executable markup
 * (`SECURITY-CHECKLIST.md` SEC-VAL-03) and the database check `module_sections_non_empty_body`
 * agrees with the schema about an empty body.
 */
export async function saveSection(headers: Headers, input: unknown): Promise<SectionIdResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = saveSectionSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: learningFields(parsed.error) });
  }
  const data = parsed.data;
  const owned = await loadOwnedModule(actor, data.module_id);
  assertEditable(owned);

  if (data.section_id !== undefined) {
    if (!isUuid(data.section_id)) throw new AppError('NOT_FOUND');
    const [section] = await db
      .select({ id: moduleSections.id, module_id: moduleSections.module_id })
      .from(moduleSections)
      .where(eq(moduleSections.id, data.section_id))
      .limit(1);
    // A section of another module is not the section this call names: same answer as an absent one.
    if (!section || section.module_id !== owned.id) throw new AppError('NOT_FOUND');
    try {
      await db
        .update(moduleSections)
        .set({
          order_index: data.order_index,
          heading: data.heading,
          content_markdown: data.content_markdown,
          content_type: data.content_type,
        })
        .where(eq(moduleSections.id, section.id));
    } catch (error) {
      translateSectionWrite(error);
    }
    return { section_id: section.id };
  }

  try {
    const [row] = await db
      .insert(moduleSections)
      .values({
        module_id: owned.id,
        order_index: data.order_index,
        heading: data.heading,
        content_markdown: data.content_markdown,
        content_type: data.content_type,
      })
      .returning({ id: moduleSections.id });
    return { section_id: row?.id ?? '' };
  } catch (error) {
    translateSectionWrite(error);
  }
}

/** The one way a `module_sections` write can fail on a frozen constraint. */
function translateSectionWrite(error: unknown): never {
  if (isUniqueViolation(error, 'module_sections_order_key')) {
    throw new AppError('CONFLICT', { fields: { order_index: DUPLICATE_SECTION_ORDER_MESSAGE } });
  }
  throw error;
}

/**
 * OP-LEARN-03: a permutation of the module's sections, applied in one transaction.
 *
 * `module_sections_order_key` is a plain unique index, and PostgreSQL checks it per row, so writing
 * the final positions directly would collide as soon as two sections swap. The transaction
 * therefore lifts every row of the module above the highest current position first, then writes the
 * new positions; the intermediate values stay positive, which `module_sections_positive_order`
 * requires. A failure at any step rolls the whole permutation back, so the module never holds a
 * half-applied order.
 */
export async function reorderSections(headers: Headers, input: unknown): Promise<OkResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = reorderSectionsSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: learningFields(parsed.error) });
  }
  const data = parsed.data;

  return db.transaction(async (tx) => {
    const owned = await loadOwnedModule(actor, data.module_id, tx);
    assertEditable(owned);
    const rows = await tx
      .select({ id: moduleSections.id, order_index: moduleSections.order_index })
      .from(moduleSections)
      .where(eq(moduleSections.module_id, owned.id))
      .orderBy(asc(moduleSections.order_index));
    const problem = sectionOrderProblem(
      data.order,
      rows.map((row) => row.id),
    );
    if (problem) throw new AppError('VALIDATION_FAILED', { fields: { order: problem } });
    if (rows.length === 0) return { ok: true } as const;

    const lift =
      rows.reduce((highest, row) => Math.max(highest, row.order_index), 0) + rows.length + 1;
    await tx
      .update(moduleSections)
      .set({ order_index: sql`${moduleSections.order_index} + ${lift}` })
      .where(eq(moduleSections.module_id, owned.id));
    for (const [index, sectionId] of data.order.entries()) {
      await tx
        .update(moduleSections)
        .set({ order_index: index + 1 })
        .where(eq(moduleSections.id, sectionId));
    }
    return { ok: true } as const;
  });
}

/** OP-LEARN-04: one objective of one owned, not published module. */
export async function saveObjective(headers: Headers, input: unknown): Promise<ObjectiveIdResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = saveObjectiveSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: learningFields(parsed.error) });
  }
  const data = parsed.data;
  const owned = await loadOwnedModule(actor, data.module_id);
  assertEditable(owned);

  if (data.objective_id !== undefined) {
    if (!isUuid(data.objective_id)) throw new AppError('NOT_FOUND');
    const [objective] = await db
      .select({ id: moduleObjectives.id, module_id: moduleObjectives.module_id })
      .from(moduleObjectives)
      .where(eq(moduleObjectives.id, data.objective_id))
      .limit(1);
    if (!objective || objective.module_id !== owned.id) throw new AppError('NOT_FOUND');
    try {
      await db
        .update(moduleObjectives)
        .set({
          code: data.code,
          statement: data.statement,
          cognitive_level: data.cognitive_level,
          order_index: data.order_index,
        })
        .where(eq(moduleObjectives.id, objective.id));
    } catch (error) {
      translateObjectiveWrite(error);
    }
    return { objective_id: objective.id };
  }

  try {
    const [row] = await db
      .insert(moduleObjectives)
      .values({
        module_id: owned.id,
        code: data.code,
        statement: data.statement,
        cognitive_level: data.cognitive_level,
        order_index: data.order_index,
      })
      .returning({ id: moduleObjectives.id });
    return { objective_id: row?.id ?? '' };
  } catch (error) {
    translateObjectiveWrite(error);
  }
}

/** The one way a `module_objectives` write can fail on a frozen constraint. */
function translateObjectiveWrite(error: unknown): never {
  if (isUniqueViolation(error, 'module_objectives_code_key')) {
    throw new AppError('CONFLICT', { fields: { code: DUPLICATE_OBJECTIVE_CODE_MESSAGE } });
  }
  throw error;
}

/**
 * OP-LEARN-05: removing one section of an owned module that is not published. The contract asks for
 * an audit row here; `audit_logs` belongs to a later milestone, so the call records the gap instead
 * of writing a row it cannot write (F-142).
 */
export async function deleteSection(headers: Headers, input: unknown): Promise<OkResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = deleteSectionSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: learningFields(parsed.error) });
  }
  const { section_id } = parsed.data;
  if (!isUuid(section_id)) throw new AppError('NOT_FOUND');

  return db.transaction(async (tx) => {
    const [section] = await tx
      .select({ id: moduleSections.id, module_id: moduleSections.module_id })
      .from(moduleSections)
      .where(eq(moduleSections.id, section_id))
      .limit(1);
    // A section of a foreign module is answered exactly like a section that never existed, so the
    // two-step read never reveals another author's content.
    const owned = section
      ? await loadOwnedModule(actor, section.module_id, tx)
      : undefined;
    if (!section || !owned) throw new AppError('NOT_FOUND');
    assertEditable(owned);
    await tx.delete(moduleSections).where(eq(moduleSections.id, section.id));
    return { ok: true } as const;
  });
}

export interface PublishModuleResult {
  readonly module_id: string;
  readonly published_at: Date;
  readonly chunk_count: number;
}

/**
 * OP-LEARN-06: turning a complete draft, or an archived module, into student-visible content.
 *
 * The completeness gate is the one the contract lists — at least one objective, at least one
 * section, every section with content — and it runs under `FOR UPDATE` on the module row, so a
 * publication cannot interleave with the section delete of another request for the same module.
 * `published_at` keeps the date of the first publication (`DATA-DICTIONARY.md` §5).
 *
 * The module's chunks are deleted and rebuilt in the same transaction (ADR-0006,
 * `DATABASE-DESIGN.md` §10). A repeated publish of an already-published module is idempotent: it
 * answers the current chunk count without rewriting rows, so citations held by an earlier AI
 * response stay valid. Embedding is M04's (`BLK-003`); M02 stores the chunk text with a null
 * vector (F-161) and never claims `published_without_chunks`, because no embedding call is made.
 */
export async function publishModule(
  headers: Headers,
  input: unknown,
): Promise<PublishModuleResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = publishModuleSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: learningFields(parsed.error) });
  }
  const { module_id } = parsed.data;
  if (!isUuid(module_id)) throw new AppError('NOT_FOUND');

  return db.transaction(async (tx) => {
    const [owned] = await tx
      .select({
        id: learningModules.id,
        status: learningModules.status,
        published_at: learningModules.published_at,
        cp_mapping_id: learningModules.cp_mapping_id,
      })
      .from(learningModules)
      .where(and(eq(learningModules.id, module_id), ownedModuleWhere(actor.userId)))
      .for('update')
      .limit(1);
    if (!owned) throw new AppError('NOT_FOUND');
    // A second press must not fail the author whose first answer was lost: the module is already
    // visible, and its chunks are left untouched so existing citations remain valid.
    if (owned.status === 'published' && owned.published_at) {
      const [existing] = await tx
        .select({ total: count() })
        .from(materialChunks)
        .where(eq(materialChunks.module_id, owned.id));
      return {
        module_id: owned.id,
        published_at: owned.published_at,
        chunk_count: existing?.total ?? 0,
      };
    }

    const [objectives] = await tx
      .select({ total: count() })
      .from(moduleObjectives)
      .where(eq(moduleObjectives.module_id, owned.id));
    const [sectionCounts] = await tx
      .select({
        total: count(),
        blank: sql<number>`count(*) FILTER (WHERE btrim(${moduleSections.content_markdown}) = '')::int`,
      })
      .from(moduleSections)
      .where(eq(moduleSections.module_id, owned.id));

    // One rule for the gate, shared with the editor's checklist (`publicationGaps`); the mapping to
    // the two request fields is this file's, because that is the shape `API-SPEC.md` §5 refuses in.
    const gaps = publicationGaps({
      objectives: objectives?.total ?? 0,
      sections: sectionCounts?.total ?? 0,
      blankSections: sectionCounts?.blank ?? 0,
    });
    if (gaps.length > 0) {
      const fields: Record<string, string> = {};
      for (const gap of gaps) {
        fields[gap === 'content' ? 'sections' : gap] = PUBLICATION_GAP_MESSAGES[gap];
      }
      throw new AppError('VALIDATION_FAILED', { fields });
    }

    const [cp] =
      owned.cp_mapping_id === null
        ? []
        : await tx
            .select({ cp_code: cpMappings.cp_code })
            .from(cpMappings)
            .where(eq(cpMappings.id, owned.cp_mapping_id))
            .limit(1);
    const topicTag = topicTagForCpCode(cp?.cp_code);
    const sectionRows = await tx
      .select({
        section_id: moduleSections.id,
        heading: moduleSections.heading,
        content_markdown: moduleSections.content_markdown,
      })
      .from(moduleSections)
      .where(eq(moduleSections.module_id, owned.id))
      .orderBy(asc(moduleSections.order_index));
    const chunks = sectionRows.flatMap((section) =>
      buildSectionChunks({
        moduleId: owned.id,
        sectionId: section.section_id,
        heading: section.heading,
        body: section.content_markdown,
        topicTag,
      }),
    );

    await tx.delete(materialChunks).where(eq(materialChunks.module_id, owned.id));
    if (chunks.length > 0) await tx.insert(materialChunks).values(chunks);

    const publishedAt = owned.published_at ?? new Date();
    await tx
      .update(learningModules)
      .set({ status: 'published', published_at: publishedAt })
      .where(eq(learningModules.id, owned.id));
    return { module_id: owned.id, published_at: publishedAt, chunk_count: chunks.length };
  });
}

/**
 * OP-LEARN-07: retiring a published module without deleting its content. A teacher may archive only
 * an authored module; an administrator may archive any. `published_at` stays, because republication
 * keeps the first date. The chunk rows are deleted in the same transaction (ADR-0006); the audit row
 * still waits on `audit_logs` (F-142).
 */
export async function archiveModule(headers: Headers, input: unknown): Promise<OkResult> {
  const actor = await requireRole(headers, 'teacher', 'admin');
  const parsed = archiveModuleSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: learningFields(parsed.error) });
  }
  const { module_id } = parsed.data;
  if (!isUuid(module_id)) throw new AppError('NOT_FOUND');

  const ownership =
    actor.role === 'admin'
      ? eq(learningModules.id, module_id)
      : and(eq(learningModules.id, module_id), ownedModuleWhere(actor.userId));
  return db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ id: learningModules.id, status: learningModules.status })
      .from(learningModules)
      .where(ownership)
      .for('update')
      .limit(1);
    if (!owned) throw new AppError('NOT_FOUND');
    if (owned.status === 'archived') {
      await tx.delete(materialChunks).where(eq(materialChunks.module_id, owned.id));
      return { ok: true } as const;
    }
    if (owned.status !== 'published') {
      throw new AppError('CONFLICT', {
        fields: { module_id: 'Modul yang belum terbit tidak dapat diarsipkan.' },
      });
    }
    await tx.delete(materialChunks).where(eq(materialChunks.module_id, owned.id));
    await tx
      .update(learningModules)
      .set({ status: 'archived' })
      .where(eq(learningModules.id, owned.id));
    return { ok: true } as const;
  });
}

export type SaveModuleResult = ModuleIdResult | SectionIdResult | ObjectiveIdResult | OkResult;

/**
 * `MODULE-MAP.md` §3 names the authoring surface `saveModule()`; `API-SPEC.md` §5 splits it into five
 * frozen operations. The facade parses the `kind` discriminator once and hands the payload to the
 * operation that owns it, so a server action can post either shape (F-143).
 */
export async function saveModule(
  headers: Headers,
  input: unknown,
): Promise<SaveModuleResult> {
  const parsed = saveModuleSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: learningFields(parsed.error) });
  }
  const data = parsed.data;
  switch (data.kind) {
    case 'meta':
      return saveModuleMeta(headers, data);
    case 'section':
      return saveSection(headers, data);
    case 'objective':
      return saveObjective(headers, data);
    case 'reorder':
      return reorderSections(headers, data);
    case 'delete-section':
      return deleteSection(headers, data);
  }
}

// --- Student read surface (RD-LEARN-01) ------------------------------------

type CognitiveLevel = (typeof COGNITIVE_LEVELS)[number];
type SectionContentType = (typeof SECTION_CONTENT_TYPES)[number];

/**
 * RD-LEARN-01: a published module is reachable when the student is enrolled in a live class that
 * teaches the module's subject. The subject set comes from `classes.enrolledSubjectIds`, so this
 * module never writes the enrollment join itself (`MODULE-MAP.md` §4 rule 1).
 */
async function requireReachableSubject(studentId: string, subjectId: string): Promise<void> {
  const subjects = await enrolledSubjectIds(studentId);
  if (!subjects.includes(subjectId)) throw new AppError('NOT_FOUND');
}

export interface StudentModuleSummary {
  readonly module_id: string;
  readonly subject_id: string;
  readonly title: string;
  readonly summary: string | null;
  readonly order_index: number;
  readonly published_at: Date;
}

/**
 * RD-LEARN-01 list half: the published modules of every subject the calling student is enrolled in,
 * ordered as the subject orders them. A student with no live enrollment gets an empty list, not an
 * error: the dashboard simply has nothing to show yet.
 */
export async function listModulesForStudent(
  headers: Headers,
): Promise<{ readonly items: readonly StudentModuleSummary[] }> {
  const actor = await requireRole(headers, 'student');
  const subjectIds = await enrolledSubjectIds(actor.userId);
  if (subjectIds.length === 0) return { items: [] };
  const rows = await db
    .select({
      module_id: learningModules.id,
      subject_id: learningModules.subject_id,
      title: learningModules.title,
      summary: learningModules.summary,
      order_index: learningModules.order_index,
      published_at: learningModules.published_at,
    })
    .from(learningModules)
    .where(
      and(
        eq(learningModules.status, 'published'),
        inArray(learningModules.subject_id, subjectIds),
      ),
    )
    .orderBy(asc(learningModules.subject_id), asc(learningModules.order_index));
  /*
   * `learning_modules_published_carries_date` makes the null branch unreachable for a published
   * row; dropping it keeps the column type honest instead of inventing a date.
   */
  const items = rows.flatMap((row) =>
    row.published_at === null
      ? []
      : [
          {
            module_id: row.module_id,
            subject_id: row.subject_id,
            title: row.title,
            summary: row.summary,
            order_index: row.order_index,
            published_at: row.published_at,
          },
        ],
  );
  return { items };
}

export interface StudentObjective {
  readonly objective_id: string;
  readonly code: string;
  readonly statement: string;
  readonly cognitive_level: CognitiveLevel;
  readonly order_index: number;
}

export interface StudentSection {
  readonly section_id: string;
  readonly order_index: number;
  readonly heading: string;
  readonly content_markdown: string;
  readonly content_type: SectionContentType;
}

/**
 * One simulation the author linked to a module. The link table carries no title because the
 * `simulations` catalog belongs to M03 (`F-138`); the embed mount receives the identifier and the
 * full simulation page resolves the catalog there.
 */
export interface StudentSimulationLink {
  readonly simulation_id: string;
  readonly order_index: number;
}

export interface StudentModule {
  readonly module_id: string;
  readonly subject_id: string;
  readonly title: string;
  readonly summary: string | null;
  readonly cp_mapping_id: string | null;
  readonly order_index: number;
  readonly published_at: Date;
  readonly objectives: readonly StudentObjective[];
  readonly sections: readonly StudentSection[];
  readonly simulations: readonly StudentSimulationLink[];
}

/**
 * RD-LEARN-01 detail half: one published module of a reachable subject, with its objectives and
 * sections in the order the author set. A draft or archived module, a module of another subject and
 * a module identifier that never existed answer the same `NOT_FOUND`.
 */
export async function getModuleForStudent(
  headers: Headers,
  moduleId: string,
): Promise<StudentModule> {
  const actor = await requireRole(headers, 'student');
  if (!isUuid(moduleId)) throw new AppError('NOT_FOUND');
  const [owned] = await db
    .select({
      module_id: learningModules.id,
      subject_id: learningModules.subject_id,
      title: learningModules.title,
      summary: learningModules.summary,
      cp_mapping_id: learningModules.cp_mapping_id,
      order_index: learningModules.order_index,
      published_at: learningModules.published_at,
    })
    .from(learningModules)
    .where(and(eq(learningModules.id, moduleId), eq(learningModules.status, 'published')))
    .limit(1);
  if (!owned || owned.published_at === null) throw new AppError('NOT_FOUND');
  await requireReachableSubject(actor.userId, owned.subject_id);

  const [objectives, sections, simulations] = await Promise.all([
    db
      .select({
        objective_id: moduleObjectives.id,
        code: moduleObjectives.code,
        statement: moduleObjectives.statement,
        cognitive_level: moduleObjectives.cognitive_level,
        order_index: moduleObjectives.order_index,
      })
      .from(moduleObjectives)
      .where(eq(moduleObjectives.module_id, owned.module_id))
      .orderBy(asc(moduleObjectives.order_index)),
    db
      .select({
        section_id: moduleSections.id,
        order_index: moduleSections.order_index,
        heading: moduleSections.heading,
        content_markdown: moduleSections.content_markdown,
        content_type: moduleSections.content_type,
      })
      .from(moduleSections)
      .where(eq(moduleSections.module_id, owned.module_id))
      .orderBy(asc(moduleSections.order_index)),
    db
      .select({
        simulation_id: moduleSimulationLinks.simulation_id,
        order_index: moduleSimulationLinks.order_index,
      })
      .from(moduleSimulationLinks)
      .where(eq(moduleSimulationLinks.module_id, owned.module_id))
      .orderBy(asc(moduleSimulationLinks.order_index)),
  ]);

  return {
    module_id: owned.module_id,
    subject_id: owned.subject_id,
    title: owned.title,
    summary: owned.summary,
    cp_mapping_id: owned.cp_mapping_id,
    order_index: owned.order_index,
    published_at: owned.published_at,
    objectives,
    sections,
    simulations,
  };
}

export interface SequenceStep {
  readonly section_id: string;
  readonly heading: string;
  readonly order_index: number;
}

export interface ModuleSequence {
  readonly module_id: string;
  readonly module_title: string;
  readonly section_id: string;
  /** One-based position of the requested section inside its module. */
  readonly position: number;
  readonly total: number;
  readonly previous: SequenceStep | null;
  readonly next: SequenceStep | null;
}

/**
 * The section rail of RD-LEARN-01: where the requested section sits inside its module and which two
 * sections stand beside it, so `USER-FLOW.md` step 2 can mark the current one and move forward and
 * backward without loading the module twice. Same reachability rule as the detail read.
 */
export async function getModuleSequence(
  headers: Headers,
  sectionId: string,
): Promise<ModuleSequence> {
  const actor = await requireRole(headers, 'student');
  if (!isUuid(sectionId)) throw new AppError('NOT_FOUND');
  const [row] = await db
    .select({
      section_id: moduleSections.id,
      module_id: learningModules.id,
      module_title: learningModules.title,
      subject_id: learningModules.subject_id,
      status: learningModules.status,
    })
    .from(moduleSections)
    .innerJoin(learningModules, eq(learningModules.id, moduleSections.module_id))
    .where(eq(moduleSections.id, sectionId))
    .limit(1);
  if (!row || row.status !== 'published') throw new AppError('NOT_FOUND');
  await requireReachableSubject(actor.userId, row.subject_id);

  const steps = await db
    .select({
      section_id: moduleSections.id,
      heading: moduleSections.heading,
      order_index: moduleSections.order_index,
    })
    .from(moduleSections)
    .where(eq(moduleSections.module_id, row.module_id))
    .orderBy(asc(moduleSections.order_index));
  const index = steps.findIndex((step) => step.section_id === row.section_id);
  return {
    module_id: row.module_id,
    module_title: row.module_title,
    section_id: row.section_id,
    position: index < 0 ? 0 : index + 1,
    total: steps.length,
    previous: index > 0 ? (steps[index - 1] ?? null) : null,
    next: index >= 0 ? (steps[index + 1] ?? null) : null,
  };
}

// --- Teacher read surface (RD-LEARN-02) ------------------------------------

type ModuleStatus = (typeof MODULE_STATUSES)[number];

/** One row of the author's module list. */
export interface TeacherModuleSummary {
  readonly module_id: string;
  readonly subject_id: string;
  readonly title: string;
  readonly summary: string | null;
  readonly status: ModuleStatus;
  readonly order_index: number;
  readonly objective_count: number;
  readonly section_count: number;
  readonly published_at: Date | null;
}

/**
 * RD-LEARN-02's list half: every module the calling teacher wrote, in every status, because a draft
 * or an archived module is its author's work while `RD-LEARN-01` shows students published ones only.
 * A colleague's published module is readable one at a time (`getModuleForTeacher`) but never listed
 * here: this surface is "my modules", the page `USER-FLOW.md` UF-09 opens on.
 *
 * The two counts are two reads and one pass in memory; a teacher writes a handful of modules, and
 * the section and objective tables are this module's own (`MODULE-MAP.md` §4 rule 1). The rows come
 * out in authored order; the entry point groups them by subject, whose code is `modules/admin`'s
 * data and therefore not joined here.
 */
export async function listModulesForTeacher(
  headers: Headers,
): Promise<{ readonly items: readonly TeacherModuleSummary[] }> {
  const actor = await requireRole(headers, 'teacher');
  const rows = await db
    .select({
      module_id: learningModules.id,
      subject_id: learningModules.subject_id,
      title: learningModules.title,
      summary: learningModules.summary,
      status: learningModules.status,
      order_index: learningModules.order_index,
      published_at: learningModules.published_at,
    })
    .from(learningModules)
    .where(ownedModuleWhere(actor.userId))
    .orderBy(asc(learningModules.order_index), asc(learningModules.title));
  if (rows.length === 0) return { items: [] };

  const moduleIds = rows.map((row) => row.module_id);
  const [objectiveRows, sectionRows] = await Promise.all([
    db
      .select({ module_id: moduleObjectives.module_id })
      .from(moduleObjectives)
      .where(inArray(moduleObjectives.module_id, moduleIds)),
    db
      .select({ module_id: moduleSections.module_id })
      .from(moduleSections)
      .where(inArray(moduleSections.module_id, moduleIds)),
  ]);
  const countByModule = (items: readonly { readonly module_id: string }[]) => {
    const counts = new Map<string, number>();
    for (const item of items) counts.set(item.module_id, (counts.get(item.module_id) ?? 0) + 1);
    return counts;
  };
  const objectives = countByModule(objectiveRows);
  const sections = countByModule(sectionRows);

  return {
    items: rows.map((row) => ({
      ...row,
      objective_count: objectives.get(row.module_id) ?? 0,
      section_count: sections.get(row.module_id) ?? 0,
    })),
  };
}

/** One objective of the editor: the student shape plus the level the author chose. */
export interface TeacherModuleObjective {
  readonly objective_id: string;
  readonly code: string;
  readonly statement: string;
  readonly cognitive_level: CognitiveLevel;
  readonly order_index: number;
}

/** One section of the editor, body included, because editing needs the source. */
export interface TeacherModuleSection {
  readonly section_id: string;
  readonly order_index: number;
  readonly heading: string;
  readonly content_markdown: string;
  readonly content_type: SectionContentType;
}

/** RD-LEARN-02's detail half: the module the editor shows, with everything it has to render. */
export interface TeacherModule {
  readonly module_id: string;
  readonly subject_id: string;
  readonly cp_mapping_id: string | null;
  readonly title: string;
  readonly summary: string | null;
  readonly order_index: number;
  readonly status: ModuleStatus;
  readonly published_at: Date | null;
  /** False when a subject teacher reads a published module they did not write. */
  readonly is_author: boolean;
  readonly objectives: readonly TeacherModuleObjective[];
  readonly sections: readonly TeacherModuleSection[];
}

/**
 * RD-LEARN-02's detail half: one module of the authoring surface.
 *
 * `API-SPEC.md` §11 scopes the read to the "module author or subject teacher", with drafts visible
 * only to their author. The author branch is the predicate every operation uses (`author_id =
 * $actor`); the second branch is a published module of a subject the caller teaches, taken from
 * `classes.taughtSubjectIds`. Both refusals — a foreign draft, a published module of a subject the
 * caller does not teach, and an identifier that never named a module — leave through the same
 * `NOT_FOUND`, so the editor cannot enumerate other authors' drafts.
 *
 * The read is wider than the write: only the author reaches OP-LEARN-01..07, which re-check
 * ownership on their own (`AUTH-RBAC.md` §5). A reader therefore sees `is_author: false` and the
 * page renders the preview, never the forms (F-149 records that the §11 wording is the only place
 * the "subject teacher" branch is written down).
 */
export async function getModuleForTeacher(
  headers: Headers,
  moduleId: string,
): Promise<TeacherModule> {
  const actor = await requireRole(headers, 'teacher');
  if (!isUuid(moduleId)) throw new AppError('NOT_FOUND');
  const [row] = await db
    .select({
      module_id: learningModules.id,
      subject_id: learningModules.subject_id,
      cp_mapping_id: learningModules.cp_mapping_id,
      title: learningModules.title,
      summary: learningModules.summary,
      order_index: learningModules.order_index,
      status: learningModules.status,
      published_at: learningModules.published_at,
      author_id: learningModules.author_id,
    })
    .from(learningModules)
    .where(eq(learningModules.id, moduleId))
    .limit(1);
  if (!row) throw new AppError('NOT_FOUND');

  const isAuthor = row.author_id === actor.userId;
  if (!isAuthor) {
    if (row.status !== 'published') throw new AppError('NOT_FOUND');
    const subjects = await taughtSubjectIds(actor.userId);
    if (!subjects.includes(row.subject_id)) throw new AppError('NOT_FOUND');
  }

  const [objectives, sections] = await Promise.all([
    db
      .select({
        objective_id: moduleObjectives.id,
        code: moduleObjectives.code,
        statement: moduleObjectives.statement,
        cognitive_level: moduleObjectives.cognitive_level,
        order_index: moduleObjectives.order_index,
      })
      .from(moduleObjectives)
      .where(eq(moduleObjectives.module_id, row.module_id))
      .orderBy(asc(moduleObjectives.order_index)),
    db
      .select({
        section_id: moduleSections.id,
        order_index: moduleSections.order_index,
        heading: moduleSections.heading,
        content_markdown: moduleSections.content_markdown,
        content_type: moduleSections.content_type,
      })
      .from(moduleSections)
      .where(eq(moduleSections.module_id, row.module_id))
      .orderBy(asc(moduleSections.order_index)),
  ]);

  return {
    module_id: row.module_id,
    subject_id: row.subject_id,
    cp_mapping_id: row.cp_mapping_id,
    title: row.title,
    summary: row.summary,
    order_index: row.order_index,
    status: row.status,
    published_at: row.published_at,
    is_author: isAuthor,
    objectives,
    sections,
  };
}
