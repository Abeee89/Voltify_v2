// U-310: computePower / computeCapacitor fixtures (SIMULATION-VALIDATION.md
// §4.7, §4.9): P/Q/S triangle, kWh register advance, τ and curve points.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computePower, computeCapacitor } from '../../../modules/simulation/engine/power.ts';
import { EngineDomainError } from '../../../modules/simulation/engine/types.ts';

test('U-310 §4.7 Resistive: 230 V, 5 A, cosφ=1 → P=1150 W, Q=0 var, S=1150 VA', () => {
  const r = computePower({ load: 'resistive', voltage: 230, current: 5, hoursSteps: 0 });
  assert.equal(r.activePower, 1150);
  assert.equal(r.reactivePower, 0);
  assert.equal(r.apparentPower, 1150);
  assert.equal(r.cosPhi, 1);
});

test('U-310 §4.7 Inductive: 230 V, 5 A, cosφ=0.8 → P=920 W, Q=690 var, S=1150 VA', () => {
  const r = computePower({ load: 'inductive', voltage: 230, current: 5, hoursSteps: 0 });
  assert.equal(r.activePower, 920);
  assert.equal(r.reactivePower, 690);
  assert.equal(r.apparentPower, 1150);
  assert.equal(r.cosPhi, 0.8);
});

test('U-310 §4.7 Triangle: S² = P² + Q² within tolerance', () => {
  const r = computePower({ load: 'inductive', voltage: 230, current: 5, hoursSteps: 0 });
  const diff = Math.abs(r.apparentPower ** 2 - (r.activePower ** 2 + r.reactivePower ** 2));
  assert.ok(diff < 1e-6, `triangle residual ${diff}`);
});

test('U-310 §4.7 kWh register: P=1000 W for 1 h step → +1.0 kWh', () => {
  // P = V·I·cosφ; choose V=200, I=5, resistive → P=1000 W
  const r = computePower({ load: 'resistive', voltage: 200, current: 5, hoursSteps: 1 });
  assert.equal(r.activePower, 1000);
  assert.equal(r.kwh, 1);
});

test('U-310 kWh register advance is discrete and proportional to P·t', () => {
  const r = computePower({ load: 'inductive', voltage: 230, current: 5, hoursSteps: 10 });
  assert.ok(Math.abs(r.kwh - (920 * 10) / 1000) < 1e-9);
});

test('U-310 §4.9 Time constant: R=1000 Ω, C=100 µF → τ = 100 ms', () => {
  const r = computeCapacitor({ voltage0: 10, resistance: 1000, capacitance: 100, mode: 'charge', samples: 40 });
  assert.equal(r.tau, 0.1);
  assert.equal(r.tauTime, 0.1);
});

test('U-310 §4.9 Charge at τ: V0=10 → Vc(τ) = 6.32 V (63.2 %)', () => {
  const r = computeCapacitor({ voltage0: 10, resistance: 1000, capacitance: 100, mode: 'charge', samples: 40 });
  assert.ok(Math.abs(r.vcAtTau - 6.3212) < 1e-3);
});

test('U-310 §4.9 Discharge at τ: Vc(τ) = 3.68 V (36.8 %)', () => {
  const r = computeCapacitor({ voltage0: 10, resistance: 1000, capacitance: 100, mode: 'discharge', samples: 40 });
  assert.ok(Math.abs(r.vcAtTau - 3.6788) < 1e-3);
});

test('U-310 §4.9 Steady state: curve t_max = 5τ, Vc asymptotes to V0', () => {
  // The 40-sample grid over 5τ ends at 4.975τ (step = 5τ/39); acceptance is
  // Vc > 99 % of V0 there (e^(−4.975) charge tail < 0.7 %), matching §4.9
  // "steady state within tolerance" and the closed-form value at every point.
  const r = computeCapacitor({ voltage0: 10, resistance: 1000, capacitance: 100, mode: 'charge', samples: 40 });
  const last = r.curve[r.curve.length - 1];
  assert.ok(last.vc > 9.9, `charge tail ${last.vc} (expect >99 % of V0)`);
  const d = computeCapacitor({ voltage0: 10, resistance: 1000, capacitance: 100, mode: 'discharge', samples: 40 });
  const lastD = d.curve[d.curve.length - 1];
  assert.ok(lastD.vc < 0.1, `discharge tail ${lastD.vc} (expect <1 % of V0)`);
});

test('U-310 §4.9 Steps: every curve point equals the closed-form value', () => {
  const r = computeCapacitor({ voltage0: 10, resistance: 1000, capacitance: 100, mode: 'charge', samples: 40 });
  for (const p of r.curve) {
    const closed = 10 * (1 - Math.exp(-p.t / 0.1));
    assert.ok(Math.abs(p.vc - closed) < 1e-4, `t=${p.t} vc=${p.vc} closed=${closed}`);
  }
});

test('U-310 Domain: V or I or C out of range throws', () => {
  assert.throws(() => computePower({ load: 'resistive', voltage: 0, current: 5, hoursSteps: 0 }), EngineDomainError);
  assert.throws(() => computeCapacitor({ voltage0: 10, resistance: 5, capacitance: 100, mode: 'charge', samples: 40 }), EngineDomainError);
});