import 'server-only';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/platform/db/client';
import { learningEvents, studentProgress } from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import { requireRole } from '@/modules/identity';
import { getModuleSequence } from '@/modules/learning';
import {
  analyticsFields,
  completeModuleSchema,
  planModuleCompletion,
  type ProgressStatus,
} from './schema';

/*
 * The analytics projection of M02 (`DATA-DICTIONARY.md` §8, `OP-ANALYTICS-01`, T02-005).
 *
 * M02 writes one event type: `module_complete`, fired when the reader reaches the last section of
 * a published module. The write is idempotent by construction:
 * - the existing row is locked with `FOR UPDATE`, so a second call either waits and then sees
 *   `completed`, or finds no row;
 * - the no-row race is decided by `student_progress_key`: one insert wins, the other is a
 *   conflict-do-nothing and reads the winner's timestamp;
 * - only the call whose write landed inserts the `module_complete` event, so a second completion
 *   can neither move `completed_at` nor add a second event.
 *
 * The projection's read side is only "my progress". It is not a teacher or administrator surface;
 * those arrive with M08, which will own the class aggregates and the retention purge.
 */

/** The sentence a stale completion answers when the reader is not on the last section. */
const NOT_LAST_SECTION_MESSAGE = 'Modul diselesaikan dari bagian terakhir, bukan dari bagian ini.';

export interface ModuleProgress {
  readonly module_id: string;
  readonly status: ProgressStatus;
  readonly reading_seconds: number;
  readonly first_opened_at: Date | null;
  readonly completed_at: Date | null;
}

export interface CompleteModuleResult {
  readonly module_id: string;
  /** ISO-8601, so the server action envelope stays serialisable. */
  readonly completed_at: string;
  /** True only when this call landed the transition; false when the module was already complete. */
  readonly first: boolean;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The progress rows of the calling student, newest module order first only by identifier so the
 * dashboard can map them without a second sort. A student with no progress gets an empty list.
 */
export async function listModuleProgress(
  headers: Headers,
): Promise<{ readonly items: readonly ModuleProgress[] }> {
  const actor = await requireRole(headers, 'student');
  const rows = await db
    .select({
      module_id: studentProgress.module_id,
      status: studentProgress.status,
      reading_seconds: studentProgress.reading_seconds,
      first_opened_at: studentProgress.first_opened_at,
      completed_at: studentProgress.completed_at,
    })
    .from(studentProgress)
    .where(eq(studentProgress.student_id, actor.userId))
    .orderBy(asc(studentProgress.module_id));
  return { items: rows };
}

/** One module's progress for the calling student, or `null` before the first completion. */
export async function getModuleProgress(
  headers: Headers,
  moduleId: string,
): Promise<ModuleProgress | null> {
  const actor = await requireRole(headers, 'student');
  if (!UUID_PATTERN.test(moduleId)) return null;
  const [row] = await db
    .select({
      module_id: studentProgress.module_id,
      status: studentProgress.status,
      reading_seconds: studentProgress.reading_seconds,
      first_opened_at: studentProgress.first_opened_at,
      completed_at: studentProgress.completed_at,
    })
    .from(studentProgress)
    .where(
      and(
        eq(studentProgress.student_id, actor.userId),
        eq(studentProgress.module_id, moduleId),
      ),
    )
    .limit(1);
  return row ?? null;
}

/**
 * `FR-LEARN-005`: mark one module complete from its last section. The service re-reads the section
 * sequence, so a forged or stale section identifier cannot complete a module early, and the module
 * and section pair must belong together.
 */
export async function completeModule(
  headers: Headers,
  input: unknown,
): Promise<CompleteModuleResult> {
  const actor = await requireRole(headers, 'student');
  const parsed = completeModuleSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: analyticsFields(parsed.error) });
  }
  const { module_id, section_id } = parsed.data;

  const sequence = await getModuleSequence(headers, section_id);
  if (sequence.module_id !== module_id || sequence.position === 0) {
    throw new AppError('NOT_FOUND');
  }
  if (sequence.next !== null) {
    throw new AppError('CONFLICT', { fields: { section_id: NOT_LAST_SECTION_MESSAGE } });
  }

  const now = new Date();
  const outcome = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: studentProgress.id,
        status: studentProgress.status,
        first_opened_at: studentProgress.first_opened_at,
        completed_at: studentProgress.completed_at,
      })
      .from(studentProgress)
      .where(
        and(
          eq(studentProgress.student_id, actor.userId),
          eq(studentProgress.module_id, module_id),
        ),
      )
      .for('update')
      .limit(1);

    if (existing?.status === 'completed') {
      return { first: false, completed_at: existing.completed_at ?? now };
    }

    const plan = planModuleCompletion(existing ?? null, now);

    if (existing !== undefined) {
      await tx
        .update(studentProgress)
        .set(plan.values)
        .where(eq(studentProgress.id, existing.id));
    } else {
      const [inserted] = await tx
        .insert(studentProgress)
        .values({
          student_id: actor.userId,
          module_id,
          ...plan.values,
        })
        .onConflictDoNothing({
          target: [studentProgress.student_id, studentProgress.module_id],
        })
        .returning({
          id: studentProgress.id,
          completed_at: studentProgress.completed_at,
        });
      if (inserted === undefined) {
        // Another request inserted the row between the lock and this insert. Its write owns the
        // completion and the event; this call only reports the timestamp it wrote.
        const [winner] = await tx
          .select({ completed_at: studentProgress.completed_at })
          .from(studentProgress)
          .where(
            and(
              eq(studentProgress.student_id, actor.userId),
              eq(studentProgress.module_id, module_id),
            ),
          )
          .limit(1);
        return { first: false, completed_at: winner?.completed_at ?? now };
      }
    }

    if (plan.first) {
      await tx.insert(learningEvents).values({
        student_id: actor.userId,
        module_id,
        event_type: 'module_complete',
        payload: { section_id },
      });
    }
    return { first: plan.first, completed_at: plan.values.completed_at };
  });

  return {
    module_id,
    completed_at: outcome.completed_at.toISOString(),
    first: outcome.first,
  };
}