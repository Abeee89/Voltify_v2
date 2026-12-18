// Ohm's law + resistor color code engines (C03-02, FR-SIM-001/002).
// Pure, deterministic compute; no clock, no randomness, no I/O.
// Asserts input domain; throws EngineDomainError on violation, never
// returns a wrong number (SIMULATION-ENGINE.md §1).

import {
  IEC_DIGITS,
  IEC_MULTIPLIER,
  IEC_TEMPCO,
  IEC_TOLERANCE,
} from './tables.ts';
import {
  EngineDomainError,
  NO_FLAGS,
} from './types.ts';
import type {
  OhmLawInput,
  OhmLawResult,
  ResistorInput,
  ResistorResult,
} from './types.ts';

export function computeOhmLaw(input: OhmLawInput): OhmLawResult {
  assertDomain(input.voltage >= 1 && input.voltage <= 220, `voltage ${input.voltage} V outside [1, 220]`);
  assertDomain(input.resistance >= 10 && input.resistance <= 10_000, `resistance ${input.resistance} Ω outside [10, 10000]`);

  const current = input.voltage / input.resistance; // F-OHM-CUR
  const power = input.voltage * current; // F-OHM-POW

  return {
    ...NO_FLAGS,
    current,
    power,
    electronFlow: '– ke +',
    trace: [
      { id: 'F-OHM-CUR', formula: 'I = V / R', substitution: `${input.voltage} / ${input.resistance}`, value: current, unit: 'A' },
      { id: 'F-OHM-POW', formula: 'P = V · I', substitution: `${input.voltage} · ${current}`, value: power, unit: 'W' },
    ],
  };
}

export function computeResistor(input: ResistorInput): ResistorResult {
  assertDomain(input.voltage >= 1 && input.voltage <= 24, `voltage ${input.voltage} V outside [1, 24]`);
  assertDomain(
    [0.25, 0.5, 1, 2, 5].includes(input.powerRating),
    `powerRating ${input.powerRating} W not in {0.25, 0.5, 1, 2, 5}`,
  );
  const bands = input.bands;
  assertDomain(bands.length >= 4 && bands.length <= 6, `band count ${bands.length} outside [4, 6]`);

  // 4-band: d d mult tol; 5-band: d d d mult tol;
  // 6-band: d d d mult tol tempco (T03-018).
  const sixBand = bands.length === 6;
  const digits = bands.slice(0, sixBand ? -3 : -2);
  const multiplierBand = bands[bands.length - (sixBand ? 3 : 2)];
  const toleranceBand = bands[bands.length - (sixBand ? 2 : 1)];
  const tempcoBand = sixBand ? bands[bands.length - 1] : null;

  let value = 0;
  const digitText: string[] = [];
  for (const b of digits) {
    const d = IEC_DIGITS[b];
    assertDomain(d !== null, `band ${b} is not a digit band`);
    value = value * 10 + d!;
    digitText.push(String(d));
  }
  const multiplier = IEC_MULTIPLIER[multiplierBand];
  assertDomain(multiplier !== null, `band ${multiplierBand} is not a multiplier band`);
  const resistance = value * multiplier!; // F-COD-VAL

  const tolerance = IEC_TOLERANCE[toleranceBand] ?? 5; // unspecified ring → ±5 % (gold)
  const toleranceAbs = (resistance * tolerance) / 100; // F-COD-TOL
  const tempcoPpm = tempcoBand === null ? null : IEC_TEMPCO[tempcoBand] ?? null;
  if (tempcoBand !== null) {
    assertDomain(tempcoPpm !== null, `band ${tempcoBand} is not a tempco band`);
  }

  const iMax = Math.sqrt(input.powerRating / resistance); // F-COD-IMAX
  const power = (input.voltage * input.voltage) / resistance; // P = V²/R

  const burnt = power > input.powerRating; // burnout is a state flag, not an error (FR-SIM-002)

  return {
    ...NO_FLAGS,
    burnt,
    resistance,
    tolerancePercent: tolerance,
    toleranceAbs,
    iMax,
    power,
    tempcoPpm,
    trace: [
      { id: 'F-COD-VAL', formula: 'R = (d₁d₂… · 10^multiplier) Ω', substitution: `${digitText.join('')} · 10^${multiplierText(multiplier!)}`, value: resistance, unit: 'Ω' },
      { id: 'F-COD-TOL', formula: 'Toleransi = ±tol %', substitution: `±${tolerance} %`, value: toleranceAbs, unit: 'Ω' },
      ...(tempcoPpm !== null
        ? [{ id: 'F-COD-TEMP' as const, formula: 'Koefisien suhu = ppm/K', substitution: `${tempcoPpm} ppm/K`, value: tempcoPpm, unit: 'ppm/K' }]
        : []),
      { id: 'F-COD-IMAX', formula: 'I_max = √(P_rated / R)', substitution: `√(${input.powerRating} / ${resistance})`, value: iMax, unit: 'A' },
      { id: 'F-COD-VAL', formula: 'P = V² / R', substitution: `${input.voltage}² / ${resistance}`, value: power, unit: 'W' },
    ],
  };
}

const multiplierText = (m: number): string => (m < 1 ? `1/${Math.round(1 / m)}` : String(m));

const assertDomain = (ok: boolean, message: string): void => {
  if (!ok) throw new EngineDomainError(message);
};