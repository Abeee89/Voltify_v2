// U-307: computeCable fixtures (SIMULATION-VALIDATION.md §4.6): ΔV%,
// I_b ≤ I_n ≤ I_z verdict, unsafe flag with the violated inequality named.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCable } from '../../../modules/simulation/engine/cable.ts';
import { EngineDomainError } from '../../../modules/simulation/engine/types.ts';

test('U-307 §4.6 Safe combo: 10 A, NYA 2.5 mm², 20 m, 220 V → ΔV% within 5 %, safe', () => {
  const r = computeCable({ cableType: 'NYA', loadCurrent: 10, length: 20, crossSection: 2.5, nominalVoltage: 220 });
  // ΔV = 2·20·10 / (56·2.5) = 400/140 = 2.857 V → ΔV% = 1.30 %
  assert.ok(Math.abs(r.voltageDrop - 2.857142857) < 1e-6);
  assert.ok(Math.abs(r.voltageDropPercent - 1.2987) < 1e-3);
  assert.equal(r.verdict, 'safe');
  assert.equal(r.violatedRule, 'none');
});

test('U-307 §4.6 Ampacity fail: 40 A, NYA 1.5 mm² → I_b > I_z → unsafe', () => {
  const r = computeCable({ cableType: 'NYA', loadCurrent: 40, length: 20, crossSection: 1.5, nominalVoltage: 220 });
  assert.equal(r.iz, 18);
  assert.equal(r.verdict, 'unsafe');
  assert.equal(r.violatedRule, 'ib_gt_in');
  assert.equal(r.overheated, true);
});

test('U-307 §4.6 Voltage-drop fail: 10 A, NYA 1.5 mm², 150 m → ΔV% > 5 % → unsafe', () => {
  const r = computeCable({ cableType: 'NYA', loadCurrent: 10, length: 150, crossSection: 1.5, nominalVoltage: 220 });
  // ΔV = 2·150·10 / (56·1.5) = 3000/84 = 35.71 V → ΔV% = 16.23 %
  assert.ok(Math.abs(r.voltageDropPercent - 16.2337) < 1e-3);
  assert.equal(r.verdict, 'unsafe');
  assert.equal(r.violatedRule, 'dv_over');
});

test('U-307 Rule verdict: I_b ≤ I_n ≤ I_z reported for the safe combination', () => {
  const r = computeCable({ cableType: 'NYA', loadCurrent: 10, length: 20, crossSection: 2.5, nominalVoltage: 220 });
  assert.ok(r.iz >= 10); // 26 ≥ I_b
  assert.equal(r.verdict, 'safe');
});
test('U-307 380 V power installation uses the 4 % limit', () => {
  const r = computeCable({ cableType: 'NYM', loadCurrent: 20, length: 100, crossSection: 10, nominalVoltage: 380 });
  // ΔV = 2·100·20/(56·10) = 7.14 V → 1.88 % < 4 % → safe
  assert.equal(r.verdict, 'safe');
  const heavy = computeCable({ cableType: 'NYM', loadCurrent: 30, length: 200, crossSection: 10, nominalVoltage: 380 });
  // ΔV = 2·200·30/560 = 21.43 V → 5.64 % > 4 % → unsafe (power limit)
  assert.equal(heavy.verdict, 'unsafe');
  assert.equal(heavy.violatedRule, 'dv_over');
});

test('U-307 Domain: unknown section or voltage throws', () => {
  assert.throws(
    () => computeCable({ cableType: 'NYA', loadCurrent: 10, length: 20, crossSection: 3, nominalVoltage: 220 }),
    EngineDomainError,
  );
  assert.throws(
    () => computeCable({ cableType: 'NYA', loadCurrent: 0.5, length: 20, crossSection: 2.5, nominalVoltage: 220 }),
    EngineDomainError,
  );
});