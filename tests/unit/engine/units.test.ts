// U-301: units.ts SI-prefix selection and Indonesian display formatting.
// Deterministic: the same value renders identically everywhere.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatQuantity,
  formatNumber,
  formatKwh,
  formatPercent,
  prefixSymbol,
} from '../../../modules/simulation/engine/units.ts';

test('U-301: format(0.040909, current) = 40,9 mA (validation §4.1 Basic)', () => {
  assert.equal(formatQuantity(0.040909, 'current'), '40,9 mA');
});

test('U-301: SI-prefix selection is deterministic per tier', () => {
  assert.equal(formatQuantity(9, 'voltage'), '9 V');
  assert.equal(formatQuantity(1500, 'voltage'), '1,5 kV');
  assert.equal(formatQuantity(0.5, 'current'), '500 mA');
  assert.equal(formatQuantity(0.0005, 'current'), '500 µA');
  assert.equal(formatQuantity(1000, 'resistance'), '1 kΩ');
  assert.equal(formatQuantity(0.25, 'power'), '250 mW');
});

test('U-301: identical value renders identically (determinism)', () => {
  const a = formatQuantity(0.04090909090909091, 'current');
  const b = formatQuantity(0.04090909090909091, 'current');
  assert.equal(a, b);
  assert.equal(a, '40,9 mA');
});

test('U-301: Indonesian decimal comma, no trailing zeros', () => {
  assert.equal(formatNumber(6), '6');
  assert.equal(formatNumber(0.5), '0,5');
  assert.equal(formatNumber(1.2300), '1,23');
});

test('U-301: energy/time/capacitance display', () => {
  assert.equal(formatKwh(1.15), '1,150 kWh');
  assert.equal(formatPercent(1.301), '1,3 %');
  assert.equal(prefixSymbol('time', 0.05), 'ms');
  assert.equal(prefixSymbol('capacitance', 0.0001), 'µF');
  assert.equal(prefixSymbol('capacitance', 0.0000001), 'nF'); // 100 nF
  assert.equal(formatQuantity(0.0001, 'capacitance'), '100 µF');
});

test('U-301: non-finite values format as em dash, never NaN', () => {
  assert.equal(formatQuantity(NaN, 'current'), '—');
  assert.equal(formatQuantity(Infinity, 'voltage'), '—');
  assert.equal(formatKwh(NaN), '—');
});