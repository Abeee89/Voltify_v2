// Series-parallel circuit + two-loop Kirchhoff engines (C03-02, FR-SIM-004).
// Pure, deterministic compute. KCL/KVL residuals are engine constants
// (RESIDUAL_EPS, 1e-9 A/V), never UI claims.

import {
  EngineDomainError,
  NO_FLAGS,
  RESIDUAL_EPS,
} from './types.ts';
import type {
  CircuitInput,
  CircuitResult,
  KirchhoffInput,
  KirchhoffResult,
} from './types.ts';

export function computeCircuit(input: CircuitInput): CircuitResult {
  assertDomain(input.voltage >= 1 && input.voltage <= 48, `voltage ${input.voltage} V outside [1, 48]`);
  for (const [name, value] of [['r1', input.r1], ['r2', input.r2], ['r3', input.r3]] as const) {
    assertDomain(value >= 10 && value <= 10_000, `${name} ${value} Ω outside [10, 10000]`);
  }

  let req: number;
  let traceId: 'F-SER-EQ' | 'F-PAR-EQ' | 'F-MIX-EQ';
  if (input.topology === 'series') {
    req = input.r1 + input.r2 + input.r3;
    traceId = 'F-SER-EQ';
  } else if (input.topology === 'parallel') {
    req = 1 / (1 / input.r1 + 1 / input.r2 + 1 / input.r3);
    traceId = 'F-PAR-EQ';
  } else {
    // mixed: (R1 || R2) + R3
    const par12 = 1 / (1 / input.r1 + 1 / input.r2);
    req = par12 + input.r3;
    traceId = 'F-MIX-EQ';
  }

  const totalCurrent = input.voltage / req;
  let branchCurrents: [number, number, number];
  let branchVoltages: [number, number, number];
  let kclResidual = 0;
  let kvlResidual = 0;

  if (input.topology === 'series') {
    branchCurrents = [totalCurrent, totalCurrent, totalCurrent];
    branchVoltages = [
      totalCurrent * input.r1,
      totalCurrent * input.r2,
      totalCurrent * input.r3,
    ];
    // KVL: sum of resistor voltages = source voltage
    kvlResidual = Math.abs(branchVoltages[0] + branchVoltages[1] + branchVoltages[2] - input.voltage);
  } else if (input.topology === 'parallel') {
    branchCurrents = [
      input.voltage / input.r1,
      input.voltage / input.r2,
      input.voltage / input.r3,
    ];
    branchVoltages = [input.voltage, input.voltage, input.voltage];
    // KCL: branch currents sum to total
    kclResidual = Math.abs(branchCurrents[0] + branchCurrents[1] + branchCurrents[2] - totalCurrent);
  } else {
    // mixed: R1 || R2 carry the same branch voltage; series current through R3
    const vPar = totalCurrent * (1 / (1 / input.r1 + 1 / input.r2));
    branchCurrents = [vPar / input.r1, vPar / input.r2, totalCurrent];
    branchVoltages = [vPar, vPar, totalCurrent * input.r3];
    kclResidual = Math.abs(branchCurrents[0] + branchCurrents[1] - totalCurrent);
    kvlResidual = Math.abs(vPar + branchVoltages[2] - input.voltage);
  }

  const unsafe = kclResidual > RESIDUAL_EPS || kvlResidual > RESIDUAL_EPS;

  return {
    ...NO_FLAGS,
    unsafe,
    req,
    totalCurrent,
    branchCurrents,
    branchVoltages,
    kclResidual,
    kvlResidual,
    trace: [
      { id: traceId, formula: equivFormula(input.topology), substitution: equivSubstitution(input), value: req, unit: 'Ω' },
      { id: 'F-OHM-CUR', formula: 'I_total = V / R_eq', substitution: `${input.voltage} / ${req}`, value: totalCurrent, unit: 'A' },
      { id: 'F-TRACE-LINE', formula: 'KCL: Σ_masuk = Σ_keluar', substitution: branchSubstitution(branchCurrents, totalCurrent), value: kclResidual, unit: 'A' },
      { id: 'F-TRACE-LINE', formula: 'KVL: Σ V = 0', substitution: loopSubstitution(branchVoltages, input.voltage), value: kvlResidual, unit: 'V' },
    ],
  };
}

/**
 * Two-loop DC network solver (SIMULATION-ENGINE.md §4.8):
 *
 *   mesh 1: V1 - R1*I1 - R2*(I1-I2) = 0
 *   mesh 2: V2 - R3*I2 - R2*(I2-I1) = 0
 *
 * Solved as the linear system
 *   [(R1+R2), -R2] [I1]   [V1]
 *   [   -R2 , R2+R3][I2] = [V2].
 * Non-singular by construction (positive definite in the domain).
 */
export function computeKirchhoff(input: KirchhoffInput): KirchhoffResult {
  for (const [name, value] of [['v1', input.v1], ['v2', input.v2]] as const) {
    assertDomain(value >= 1 && value <= 24, `${name} ${value} V outside [1, 24]`);
  }
  for (const [name, value] of [['r1', input.r1], ['r2', input.r2], ['r3', input.r3]] as const) {
    assertDomain(value >= 10 && value <= 10_000, `${name} ${value} Ω outside [10, 10000]`);
  }

  const a = input.r1 + input.r2;
  const b = -input.r2;
  const d = input.r2 + input.r3;
  const det = a * d - b * b;
  assertDomain(Math.abs(det) > 1e-12, `singular system (det ${det})`);

  // Normalize float dust so identical inputs serialize byte-identically.
  const i1 = Math.round(((input.v1 * d - b * input.v2) / det) * 1e12) / 1e12;
  const i2 = Math.round(((a * input.v2 - b * input.v1) / det) * 1e12) / 1e12;

  const middleCurrent = i1 - i2; // through R2
  const kvl1 = Math.abs(input.v1 - input.r1 * i1 - input.r2 * middleCurrent);
  const kvl2 = Math.abs(input.v2 - input.r3 * i2 + input.r2 * middleCurrent);
  const kclResidual = Math.abs(middleCurrent - i1 + i2); // 0 by construction

  return {
    ...NO_FLAGS,
    unsafe: kvl1 > RESIDUAL_EPS || kvl2 > RESIDUAL_EPS || kclResidual > RESIDUAL_EPS,
    currents: [i1, i2],
    middleCurrent,
    kvlResiduals: [kvl1, kvl2],
    kclResidual,
    trace: [
      { id: 'F-KIR-MESH', formula: '(R1+R2)I1 − R2·I2 = V1', substitution: `(${input.r1}+${input.r2})·I1 − ${input.r2}·I2 = ${input.v1}`, value: i1, unit: 'A' },
      { id: 'F-KIR-MESH', formula: '−R2·I1 + (R2+R3)I2 = V2', substitution: `−${input.r2}·I1 + (${input.r2}+${input.r3})·I2 = ${input.v2}`, value: i2, unit: 'A' },
      { id: 'F-TRACE-LINE', formula: 'I_R2 = I1 − I2', substitution: `${i1} − ${i2}`, value: middleCurrent, unit: 'A' },
    ],
  };
}

const equivFormula = (t: CircuitInput['topology']): string =>
  t === 'series' ? 'R_eq = R1 + R2 + R3' : t === 'parallel' ? '1/R_eq = 1/R1 + 1/R2 + 1/R3' : 'R_eq = (R1‖R2) + R3';

const equivSubstitution = (i: CircuitInput): string =>
  i.topology === 'series'
    ? `${i.r1} + ${i.r2} + ${i.r3}`
    : i.topology === 'parallel'
      ? `1/(1/${i.r1} + 1/${i.r2} + 1/${i.r3})`
      : `1/(1/${i.r1} + 1/${i.r2}) + ${i.r3}`;

const branchSubstitution = (b: [number, number, number], total: number): string =>
  `${b[0].toPrecision(4)} + ${b[1].toPrecision(4)} + ${b[2].toPrecision(4)} = ${total.toPrecision(4)}`;

const loopSubstitution = (v: [number, number, number], vs: number): string =>
  `${v[0].toPrecision(4)} + ${v[1].toPrecision(4)} + ${v[2].toPrecision(4)} = ${vs.toPrecision(4)}`;

const assertDomain = (ok: boolean, message: string): void => {
  if (!ok) throw new EngineDomainError(message);
};