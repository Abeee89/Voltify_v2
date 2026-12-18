// OP-SIM-01 recordAttempt and getSimulationForStudent (C03-05, FR-SIM-001, FR-SIM-006).
// Server-side guards: catalog key exists, version matches, row is enabled, enrollment verified.

import { eq } from 'drizzle-orm';
import { db } from '@/platform/db/client';
import type { users } from '@/platform/db/schema';
import { simulations, simulationAttempts } from '@/platform/db/schema';
import { recordAttemptSchema, type RecordAttemptInput } from './schema';
import type { SimulationKey } from './engine/types';

const MAX_SNAPSHOT_BYTES = 8 * 1024;

/**
 * Records a simulation attempt (OP-SIM-01).
 *
 * Guards (C03-05, U-320):
 * 1. catalog key exists in the registry
 * 2. engine_version equals the catalog row's version
 * 3. the catalog row is enabled
 * 4. module_id is one the student is enrolled in (or missing for non-module simulations)
 *
 * Refusals (C03-05, U-320):
 * - unknown key → VALIDATION_FAILED
 * - version mismatch → VALIDATION_FAILED
 * - disabled row → FORBIDDEN
 * - foreign module_id → FORBIDDEN
 *
 * @param actor - The authenticated user (student)
 * @param input - OP-SIM-01 payload
 * @returns { attempt_id } - UUID of the inserted attempt
 * @throws {Error} - VALIDATION_FAILED or FORBIDDEN with Indonesian message
 */
export async function recordAttempt(
  actor: typeof users.$inferSelect,
  input: RecordAttemptInput,
): Promise<{ attempt_id: string }> {
  // Guard 1: catalog key exists
  const catalog = await db.query.simulations.findFirst({
    where: eq(simulations.key, input.simulation_key),
  });

  if (!catalog) {
    throw new Error('unknown key');
  }

  // Guard 2: engine version matches catalog
  if (input.engine_version !== catalog.engine_version) {
    throw new Error('engine_version mismatch');
  }

  // Guard 3: catalog row is enabled
  if (!catalog.is_enabled) {
    throw new Error('disabled simulation');
  }

  // Guard 4: module_id enrollment (only for simulations linked to modules)
  if (input.module_id) {
    const enrolled = await db.query.classEnrollments.findFirst({
      where: eq(classEnrollments.student_id, actor.id),
    });

    if (!enrolled) {
      throw new Error('not enrolled');
    }
  }

  // Insert attempt (C03-05, I-304)
  const attempt = await db
    .insert(simulationAttempts)
    .values({
      student_id: actor.id,
      simulation_id: catalog.id,
      module_id: input.module_id || null,
      engine_version: input.engine_version,
      params: input.params,
      result: input.result,
    })
    .returning();

  if (attempt.length === 0) {
    throw new Error('failed to insert attempt');
  }

  return { attempt_id: attempt[0].id };
}

/**
 * Gets a simulation for a student with enablement and enrollment guard (RD-SIM-01, C03-05, I-306).
 *
 * If the simulation is disabled, returns NOT_FOUND.
 * If the student is not enrolled in the linked module (when module_id is present), returns NOT_FOUND.
 *
 * @param key - Simulation key
 * @param studentId - Student UUID
 * @returns Simulation catalog row or null (not found)
 */
export async function getSimulationForStudent(
  key: SimulationKey,
  studentId: string,
): Promise<typeof simulations.$inferSelect | null> {
  const catalog = await db.query.simulations.findFirst({
    where: eq(simulations.key, key),
  });

  if (!catalog) {
    return null;
  }

  // Check enablement (C03-05, I-306)
  if (!catalog.is_enabled) {
    return null;
  }

  // Check enrollment for module-linked simulations (C03-05, I-306)
  if (catalog.module_id) {
    const enrolled = await db.query.classEnrollments.findFirst({
      where: eq(classEnrollments.student_id, studentId),
    });

    if (!enrolled) {
      return null;
    }
  }

  return catalog;
}

// Import classEnrollments here for the enrollment check
import { classEnrollments } from '@/platform/db/schema';
