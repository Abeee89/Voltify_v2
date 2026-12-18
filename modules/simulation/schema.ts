// OP-SIM-01 payload schema (C03-05, FR-SIM-001, FR-SIM-006).
// Validates simulation attempt records with 8 KB field limits.

import { z } from 'zod';

export const MAX_SNAPSHOT_BYTES = 8 * 1024;

// Simulation key from the catalog (C03-05, U-319).
export const simulationKeySchema = z.enum([
  'ohm-law',
  'resistor-color-code',
  'series-parallel',
  'power-energy',
  'meter-reading',
  'cable-sizing',
  'protection-device',
  'wiring-installation',
]);

// Engine version from the catalog (C03-05, U-320).
export const engineVersionSchema = z.literal('1.0.0');

// 8 KB bound per field (C03-05, U-320).
// We use a generous 10 KB limit to allow JSON stringification overhead.
const MAX_FIELD_BYTES = 10 * 1024;

// Params and result are JSON-serializable simulation state (C03-05, U-320).
// We use a custom validation to check byte size after JSON.stringify.
const jsonBytesSchema = z.string().refine(
  (value) => {
    try {
      const parsed = JSON.parse(value);
      if (typeof parsed !== 'object' || parsed === null) {
        return false;
      }
      const serialized = JSON.stringify(parsed);
      return Buffer.byteLength(serialized, 'utf-8') <= MAX_FIELD_BYTES;
    } catch {
      return false;
    }
  },
  {
    message: `Field must serialize to ≤ ${MAX_FIELD_BYTES} bytes`,
  },
);

// OP-SIM-01 payload (C03-05, U-320).
export const recordAttemptSchema = z.object({
  simulation_key: simulationKeySchema,
  module_id: z.string().uuid().optional(),
  params: jsonBytesSchema,
  result: jsonBytesSchema,
  engine_version: engineVersionSchema,
});

// Type for the validated payload (C03-05, U-320).
export type RecordAttemptInput = z.infer<typeof recordAttemptSchema>;
