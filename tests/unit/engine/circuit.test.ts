// U-304/U-305: computeCircuit and computeKirchhoff fixtures
// (SIMULATION-VALIDATION.md §4.2, §4.8). KCL/KVL residuals ≤ 1e-9 A/V.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCircuit, computeKirchhoff } from '../../../modules/simulation/engine/circuit.ts';
import { EngineDomainError, RESIDUAL_EPS } from '../../../modules/simulation/engine/types.ts';

test('U-304 §4.2 Series: V=12, 100+200+300 → R_eq=600, I=20 mA, V=2/4/6 V', () => {
  const r = computeCircuit({ topology: 'series', voltage: 12, r1: 100, r2: 200, r3: 300 });
  assert.equal(r.req, 600);
  assert.equal(r.totalCurrent, 0.02);
  assert.deepEqual(r.branchVoltages, [2, 4, 6]);
});

test('U-304 §4.2 Parallel: V=12, 100‖200‖400 → R_eq=57.14, branches 120/60/30 mA', () => {
  const r = computeCircuit({ topology: 'parallel', voltage: 12, r1: 100, r2: 200, r3: 400 });
  assert.ok(Math.abs(r.req - 57.1428) < 1e-3);
  assert.deepEqual(
    r.branchCurrents.map((i) => Math.round(i * 1000)),
    [120, 60, 30],
  );
});

test('U-304 §4.2 Mixed: (R1‖R2)+R3 gives KCL/KVL residuals ≤ 1e-9', () => {
  const r = computeCircuit({ topology: 'mixed', voltage: 24, r1: 100, r2: 200, r3: 300 });
  assert.ok(r.kclResidual <= RESIDUAL_EPS);
  assert.ok(r.kvlResidual <= RESIDUAL_EPS);
});

test('U-304 KCL/KVL residuals ≤ RESIDUAL_EPS', () => {
  for (const topology of ['series', 'parallel', 'mixed'] as const) {
    const r = computeCircuit({ topology, voltage: 24, r1: 120, r2: 470, r3: 3300 });
    assert.ok(r.kclResidual <= RESIDUAL_EPS, `${topology} KCL ${r.kclResidual}`);
    assert.ok(r.kvlResidual <= RESIDUAL_EPS, `${topology} KVL ${r.kvlResidual}`);
  }
});

test('U-304 Domain: R=0 in a parallel branch → EngineDomainError (clamp upstream)', () => {
  assert.throws(() => computeCircuit({ topology: 'parallel', voltage: 12, r1: 0, r2: 200, r3: 400 }), EngineDomainError);
});

test('U-305 §4.8 Two-loop: V1=12, V2=6, R=100³ → residuals ≤ 1e-9', () => {
  const r = computeKirchhoff({ v1: 12, v2: 6, r1: 100, r2: 100, r3: 100 });
  // I1 = 0.1 A, I2 = 0.08 A (mesh equations: 200·I1 − 100·I2 = 12; −100·I1 + 200·I2 = 6)
  assert.ok(Math.abs(r.currents[0] - 0.1) < 1e-9);
  assert.ok(Math.abs(r.currents[1] - 0.08) < 1e-9);
  assert.ok(r.kvlResiduals[0] <= RESIDUAL_EPS);
  assert.ok(r.kvlResiduals[1] <= RESIDUAL_EPS);
  assert.ok(r.kclResidual <= RESIDUAL_EPS);
});

test('U-305 §4.8 Symmetry: V1=V2, equal resistors → no circulating current', () => {
  const r = computeKirchhoff({ v1: 12, v2: 12, r1: 100, r2: 100, r3: 100 });
  assert.equal(r.middleCurrent, 0);
  assert.equal(r.currents[0], r.currents[1]);
});

test('U-305 Determinism: same inputs twice → identical branch currents', () => {
  const a = computeKirchhoff({ v1: 12, v2: 6, r1: 100, r2: 100, r3: 100 });
  const b = computeKirchhoff({ v1: 12, v2: 6, r1: 100, r2: 100, r3: 100 });
  assert.equal(JSON.stringify(a.currents), JSON.stringify(b.currents));
});

test('U-305 Domain: V below 1 or R below 10 throws', () => {
  assert.throws(() => computeKirchhoff({ v1: 0, v2: 6, r1: 100, r2: 100, r3: 100 }), EngineDomainError);
  assert.throws(() => computeKirchhoff({ v1: 12, v2: 6, r1: 5, r2: 100, r3: 100 }), EngineDomainError);
});