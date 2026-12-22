/*
 * Simulation snapshot acceptance (`FR-SIM-007`, `FR-AI-008`, M07 C07-01 / T07-005,
 * `IMPLEMENTATION-PLAN.md` decision 12).
 *
 * `acceptSnapshot` is the only path by which a client payload becomes a `SimulationSnapshot`. It
 * imports the leaf `modules/simulation/index.ts` (the single direct module import of M07,
 * decision 6) for the key vocabulary, the byte cap, the canonical size and the engine version, and
 * it never recomputes or second-guesses the engine (`SIMULATION-ARCHITECTURE.md` §8).
 *
 * The rebuild is structural: plain objects and arrays only, at most three levels deep, finite
 * primitives, strings ≤ 200 characters and ≤ 40 keys per object. Anything else is rejected with a
 * machine reason — never truncated and forwarded.
 */

import {
  BOUNDARIES,
  SNAPSHOT_MAX_BYTES,
  engineVersion,
  snapshotBytes,
  type SimulationKey,
  type SimulationSnapshot,
} from '@/modules/simulation';

/** Structural sanitiser bounds (decision 12). */
export const SNAPSHOT_LIMITS = {
  depth: 3,
  stringLength: 200,
  keysPerObject: 40,
} as const;

export type SnapshotRejection =
  | 'snapshot_shape_invalid'
  | 'snapshot_key_unknown'
  | 'snapshot_value_invalid'
  | 'snapshot_too_deep'
  | 'snapshot_too_large'
  | 'snapshot_engine_version_mismatch';

export type SnapshotAcceptance =
  | { readonly ok: true; readonly value: SimulationSnapshot }
  | { readonly ok: false; readonly reason: SnapshotRejection };

const SIMULATION_KEYS = Object.keys(BOUNDARIES) as readonly SimulationKey[];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

type Rebuild = { readonly ok: true; readonly value: unknown } | { readonly ok: false };

/** Rebuilds a payload from finite primitives, plain objects and arrays within the bounds. */
function rebuild(value: unknown, depth: number): Rebuild {
  if (typeof value === 'string') {
    return value.length <= SNAPSHOT_LIMITS.stringLength
      ? { ok: true, value }
      : { ok: false };
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? { ok: true, value } : { ok: false };
  }
  if (typeof value === 'boolean') return { ok: true, value };
  if (value === null) return { ok: true, value };
  if (depth > SNAPSHOT_LIMITS.depth) return { ok: false };

  if (Array.isArray(value)) {
    const items: unknown[] = [];
    for (const entry of value) {
      const rebuilt = rebuild(entry, depth + 1);
      if (!rebuilt.ok) return { ok: false };
      items.push(rebuilt.value);
    }
    return { ok: true, value: items };
  }

  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length > SNAPSHOT_LIMITS.keysPerObject) return { ok: false };
    const out: Record<string, unknown> = {};
    for (const key of keys) {
      const rebuilt = rebuild(value[key], depth + 1);
      if (!rebuilt.ok) return { ok: false };
      out[key] = rebuilt.value;
    }
    return { ok: true, value: out };
  }

  return { ok: false };
}

/**
 * Accepts a client simulation payload or returns the machine reason it was refused. The `key` must
 * be one the engine publishes, an optional `engineVersion` must equal the exported one, and the
 * canonical size of the accepted snapshot must stay within `SNAPSHOT_MAX_BYTES`.
 */
export function acceptSnapshot(raw: unknown): SnapshotAcceptance {
  if (!isPlainObject(raw)) return { ok: false, reason: 'snapshot_shape_invalid' };

  const key = raw.key;
  if (typeof key !== 'string' || !SIMULATION_KEYS.includes(key as SimulationKey)) {
    return { ok: false, reason: 'snapshot_key_unknown' };
  }

  const suppliedVersion = raw.engineVersion;
  if (suppliedVersion !== undefined && suppliedVersion !== engineVersion) {
    return { ok: false, reason: 'snapshot_engine_version_mismatch' };
  }

  const params = rebuild(raw.params, 1);
  const result = rebuild(raw.result, 1);
  if (!params.ok || !result.ok) return { ok: false, reason: 'snapshot_value_invalid' };
  if (!isPlainObject(params.value) || !isPlainObject(result.value)) {
    return { ok: false, reason: 'snapshot_shape_invalid' };
  }

  const snapshot: SimulationSnapshot = {
    key: key as SimulationKey,
    engineVersion,
    params: params.value,
    result: result.value,
  };

  if (snapshotBytes(snapshot) > SNAPSHOT_MAX_BYTES) {
    return { ok: false, reason: 'snapshot_too_large' };
  }

  return { ok: true, value: snapshot };
}

/** The keys the engine publishes, exported so a test can assert membership without importing it. */
export const SIMULATION_KEY_VOCABULARY: readonly string[] = SIMULATION_KEYS;
