// U-308: computeMeter fixtures (SIMULATION-VALIDATION.md §4.4): mode/range,
// overload range-valid flag, probe-error fuse flag.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeMeter } from '../../../modules/simulation/engine/meter.ts';
import { EngineDomainError, type MeterMode } from '../../../modules/simulation/engine/types.ts';

test('U-308 §4.4 Correct mode: V DC, 9 V → reading 9.00 V', () => {
  const r = computeMeter({ mode: 'vdc', rangeIndex: 2, measured: 9, probeError: 'none' });
  assert.equal(r.reading, 9);
  assert.equal(r.rangeValid, true);
  assert.equal(r.range, '20 V');
});

test('U-308 §4.4 Range overload: 250 V measured in the 200 mV range → not valid, no reading', () => {
  const r = computeMeter({ mode: 'vdc', rangeIndex: 0, measured: 250, probeError: 'none' });
  assert.equal(r.reading, null);
  assert.equal(r.rangeValid, false);
  assert.equal(r.overloaded, true);
});

test('U-308 §4.4 Probe error: voltage measured in Ω mode → fuse flag, reading suppressed', () => {
  const r = computeMeter({ mode: 'ohm', rangeIndex: 0, measured: 9, probeError: 'voltage_in_ohm' });
  assert.equal(r.fuseBlown, true);
  assert.equal(r.reading, null);
});

test('U-308 §4.4 Probe error: current measured in parallel → same fuse failure', () => {
  const r = computeMeter({ mode: 'ma', rangeIndex: 3, measured: 0.05, probeError: 'current_in_parallel' });
  assert.equal(r.fuseBlown, true);
  assert.equal(r.reading, null);
});

test('U-308 §4.4 Safe mode: probe error in safe mode still models the fuse', () => {
  // FR-SIM-008: measuring voltage in Ω mode produces the meter-fuse failure.
  // Safe-mode gating is a rendering concern (SIMULATION-UI-STANDARD.md §5)
  // — the engine always models the fuse; the UI hides the overlay in Mode aman.
  const r = computeMeter({ mode: 'ohm', rangeIndex: 0, measured: 9, probeError: 'voltage_in_ohm' });
  assert.equal(r.fuseBlown, true);
  assert.equal(r.reading, null);
});

test('U-308 milliampere mode reads sub-ampere currents', () => {
  const r = computeMeter({ mode: 'ma', rangeIndex: 3, measured: 0.05, probeError: 'none' });
  assert.equal(r.reading, 0.05);
  assert.equal(r.range, '200 mA');
});

test('U-308 Domain: invalid mode throws', () => {
  assert.throws(() => computeMeter({ mode: 'watts' as MeterMode, rangeIndex: 0, measured: 9, probeError: 'none' }), EngineDomainError);
});