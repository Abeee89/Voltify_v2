// Electrical protection engine: MCB thermal/magnetic trip, ELCB leakage
// (C03-02, FR-SIM-003). Trip is a state flag with a reset button; the engine
// never returns a numeric error for a trip.
//
// Pure, deterministic compute. REQUIRING SCHOOL VALIDATION (BLK-001):
// thermal-curve delays and the 5x magnetic multiple match the MCB type B
// characteristic and are adjusted after teacher verification.

import {
  ELCB_THRESHOLD_MA,
  MAGNETIC_TRIP_MULTIPLE,
  THERMAL_CURVE,
} from './tables.ts';
import {
  EngineDomainError,
  NO_FLAGS,
} from './types.ts';
import type { ProtectionInput, ProtectionResult } from './types.ts';

/** Current per load state, as a multiple of I_n (deterministic simulation). */
const LOAD_MULTIPLIER: Record<ProtectionInput['loadState'], number> = {
  off: 0,
  normal: 1,
  overload: 2.5, // sustained overload (bimetal region)
  short: 10, // short circuit (magnetic region)
};

const tripDelayFor = (multiplier: number): number => {
  // Piecewise-linear interpolation on the thermal curve table.
  if (multiplier <= THERMAL_CURVE[0].overload) return THERMAL_CURVE[0].delaySeconds;
  const last = THERMAL_CURVE[THERMAL_CURVE.length - 1];
  if (multiplier >= last.overload) return last.delaySeconds;
  for (let i = 1; i < THERMAL_CURVE.length; i++) {
    const hi = THERMAL_CURVE[i];
    const lo = THERMAL_CURVE[i - 1];
    if (multiplier <= hi.overload) {
      const t = (multiplier - lo.overload) / (hi.overload - lo.overload);
      return lo.delaySeconds + t * (hi.delaySeconds - lo.delaySeconds);
    }
  }
  return last.delaySeconds;
};

export function computeProtection(input: ProtectionInput): ProtectionResult {
  assertDomain(
    [6, 10, 16, 20, 25, 32].includes(input.ratedCurrent),
    `ratedCurrent ${input.ratedCurrent} A not in {6,10,16,20,25,32}`,
  );
  assertDomain(input.loadMultiplier >= 0 && input.loadMultiplier <= 8, `loadMultiplier ${input.loadMultiplier} outside [0, 8]`);
  assertDomain(input.leakageMa >= 0 && input.leakageMa <= 100, `leakageMa ${input.leakageMa} outside [0, 100]`);
  assertDomain(['off', 'normal', 'overload', 'short'].includes(input.loadState), `loadState ${input.loadState} invalid`);

  // Current multiplier: loadState selects the deterministic scenario point;
  // loadMultiplier nudges it (0 = off, 1 = rated, ≥1 rises into the curve).
  const multiplier = Math.max(0, LOAD_MULTIPLIER[input.loadState] * input.loadMultiplier);

  let tripState: ProtectionResult['tripState'] = 'closed';
  let tripType: ProtectionResult['tripType'] = 'none';
  let tripDelay = 0;

  // ELCB trips at ≥ 30 mA leakage regardless of the load current.
  const elcbTripped = input.leakageMa >= ELCB_THRESHOLD_MA;
  const overloadTripped = multiplier >= 1.13;
  const tripped = !input.reset && (elcbTripped || overloadTripped);

  if (tripped) {
    if (elcbTripped) {
      tripState = 'tripped';
      tripType = 'elcb';
    } else if (multiplier >= MAGNETIC_TRIP_MULTIPLE) {
      tripState = 'tripped';
      tripType = 'magnetic';
      tripDelay = 0; // instant
    } else {
      tripState = 'tripped';
      tripType = 'thermal';
      tripDelay = Math.round(tripDelayFor(multiplier) * 1000) / 1000;
    }
  }

  return {
    ...NO_FLAGS,
    tripped: tripState === 'tripped',
    unsafe: tripState === 'tripped',
    tripState,
    tripType,
    tripDelay,
    tripCount: 1, // single-event simulation; counter retained by the page across resets
    trace: [
      { id: 'F-PRO-THERM', formula: 't_th = f(I/I_n)', substitution: `I/I_n = ${multiplier.toFixed(2)}`, value: tripType === 'thermal' ? tripDelay : 0, unit: 's' },
      { id: 'F-PRO-MAG', formula: 'Trip jika I ≥ 5·I_n', substitution: `5·${input.ratedCurrent} = ${MAGNETIC_TRIP_MULTIPLE * input.ratedCurrent} A`, value: multiplier, unit: 'A' },
      { id: 'F-PRO-ELCB', formula: 'Trip jika bocor ≥ 30 mA', substitution: `bocor = ${input.leakageMa} mA`, value: input.leakageMa, unit: 'mA' },
    ],
  };
}

const assertDomain = (ok: boolean, message: string): void => {
  if (!ok) throw new EngineDomainError(message);
};