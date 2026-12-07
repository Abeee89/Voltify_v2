// Wiring installation engine: one-way, two-way and intermediate switching
// (C03-02, FR-SIM-009). Phase-to-neutral fault trips the protection and names
// the offending conductor. Switch truth table:

//   one-way:      lamp = S1
//   two-way:      lamp = S1 XOR S2
//   intermediate: lamp = S1 XOR S2 XOR S3

import { EngineDomainError, NO_FLAGS } from './types.ts';
import type { WiringInput, WiringResult } from './types.ts';

const TOPOLOGIES: WiringInput['topology'][] = ['one-way', 'two-way', 'intermediate'];

const MIN_SWITCHES: Record<WiringInput['topology'], number> = {
  'one-way': 1,
  'two-way': 2,
  intermediate: 3,
};

export function computeWiring(input: WiringInput): WiringResult {
  assertDomain(TOPOLOGIES.includes(input.topology), `topology ${input.topology} invalid`);
  const n = MIN_SWITCHES[input.topology];
  assertDomain(input.switches.length >= n, `switches ${input.switches.length} < ${n} for ${input.topology}`);

  // XOR chain over the engaged switches.
  const lampOn = input.switches.slice(0, n).reduce((acc, s) => acc !== s, false);

  const faultTripped = input.phaseToNeutralFault;
  const offendingConductor: WiringResult['offendingConductor'] = faultTripped
    ? (input.switches[0] ? 'fasa' : 'netral')
    : 'none';

  return {
    ...NO_FLAGS,
    tripped: faultTripped,
    unsafe: faultTripped,
    lampOn: faultTripped ? false : lampOn,
    faultTripped,
    offendingConductor,
    trace: [
      {
        id: 'F-TRACE-LINE',
        formula: input.topology === 'one-way' ? 'Lampu = sakelar' : 'Lampu = Σ XOR sakelar',
        substitution: input.switches.slice(0, n).map((s) => (s ? '1' : '0')).join(' ⊕ '),
        value: lampOn ? 1 : 0,
        unit: lampOn ? 'on' : 'off',
      },
      {
        id: 'F-WIR-FAULT',
        formula: 'Gangguan fasa–netral → trip',
        substitution: input.phaseToNeutralFault ? 'fasa–netral' : 'tidak ada',
        value: faultTripped ? 1 : 0,
        unit: offendingConductor === 'none' ? 'aman' : offendingConductor,
      },
    ],
  };
}

const assertDomain = (ok: boolean, message: string): void => {
  if (!ok) throw new EngineDomainError(message);
};