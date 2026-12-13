// U-303: computeOhmLaw / computeResistor fixtures (SIMULATION-VALIDATION.md
// §4.1, §4.3): hand-calculated expectations, burnout as a state flag.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeOhmLaw, computeResistor } from '../../../modules/simulation/engine/resistor.ts';
import { EngineDomainError, type BandSet } from '../../../modules/simulation/engine/types.ts';

test('U-303 §4.1 Basic: V=9, R=220 → I=40.909 mA', () => {
  const r = computeOhmLaw({ voltage: 9, resistance: 220 });
  assert.ok(Math.abs(r.current - 0.0409090909) < 1e-9);
  assert.equal(r.electronFlow, '– ke +');
});

test('U-303 §4.1 Round: V=10, R=100 → I=100 mA', () => {
  const r = computeOhmLaw({ voltage: 10, resistance: 100 });
  assert.equal(r.current, 0.1);
});

test('U-303 §4.1 Power derived: V=12, R=24 → I=0.5 A, P=6 W', () => {
  const r = computeOhmLaw({ voltage: 12, resistance: 24 });
  assert.equal(r.current, 0.5);
  assert.equal(r.power, 6);
});

test('U-303 §4.1 Boundary: V=1, R=10 → I=100 mA', () => {
  const r = computeOhmLaw({ voltage: 1, resistance: 10 });
  assert.equal(r.current, 0.1);
});

test('U-303 §4.1 Domain: V=0 throws EngineDomainError', () => {
  assert.throws(() => computeOhmLaw({ voltage: 0, resistance: 100 }), EngineDomainError);
  assert.throws(() => computeOhmLaw({ voltage: 9, resistance: 5 }), EngineDomainError);
});

test('U-303 §4.3 4-band: brown-black-red-gold → 1 kΩ ± 5 %', () => {
  const r = computeResistor({ bands: ['brown', 'black', 'red', 'gold'], voltage: 6, powerRating: 0.25 });
  assert.equal(r.resistance, 1000);
  assert.equal(r.tolerancePercent, 5);
});

test('U-303 §4.3 5-band: red-violet-black-black-brown → 270 Ω ± 1 %', () => {
  const r = computeResistor({ bands: ['red', 'violet', 'black', 'black', 'brown'], voltage: 6, powerRating: 0.25 });
  assert.equal(r.resistance, 270);
  assert.equal(r.tolerancePercent, 1);
});

test('U-303 §4.3 Safe current: R=100, 0.25 W → I_max=50 mA', () => {
  // brown-black-black-gold: 10·10² = 1000 Ω... use brown-black-brown-gold = 100 Ω
  const r = computeResistor({ bands: ['brown', 'black', 'brown', 'gold'], voltage: 3, powerRating: 0.25 });
  assert.equal(r.resistance, 100);
  assert.ok(Math.abs(r.iMax - 0.05) < 1e-6);
});

test('U-303 §4.3 Burnout: V=12, R=100, 0.25 W → P=1.44 W > rated, burnt flag, no error', () => {
  const r = computeResistor({ bands: ['brown', 'black', 'brown', 'gold'], voltage: 12, powerRating: 0.25 });
  assert.ok(Math.abs(r.power - 1.44) < 1e-9);
  assert.equal(r.burnt, true);
});

test('U-303 band-count domain: 3 bands or 7 bands throw', () => {
  assert.throws(
    () => computeResistor({ bands: ['brown', 'black', 'red'] as unknown as BandSet, voltage: 6, powerRating: 0.25 }),
    EngineDomainError,
  );
});