/*
 * Event ingestion helpers (`IMPLEMENTATION-PLAN.md` M08 decision 9, T08-001).
 *
 * Two halves: the pure class-resolution rule of `policy.ts` (re-exported so U-802 imports one
 * module) and the actor-scoped resolution that asks `ClassesPort.getEnrollments` and
 * `LearningPort.listModulesForStudent` for the caller's live enrollments and the modules each
 * class teaches. The row builder turns a validated request into the `learning_events` insert
 * payload; `class_id` comes only from the resolved value, never from the client request.
 */

import type { NewLearningEvent } from '@/platform/db/schema';
import type { Actor } from '@/modules/identity';
import type { AnalyticsDeps } from './ports';
import { resolveClassIdForModule } from './policy';
import type { RecordEventInput } from './schema';

export { resolveClassIdForModule } from './policy';

/**
 * Decision 9: the caller's live enrollment in the module's subject when exactly one exists,
 * otherwise `null`. An event without a module has no subject to match, so it stores `null`.
 */
export async function resolveEventClassId(
  actor: Actor,
  moduleId: string | undefined,
  deps: AnalyticsDeps,
): Promise<string | null> {
  if (moduleId === undefined) return null;
  const enrollments = await deps.classes.getEnrollments(actor);
  if (enrollments.length === 0) return null;
  const classModuleIds = new Map<string, readonly string[]>();
  for (const enrollment of enrollments) {
    const modules = await deps.learning.listModulesForStudent(actor, enrollment.classId);
    classModuleIds.set(
      enrollment.classId,
      modules.map((module) => module.moduleId),
    );
  }
  return resolveClassIdForModule(moduleId, enrollments, classModuleIds);
}

/** Builds the `learning_events` row from a validated decision-9 request. */
export function buildEventRow(
  studentId: string,
  input: RecordEventInput,
  classId: string | null,
  now: Date,
): NewLearningEvent {
  return {
    student_id: studentId,
    class_id: classId,
    module_id: input.module_id ?? null,
    simulation_key: input.simulation_key ?? null,
    event_type: input.event_type,
    duration_seconds: input.duration_seconds ?? null,
    payload: input.payload,
    occurred_at: now,
  };
}
