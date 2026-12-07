// U-309: computeWiring fixtures (§4.9-adjacent wiring behaviour):
// switch positions, phase-to-neutral fault trip, offending conductor colour.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeWiring } from '../../../modules/simulation/engine/wiring.ts';
import { EngineDomainError } from '../../../modules/simulation/engine/types.ts';

test('U-309 One-way: lamp follows the switch', () => {
  assert.equal(computeWiring({ topology: 'one-way', switches: [true], phaseToNeutralFault: false }).lampOn, true);
  assert.equal(computeWiring({ topology: 'one-way', switches: [false], phaseToNeutralFault: false }).lampOn, false);
});

test('U-309 Two-way: lamp = S1 XOR S2', () => {
  const on = (s1: boolean, s2: boolean) =>
    computeWiring({ topology: 'two-way', switches: [s1, s2], phaseToNeutralFault: false }).lampOn;
  assert.equal(on(true, false), true);
  assert.equal(on(false, true), true);
  assert.equal(on(true, true), false);
  assert.equal(on(false, false), false);
});

test('U-309 Intermediate: lamp = S1 XOR S2 XOR S3', () => {
  const lamp = (s: boolean[]) =>
    computeWiring({ topology: 'intermediate', switches: s, phaseToNeutralFault: false }).lampOn;
  assert.equal(lamp([true, false, false]), true);
  assert.equal(lamp([true, true, false]), false);
  assert.equal(lamp([true, false, true]), false);
  assert.equal(lamp([false, false, false]), false);
});

test('U-309 Fault: phase-to-neutral → trip + offending conductor named', () => {
  const r = computeWiring({ topology: 'one-way', switches: [true], phaseToNeutralFault: true });
  assert.equal(r.faultTripped, true);
  assert.equal(r.tripped, true);
  assert.equal(r.offendingConductor, 'fasa');
  assert.equal(r.lampOn, false);
});

test('U-309 Fault on neutral leg: conductor named netral', () => {
  const r = computeWiring({ topology: 'one-way', switches: [false], phaseToNeutralFault: true });
  assert.equal(r.faultTripped, true);
  assert.equal(r.offendingConductor, 'netral');
});

test('U-309 Trust boundary: fewer switches than the topology throws', () => {
  assert.throws(
    () => computeWiring({ topology: 'intermediate', switches: [true, false], phaseToNeutralFault: false }),
    EngineDomainError,
  );
});