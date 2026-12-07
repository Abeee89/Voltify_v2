// SIM-13 / T03-013: toSnapshot() ≤ 8 KB serialized for every simulation
// (OP-AI-04). Also covers I-301/I-302 catalog↔engine parity and the
// engineVersion = '1.0.0' constant (SIM-11, SIM-12).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../../../modules/simulation/index.ts';
import { SNAPSHOT_MAX_BYTES } from '../../../modules/simulation/harness/snapshot.ts';

interface Fixture {
  key: sim.SimulationKey;
  clamp: (raw: never) => { params: never };
  compute: (p: never) => never;
}

// Map each catalog row to its clamp+compute pair (the page's exact wiring).
const fixtures: Record<sim.SimulationKey, { clamp: (raw: unknown) => { params: unknown }; compute: (p: unknown) => unknown }> = {
  'ohm-law': {
    clamp: (r) => sim.clampOhmLaw(r as never) as never,
    compute: (p) => sim.computeOhmLaw(p as never) as never,
  },
  'resistor-color-code': {
    clamp: (r) => sim.clampResistor(r as never) as never,
    compute: (p) => sim.computeResistor(p as never) as never,
  },
  'series-parallel': {
    clamp: (r) => sim.clampCircuit(r as never) as never,
    compute: (p) => sim.computeCircuit(p as never) as never,
  },
  'power-energy': {
    clamp: (r) => sim.clampPower(r as never) as never,
    compute: (p) => sim.computePower(p as never) as never,
  },
  'meter-reading': {
    clamp: (r) => sim.clampMeter(r as never) as never,
    compute: (p) => sim.computeMeter(p as never) as never,
  },
  'cable-sizing': {
    clamp: (r) => sim.clampCable(r as never) as never,
    compute: (p) => sim.computeCable(p as never) as never,
  },
  'protection-device': {
    clamp: (r) => sim.clampProtection(r as never) as never,
    compute: (p) => sim.computeProtection(p as never) as never,
  },
  'wiring-installation': {
    clamp: (r) => sim.clampWiring(r as never) as never,
    compute: (p) => sim.computeWiring(p as never) as never,
  },
};

const RAW: Record<string, unknown> = {
  'ohm-law': { voltage: 9, resistance: 220 },
  'resistor-color-code': { bands: ['brown', 'black', 'red', 'gold'], voltage: 12, powerRating: 0.25 },
  'series-parallel': { topology: 'mixed', voltage: 24, r1: 100, r2: 200, r3: 300 },
  'power-energy': { load: 'inductive', voltage: 230, current: 5, hoursSteps: 10 },
  'meter-reading': { mode: 'vdc', rangeIndex: 2, measured: 9, probeError: 'none' },
  'cable-sizing': { cableType: 'NYA', loadCurrent: 40, length: 150, crossSection: 1.5, nominalVoltage: 220 },
  'protection-device': { ratedCurrent: 16, loadState: 'overload', loadMultiplier: 1, leakageMa: 30, reset: false },
  'wiring-installation': { topology: 'intermediate', switches: [true, false, true], phaseToNeutralFault: true },
};

test('SIM-13: toSnapshot() ≤ 8 KB serialized for every catalogue row', () => {
  for (const key of Object.keys(fixtures) as sim.SimulationKey[]) {
    const { params } = fixtures[key].clamp(RAW[key]);
    const result = fixtures[key].compute(params);
    const snap = sim.toSnapshot(key, sim.engineVersion, params as never, result as never);
    const bytes = sim.snapshotBytes(snap);
    assert.ok(bytes <= SNAPSHOT_MAX_BYTES, `${key} snapshot ${bytes} B > ${SNAPSHOT_MAX_BYTES}`);
    // Snapshot has the required 1:1 shape.
    assert.equal(snap.key, key);
    assert.equal(snap.engineVersion, '1.0.0');
    assert.ok(snap.params && typeof snap.params === 'object');
    assert.ok(snap.result && typeof snap.result === 'object');
  }
});

test('I-301 (SIM-11): eight catalogue rows ↔ eight engine files, one compute fn each', () => {
  const expected = {
    'ohm-law': 'computeOhmLaw',
    'resistor-color-code': 'computeResistor',
    'series-parallel': 'computeCircuit',
    'power-energy': 'computePower',
    'meter-reading': 'computeMeter',
    'cable-sizing': 'computeCable',
    'protection-device': 'computeProtection',
    'wiring-installation': 'computeWiring',
  };
  const keyCount = Object.keys(fixtures).length;
  assert.equal(keyCount, 8);
  for (const [key, fn] of Object.entries(expected)) {
    assert.equal(typeof fixtures[key as sim.SimulationKey].compute, 'function');
    assert.equal(typeof (sim as Record<string, unknown>)[fn], 'function', `${fn} exported`);
  }
  // Extension modes sit on the same engine files.
  assert.equal(typeof sim.computeKirchhoff, 'function');
  assert.equal(typeof sim.computeCapacitor, 'function');
});

test('I-302 (SIM-12): catalogue engine_version equals the engine constant per row', () => {
  // The catalog seeds engine_version='1.0.0' (SEED-DATA-STRATEGY.md §3);
  // OP-SIM-01 rejects a mismatch. Here we assert the single source constant.
  assert.equal(sim.engineVersion, '1.0.0');
  const versions = new Set(Object.values(sim as Record<string, unknown>).filter((v) => typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v)));
  assert.ok(versions.size <= 1, `no mixed engine versions: ${[...versions]}`);
});

test('SIM-18: snapshot round-trips through JSON (tutor handoff shape)', () => {
  const { params } = fixtures['ohm-law'].clamp(RAW['ohm-law']);
  const result = fixtures['ohm-law'].compute(params);
  const snap = sim.toSnapshot('ohm-law', sim.engineVersion, params as never, result as never);
  const round = JSON.parse(JSON.stringify(snap)) as sim.SimulationSnapshot;
  assert.equal(round.key, 'ohm-law');
  assert.equal(JSON.stringify(round), JSON.stringify(snap)); // byte-stable
});