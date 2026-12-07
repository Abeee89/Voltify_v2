// Cable sizing engine: PUIL ampacity + voltage drop (C03-02, FR-SIM-005).
// ΔV = 2·L·I / (γ·A); verdict from I_b ≤ I_n ≤ I_z. An unsafe combination is
// the expected output, never an error.
//
// Pure, deterministic compute. REQUIRING SCHOOL VALIDATION (BLK-001):
// KHA values, voltage-drop limits and conductivity match the module content;
// official clauses cited after school validation.

import {
  CABLE_SECTIONS,
  GAMMA_COPPER,
  PUIL_KHA,
  VOLTAGE_DROP_LIMIT,
} from './tables.ts';
import {
  EngineDomainError,
  NO_FLAGS,
} from './types.ts';
import type { CableInput, CableResult } from './types.ts';

export function computeCable(input: CableInput): CableResult {
  assertDomain(input.loadCurrent >= 1 && input.loadCurrent <= 60, `loadCurrent ${input.loadCurrent} A outside [1, 60]`);
  assertDomain(input.length >= 1 && input.length <= 200, `length ${input.length} m outside [1, 200]`);
  assertDomain(CABLE_SECTIONS.includes(input.crossSection), `crossSection ${input.crossSection} mm² not standard`);
  assertDomain(['NYA', 'NYM', 'NYY'].includes(input.cableType), `cableType ${input.cableType} invalid`);
  assertDomain([220, 380].includes(input.nominalVoltage), `nominalVoltage ${input.nominalVoltage} V not in {220, 380}`);

  const iz = PUIL_KHA[input.cableType][input.crossSection]; // F-CAB-KHA
  const voltageDrop = (2 * input.length * input.loadCurrent) / (GAMMA_COPPER * input.crossSection); // F-CAB-DV
  const voltageDropPercent = (voltageDrop / input.nominalVoltage) * 100; // F-CAB-DVPCT

  // PUIL rule: I_b ≤ I_n ≤ I_z with I_n = rated protective device; the
  // simulation uses the conductor ampacity as I_n (standard device matching).
  const ibGtIn = input.loadCurrent > iz;
  const inGtIz = false; // I_n = I_z by construction

  // Voltage-drop limit: 5 % lighting / 4 % power at nominal voltage.
  const dvLimit = input.nominalVoltage <= 220 ? VOLTAGE_DROP_LIMIT.lighting : VOLTAGE_DROP_LIMIT.power;
  const dropFail = voltageDropPercent > dvLimit;

  const unsafe = ibGtIn || inGtIz || dropFail;
  const verdict: CableResult['verdict'] = unsafe ? 'unsafe' : 'safe';
  const violatedRule: CableResult['violatedRule'] = ibGtIn ? 'ib_gt_in' : inGtIz ? 'in_gt_iz' : dropFail ? 'dv_over' : 'none';

  return {
    ...NO_FLAGS,
    overheated: ibGtIn, // conductor temperature state (green→yellow→red)
    iz,
    voltageDrop,
    voltageDropPercent,
    verdict,
    violatedRule,
    trace: [
      { id: 'F-CAB-KHA', formula: 'I_z = KHA(NYA/NYM/NYY, 30 °C)', substitution: `${input.cableType} ${input.crossSection} mm²`, value: iz, unit: 'A' },
      { id: 'F-CAB-DV', formula: 'ΔV = 2·L·I / (γ·A)', substitution: `2·${input.length}·${input.loadCurrent} / (${GAMMA_COPPER}·${input.crossSection})`, value: voltageDrop, unit: 'V' },
      { id: 'F-CAB-DVPCT', formula: 'ΔV% = ΔV / V_nom · 100', substitution: `${voltageDrop.toPrecision(4)} / ${input.nominalVoltage} · 100`, value: voltageDropPercent, unit: '%' },
      { id: 'F-CAB-RULE', formula: 'I_b ≤ I_n ≤ I_z', substitution: `${input.loadCurrent} ≤ ${iz} ≤ ${iz}`, value: unsafe ? 1 : 0, unit: verdict },
    ],
  };
}

const assertDomain = (ok: boolean, message: string): void => {
  if (!ok) throw new EngineDomainError(message);
};