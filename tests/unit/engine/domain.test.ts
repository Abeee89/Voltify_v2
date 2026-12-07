// U-312: domain sweep per engine — out-of-domain input throws
// EngineDomainError (never a wrong number); DOMAIN boundaries clamp first so
// the engine sees only in-domain values (SIMULATION-VALIDATION.md §6).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeOhmLaw, computeResistor } from '../../../modules/simulation/engine/resistor.ts';
import { computeCircuit, computeKirchhoff } from '../../../modules/simulation/engine/circuit.ts';
import { computeProtection } from '../../../modules/simulation/engine/protection.ts';
import { computeCable } from '../../../modules/simulation/engine/cable.ts';
import { computeMeter } from '../../../modules/simulation/engine/meter.ts';
import { computeWiring } from '../../../modules/simulation/engine/wiring.ts';
import { computePower, computeCapacitor } from '../../../modules/simulation/engine/power.ts';
import { EngineDomainError } from '../../../modules/simulation/engine/types.ts';
import {
  clampOhmLaw,
  clampResistor,
  clampCircuit,
  clampKirchhoff,
  clampProtection,
  clampCable,
  clampMeter,
  clampWiring,
  clampPower,
  clampCapacitor,
} from '../../../modules/simulation/harness/clamp.ts';

test('U-312: out-of-domain input throws EngineDomainError for every compute', () => {
  assert.throws(() => computeOhmLaw({ voltage: 0, resistance: 100 }), EngineDomainError);
  assert.throws(() => computeOhmLaw({ voltage: 9, resistance: 5 }), EngineDomainError);
  assert.throws(() => computeResistor({ bands: ['brown', 'black', 'red', 'gold'], voltage: 0, powerRating: 0.25 }), EngineDomainError);
  assert.throws(() => computeCircuit({ topology: 'series', voltage: 0, r1: 100, r2: 200, r3: 300 }), EngineDomainError);
  assert.throws(() => computeKirchhoff({ v1: 12, v2: 6, r1: 5, r2: 100, r3: 100 }), EngineDomainError);
  assert.throws(() => computeProtection({ ratedCurrent: 13, loadState: 'normal', loadMultiplier: 1, leakageMa: 0, reset: false }), EngineDomainError);
  assert.throws(() => computeCable({ cableType: 'NYA', loadCurrent: 10, length: 20, crossSection: 3, nominalVoltage: 220 }), EngineDomainError);
  assert.throws(() => computeMeter({ mode: 'vdc', rangeIndex: 9, measured: 5, probeError: 'none' }), EngineDomainError);
  assert.throws(() => computeWiring({ topology: 'two-way', switches: [true], phaseToNeutralFault: false }), EngineDomainError);
  assert.throws(() => computePower({ load: 'resistive', voltage: 230, current: 0, hoursSteps: 0 }), EngineDomainError);
  assert.throws(() => computeCapacitor({ voltage0: 10, resistance: 1000, capacitance: 5, mode: 'charge', samples: 40 }), EngineDomainError);
});

test('U-312: harness clamps first; out-of-range raw never reaches the engine', () => {
  // Ohm: V=500 clamps to 220; R=3 clamps to 10, reported in clampedNames.
  const ohm = clampOhmLaw({ voltage: 500, resistance: 3 });
  assert.equal(ohm.params.voltage, 220);
  assert.equal(ohm.params.resistance, 10);
  assert.deepEqual(ohm.clampedNames, ['voltage', 'resistance']);
  // The clamped params compute without throwing.
  assert.doesNotThrow(() => computeOhmLaw(ohm.params));

  // Circuit: R=0 (zero-resistance branch) clamps to 10.
  const circ = clampCircuit({ topology: 'parallel', voltage: 12, r1: 0, r2: 200, r3: 400 });
  assert.equal(circ.params.r1, 10);
  assert.deepEqual(circ.clampedNames, ['r1']);
  assert.doesNotThrow(() => computeCircuit(circ.params));

  // Cable: section 3 mm² (non-standard) falls back to the default 2.5.
  const cable = clampCable({ cableType: 'NYA', loadCurrent: 10, length: 20, crossSection: 3, nominalVoltage: 220 });
  assert.equal(cable.params.crossSection, 2.5);
  assert.ok(cable.clampedNames.includes('crossSection'));
  assert.doesNotThrow(() => computeCable(cable.params));

  // Protection: non-standard rating falls back to 16 A.
  const prot = clampProtection({ ratedCurrent: 13, loadState: 'normal', loadMultiplier: 1, leakageMa: 0, reset: false });
  assert.equal(prot.params.ratedCurrent, 16);
  assert.doesNotThrow(() => computeProtection(prot.params));

  // Resistor: rating not in {0.25,0.5,1,2,5} falls back to 0.25 W.
  const res = clampResistor({ bands: ['brown', 'black', 'brown', 'gold'], voltage: 12, powerRating: 3 });
  assert.equal(res.params.powerRating, 0.25);
  assert.doesNotThrow(() => computeResistor(res.params));

  // Kirchhoff/capacitor clampers never return out-of-domain values.
  const kir = clampKirchhoff({ v1: 100, v2: -5, r1: 100, r2: 100, r3: 100 });
  assert.equal(kir.params.v1, 24);
  assert.equal(kir.params.v2, 1);
  assert.doesNotThrow(() => computeKirchhoff(kir.params));

  const cap = clampCapacitor({ voltage0: 10, resistance: 1000, capacitance: 100, mode: 'charge', samples: 40 });
  assert.doesNotThrow(() => computeCapacitor(cap.params));
});

test('U-312: boundaries pass without clamping (no false positives)', () => {
  const ohm = clampOhmLaw({ voltage: 1, resistance: 10 });
  assert.equal(ohm.clampedNames.length, 0);
  const circ = clampCircuit({ topology: 'series', voltage: 48, r1: 10000, r2: 10000, r3: 10000 });
  assert.equal(circ.clampedNames.length, 0);
  const metre = clampMeter({ mode: 'vdc', rangeIndex: 0, measured: 1, probeError: 'none' });
  assert.equal(metre.clampedNames.length, 0);
  const wiringC = clampWiring({ topology: 'one-way', switches: [false], phaseToNeutralFault: false });
  assert.equal(wiringC.clampedNames.length, 0);
});