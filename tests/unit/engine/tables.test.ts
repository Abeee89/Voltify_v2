// U-302 + table integrity: IEC 60062 colour bands and PUIL ampacity,
// row-verified against the encoded tables (SIMULATION-ENGINE.md §3,
// SIMULATION-VALIDATION.md §3). PUIL rows keep the BLK-001 marker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  IEC_DIGITS,
  IEC_MULTIPLIER,
  IEC_TOLERANCE,
  IEC_TEMPCO,
  PUIL_KHA,
  CABLE_SECTIONS,
  GAMMA_COPPER,
  VOLTAGE_DROP_LIMIT,
  MAGNETIC_TRIP_MULTIPLE,
  ELCB_THRESHOLD_MA,
  THERMAL_CURVE,
  MCB_RATINGS,
} from '../../../modules/simulation/engine/tables.ts';
import type { BandColor } from '../../../modules/simulation/engine/types.ts';

test('U-302: IEC 60062 digits 0-9 verbatim', () => {
  const digits = { black: 0, brown: 1, red: 2, orange: 3, yellow: 4, green: 5, blue: 6, violet: 7, grey: 8, white: 9 };
  for (const [color, d] of Object.entries(digits) as [BandColor, number][]) assert.equal(IEC_DIGITS[color], d);
});

test('U-302: IEC multiplier rows verbatim', () => {
  const mult = {
    black: 1, brown: 10, red: 100, orange: 1e3, yellow: 1e4,
    green: 1e5, blue: 1e6, violet: 1e7, grey: 1e8, white: 1e9,
    gold: 0.1, silver: 0.01,
  };
  for (const [color, m] of Object.entries(mult) as [BandColor, number][]) assert.equal(IEC_MULTIPLIER[color], m);
  // Digit colours (black..white) have no numeric multiplier conflict: the
  // multiplier on a digit ring is the power of ten, distinct from the digit.
  assert.equal(IEC_MULTIPLIER.black, 1);
  assert.equal(IEC_MULTIPLIER.gold, 0.1);
  assert.equal(IEC_MULTIPLIER.silver, 0.01);
});

test('U-302: IEC tolerance bands ±1/±2/±5/±10/±20 % (20 % = no ring)', () => {
  assert.equal(IEC_TOLERANCE.brown, 1);
  assert.equal(IEC_TOLERANCE.red, 2);
  assert.equal(IEC_TOLERANCE.gold, 5);
  assert.equal(IEC_TOLERANCE.silver, 10);
  for (const c of ['black', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white', 'none'] as BandColor[]) {
    assert.equal(IEC_TOLERANCE[c], null, `${c} is not a tolerance ring`);
  }
});

test('U-302: 6-band temp coefficient rings present', () => {
  assert.equal(IEC_TEMPCO.brown, 100);
  assert.equal(IEC_TEMPCO.red, 50);
  assert.equal(IEC_TEMPCO.blue, 10);
  assert.equal(IEC_TEMPCO.gold, null);
});

test('U-302: PUIL KHA rows for NYA/NYM/NYY 1.5-16 mm² at 30 °C, verbatim', () => {
  const kha = { 1.5: 18, 2.5: 26, 4: 34, 6: 44, 10: 61, 16: 82 };
  for (const [section, iz] of Object.entries(kha)) {
    assert.equal(PUIL_KHA.NYA[Number(section)], iz);
    assert.equal(PUIL_KHA.NYM[Number(section)], iz);
    assert.equal(PUIL_KHA.NYY[Number(section)], iz);
  }
  assert.deepEqual(CABLE_SECTIONS, [1.5, 2.5, 4, 6, 10, 16]);
});

test('U-302: PUIL voltage-drop limits 5 % lighting / 4 % power; conductivity', () => {
  assert.equal(VOLTAGE_DROP_LIMIT.lighting, 5);
  assert.equal(VOLTAGE_DROP_LIMIT.power, 4);
  assert.equal(GAMMA_COPPER, 56);
});

test('U-302: protection table rows', () => {
  assert.deepEqual(MCB_RATINGS, [6, 10, 16, 20, 25, 32]);
  assert.equal(ELCB_THRESHOLD_MA, 30);
  assert.equal(MAGNETIC_TRIP_MULTIPLE, 5);
  // Thermal curve: monotonic non-increasing delay with overload multiple.
  for (let i = 1; i < THERMAL_CURVE.length; i++) {
    assert.ok(THERMAL_CURVE[i].overload > THERMAL_CURVE[i - 1].overload, 'overload ascending');
    assert.ok(THERMAL_CURVE[i].delaySeconds <= THERMAL_CURVE[i - 1].delaySeconds, 'delay monotonic');
  }
  assert.equal(THERMAL_CURVE[0].overload, 1.13);
});

test('U-302: BLK-001 marker text present for school-validated values', () => {
  const source = readFileSync(
    new URL('../../../modules/simulation/engine/tables.ts', import.meta.url), 'utf8',
  );
  assert.match(source, /REQUIRING SCHOOL VALIDATION/);
  assert.doesNotMatch(source, /PUIL\s+\d{4,}|IEC\s+60364|clause\s+\d+/i);
});