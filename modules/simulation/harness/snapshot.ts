// Snapshot serialization for the tutor handoff (C03-03, T03-013, FR-SIM-007).
// Serializes current input + output for every simulation; the serialized form
// is deterministic (stable key order) and ≤ 8 KB (OP-AI-04).
//
// Pure module: no React, no DB, no AI, no fetch.

import type { SimulationInput, SimulationKey, SimulationResult } from '../engine/types.ts';

/** Byte size limit enforced by OP-AI-04 (SIMULATION-ARCHITECTURE.md §6). */
export const SNAPSHOT_MAX_BYTES = 8 * 1024;

export interface SimulationSnapshot {
  key: SimulationKey;
  engineVersion: string;
  params: Record<string, unknown>;
  result: Record<string, unknown>;
}

/**
 * Serialize parameters in stable key order. The page passes engineVersion;
 * the snapshot itself stays byte-deterministic for identical input.
 */
export function toSnapshot(
  key: SimulationKey,
  engineVersion: string,
  params: SimulationInput,
  result: SimulationResult,
): SimulationSnapshot {
  const snapshot: SimulationSnapshot = {
    key,
    engineVersion,
    params: stableValue(params),
    result: stableValue(result),
  };
  return snapshot;
}

/** Serialized size in bytes (UTF-8). */
export function snapshotBytes(snapshot: SimulationSnapshot): number {
  return new TextEncoder().encode(JSON.stringify(snapshot)).length;
}

const stableValue = (v: unknown): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  if (Array.isArray(v)) {
    return v.map((x) => (isPlainObject(x) ? stableValue(x) : x)) as never;
  }
  if (isPlainObject(v)) {
    for (const key of Object.keys(v as Record<string, unknown>).sort()) {
      const x = (v as Record<string, unknown>)[key];
      out[key] = Array.isArray(x)
        ? x.map((e) => (isPlainObject(e) ? stableValue(e) : e))
        : isPlainObject(x)
          ? stableValue(x)
          : x;
    }
    return out;
  }
  return out;
};

const isPlainObject = (v: unknown): boolean =>
  typeof v === 'object' && v !== null && !Array.isArray(v);