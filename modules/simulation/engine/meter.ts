// Digital multimeter engine: mode/range selection, overload and probe-error
// (C03-02, FR-SIM-008). Fuse blow and overload are state flags; the reading
// is suppressed, never replaced by a plausible wrong number.

import { EngineDomainError, NO_FLAGS } from './types.ts';
import type { MeterInput, MeterResult, MeterMode, TraceRow } from './types.ts';

/** Standard range sets per mode, smallest first (SIMULATION-ENGINE.md §4.4). */
export const METER_RANGES: Record<MeterMode, { label: string; max: number }[]> = {
  vdc: [
    { label: '200 mV', max: 0.2 },
    { label: '2 V', max: 2 },
    { label: '20 V', max: 20 },
    { label: '200 V', max: 200 },
    { label: '1000 V', max: 1000 },
  ],
  vac: [
    { label: '2 V', max: 2 },
    { label: '20 V', max: 20 },
    { label: '200 V', max: 200 },
    { label: '750 V', max: 750 },
  ],
  ohm: [
    { label: '200 Ω', max: 200 },
    { label: '2 kΩ', max: 2_000 },
    { label: '20 kΩ', max: 20_000 },
    { label: '200 kΩ', max: 200_000 },
    { label: '2 MΩ', max: 2_000_000 },
  ],
  ma: [
    { label: '200 µA', max: 0.000_2 },
    { label: '2 mA', max: 0.002 },
    { label: '20 mA', max: 0.02 },
    { label: '200 mA', max: 0.2 },
    { label: '10 A', max: 10 },
  ],
};

const PROBE_ERRORS: MeterInput['probeError'][] = [
  'none', 'voltage_in_ohm', 'current_in_parallel', 'ohms_in_live',
];

export function computeMeter(input: MeterInput): MeterResult {
  assertDomain(METER_RANGES[input.mode] !== undefined, `mode ${input.mode} invalid`);
  assertDomain(input.rangeIndex >= 0 && input.rangeIndex < METER_RANGES[input.mode].length, `rangeIndex ${input.rangeIndex} out of range for ${input.mode}`);
  assertDomain(input.measured >= 0 && input.measured <= 1_000_000, `measured ${input.measured} outside [0, 1e6]`);
  assertDomain(PROBE_ERRORS.includes(input.probeError), `probeError ${input.probeError} invalid`);

  const range = METER_RANGES[input.mode][input.rangeIndex];
  const fuseBlown = input.probeError !== 'none';
  const overloaded = !fuseBlown && input.measured > range.max;

  const flags = { ...NO_FLAGS, fuseBlown, rangeValid: !overloaded };
  const reading: number | null = fuseBlown || overloaded ? null : input.measured;

  const trace: TraceRow[] = [
    { id: 'F-MET-DISP', formula: 'Tampilan = nilai terukur dalam range', substitution: `${input.measured}`, value: reading ?? 0, unit: range.label },
    { id: 'F-RANGE', formula: 'Valid jika nilai ≤ maks range', substitution: `${input.measured} ≤ ${range.max}`, value: overloaded ? 0 : 1, unit: overloaded ? 'overload' : 'valid' },
  ];
  if (fuseBlown) {
    trace.push({
      id: 'F-RANGE',
      formula: 'Kesalahan probe → sekring putus',
      substitution: `${input.probeError}`,
      value: 1,
      unit: 'fuse',
    });
  }

  return {
    ...flags,
    reading,
    overloaded,
    fuseBlown,
    range: range.label,
    trace,
  };
}

const assertDomain = (ok: boolean, message: string): void => {
  if (!ok) throw new EngineDomainError(message);
};