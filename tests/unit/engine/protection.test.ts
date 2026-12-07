// U-306: computeProtection fixtures (SIMULATION-VALIDATION.md §4.5):
// thermal delay table, magnetic at 5·I_n, ELCB at 30 mA threshold.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeProtection } from '../../../modules/simulation/engine/protection.ts';
import { EngineDomainError } from '../../../modules/simulation/engine/types.ts';

test('U-306 Thermal trip: overload 2.5·I_n → thermal trip with bimetal delay', () => {
  const r = computeProtection({ ratedCurrent: 16, loadState: 'overload', loadMultiplier: 1, leakageMa: 0, reset: false });
  assert.equal(r.tripState, 'tripped');
  assert.equal(r.tripType, 'thermal');
  assert.ok(r.tripDelay > 0);
});

test('U-306 Magnetic trip: I ≥ 5·I_n → instant trip', () => {
  const r = computeProtection({ ratedCurrent: 16, loadState: 'short', loadMultiplier: 1, leakageMa: 0, reset: false });
  assert.equal(r.tripState, 'tripped');
  assert.equal(r.tripType, 'magnetic');
  assert.equal(r.tripDelay, 0);
});

test('U-306 ELCB: leakage ≥ 30 mA → ELCB trip regardless of load', () => {
  const r = computeProtection({ ratedCurrent: 16, loadState: 'normal', loadMultiplier: 1, leakageMa: 30, reset: false });
  assert.equal(r.tripState, 'tripped');
  assert.equal(r.tripType, 'elcb');
});

test('U-306 ELCB below: leakage 20 mA → no trip', () => {
  const r = computeProtection({ ratedCurrent: 16, loadState: 'normal', loadMultiplier: 1, leakageMa: 20, reset: false });
  assert.equal(r.tripState, 'closed');
  assert.equal(r.tripType, 'none');
});

test('U-306 Reset: tripped then reset → closed', () => {
  const tripped = computeProtection({ ratedCurrent: 16, loadState: 'short', loadMultiplier: 1, leakageMa: 0, reset: false });
  assert.equal(tripped.tripState, 'tripped');
  const reset = computeProtection({ ratedCurrent: 16, loadState: 'off', loadMultiplier: 0, leakageMa: 0, reset: true });
  assert.equal(reset.tripState, 'closed');
});

test('U-306 Delay monotonic: higher overload → shorter delay (curve table)', () => {
  const at2 = computeProtection({ ratedCurrent: 16, loadState: 'normal', loadMultiplier: 2, leakageMa: 0, reset: false });
  const at4 = computeProtection({ ratedCurrent: 16, loadState: 'normal', loadMultiplier: 4, leakageMa: 0, reset: false });
  assert.equal(at2.tripType, 'thermal');
  assert.equal(at4.tripType, 'thermal');
  assert.ok(at4.tripDelay < at2.tripDelay, `${at4.tripDelay} < ${at2.tripDelay}`);
});

test('U-306 Domain: non-standard rating throws', () => {
  assert.throws(
    () => computeProtection({ ratedCurrent: 13, loadState: 'normal', loadMultiplier: 1, leakageMa: 0, reset: false }),
    EngineDomainError,
  );
});