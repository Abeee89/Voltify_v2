// Power and energy engine: P/Q/S triangle, kWh register, capacitor charging
// (C03-02, FR-SIM-010 + §4.9 extension). The kWh register and RC curve advance
// in discrete precomputed steps — never wall-clock integration — so a run at
// step n is reproducible across machines (SIMULATION-ENGINE.md §5).

import { EngineDomainError, NO_FLAGS } from './types.ts';
import type {
  CapacitorInput,
  CapacitorPoint,
  CapacitorResult,
  PowerInput,
  PowerResult,
} from './types.ts';

const COS_PHI: Record<PowerInput['load'], number> = {
  resistive: 1,
  inductive: 0.8,
};

export function computePower(input: PowerInput): PowerResult {
  assertDomain(input.voltage >= 1 && input.voltage <= 230, `voltage ${input.voltage} V outside [1, 230]`);
  assertDomain(input.current >= 0.1 && input.current <= 10, `current ${input.current} A outside [0.1, 10]`);
  assertDomain(input.hoursSteps >= 0 && input.hoursSteps <= 1000, `hoursSteps ${input.hoursSteps} outside [0, 1000]`);
  assertDomain(['resistive', 'inductive'].includes(input.load), `load ${input.load} invalid`);

  const cosPhi = COS_PHI[input.load];
  const sinPhi = Math.round(Math.sqrt(1 - cosPhi * cosPhi) * 1e6) / 1e6; // {0, 0.6, 0.8} exactly

  const apparentPower = input.voltage * input.current; // S = V·I (F-POW-S)
  const activePower = apparentPower * cosPhi; // P = V·I·cosφ (F-POW-P)
  const reactivePower = apparentPower * sinPhi; // Q = V·I·sinφ (F-POW-Q)
  const kwh = activePower * input.hoursSteps / 1000; // E = P·t (F-POW-KWH)


  return {
    ...NO_FLAGS,
    activePower,
    reactivePower,
    apparentPower,
    cosPhi,
    kwh,
    trace: [
      { id: 'F-POW-S', formula: 'S = V · I', substitution: `${input.voltage} · ${input.current}`, value: apparentPower, unit: 'VA' },
      { id: 'F-POW-P', formula: 'P = V · I · cos φ', substitution: `${input.voltage} · ${input.current} · ${cosPhi}`, value: activePower, unit: 'W' },
      { id: 'F-POW-Q', formula: 'Q = V · I · sin φ', substitution: `${input.voltage} · ${input.current} · ${sinPhi}`, value: reactivePower, unit: 'var' },
      { id: 'F-POW-TRI', formula: 'S² = P² + Q²', substitution: `${apparentPower.toPrecision(4)}² = ${activePower.toPrecision(4)}² + ${reactivePower.toPrecision(4)}²`, value: Math.abs(apparentPower ** 2 - (activePower ** 2 + reactivePower ** 2)), unit: 'VA²' },
      { id: 'F-POW-KWH', formula: 'E = P · t (t = jam)', substitution: `${activePower.toPrecision(4)} · ${input.hoursSteps} h`, value: kwh, unit: 'kWh' },
    ],
  };
}

// --- Capacitor charge/discharge (FR-SIM-010 §4.9 extension) ---------------

/** Fixed step count within the domain; curve points are closed-form values. */
const DEFAULT_SAMPLES = 40;

export function computeCapacitor(input: CapacitorInput): CapacitorResult {
  assertDomain(input.voltage0 >= 1 && input.voltage0 <= 24, `voltage0 ${input.voltage0} V outside [1, 24]`);
  assertDomain(input.resistance >= 10 && input.resistance <= 10_000, `resistance ${input.resistance} Ω outside [10, 10000]`);
  assertDomain(input.capacitance >= 10 && input.capacitance <= 1000, `capacitance ${input.capacitance} µF outside [10, 1000]`);
  assertDomain(['charge', 'discharge'].includes(input.mode), `mode ${input.mode} invalid`);
  assertDomain(input.samples >= 4, `samples ${input.samples} < 4`);

  const tau = (input.resistance * input.capacitance) / 1_000_000; // τ = R·C (F-CAP-TAU), C in F
  const samples = Math.min(input.samples, DEFAULT_SAMPLES * 3);
  const n = Math.min(samples, 120);
  const tMax = 5 * tau;
  const curve: CapacitorPoint[] = [];

  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * tMax;
    const vc = input.mode === 'charge'
      ? input.voltage0 * (1 - Math.exp(-t / tau)) // F-CAP-CHG
      : input.voltage0 * Math.exp(-t / tau); // F-CAP-DIS
    curve.push({ t: Math.round(t * 1e9) / 1e9, vc: Math.round(vc * 1e6) / 1e6 });
  }

  const vcAtTau = input.mode === 'charge'
    ? input.voltage0 * (1 - Math.exp(-1)) // Vc(τ) = 63,2 % · V₀
    : input.voltage0 * Math.exp(-1); // Vc(τ) = 36,8 % · V₀

  return {
    ...NO_FLAGS,
    tau,
    tauTime: tau, // time to 63.2 % / 36.8 % equals τ by definition
    vcAtTau: Math.round(vcAtTau * 1e6) / 1e6,
    curve,
    trace: [
      { id: 'F-CAP-TAU', formula: 'τ = R · C', substitution: `${input.resistance} · ${input.capacitance} µF`, value: tau, unit: 's' },
      { id: input.mode === 'charge' ? 'F-CAP-CHG' : 'F-CAP-DIS', formula: input.mode === 'charge' ? 'Vc(t) = V₀(1 − e^(−t/τ))' : 'Vc(t) = V₀·e^(−t/τ)', substitution: `V₀ = ${input.voltage0} V, τ = ${tau} s`, value: tau, unit: 's' },
    ],
  };
}

const assertDomain = (ok: boolean, message: string): void => {
  if (!ok) throw new EngineDomainError(message);
};