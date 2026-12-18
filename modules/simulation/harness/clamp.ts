// Clamp harness: per-simulation parameter clamping (C03-03, FR-SIM-006).
// The engine never sees a raw out-of-range value; the clamp reports the
// clamped parameter names. Deterministic: same input, same clamped output.
//
// Pure module: no React, no DB, no AI, no fetch.

import {
  CABLE_SECTIONS,
  MCB_RATINGS,
} from '../engine/tables.ts';
import { METER_RANGES } from '../engine/meter.ts';
import type {
  BandSet,
  CableInput,
  CircuitInput,
  KirchhoffInput,
  MeterInput,
  OhmLawInput,
  PowerInput,
  ProtectionInput,
  ResistorInput,
  WiringInput,
} from '../engine/types.ts';

export interface ClampResult<T> {
  params: T;
  /** Names of the parameters that were clamped, in declaration order. */
  clampedNames: string[];
}

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const snap = (v: number, step: number): number => Math.round(v / step) * step;

// --- Simulation domain tables (clamp source) ------------------------------

/** Numeric boundaries per simulation parameter, in the page's clamp order. */
export const BOUNDARIES = {
  'ohm-law': {
    voltage: { min: 1, max: 220, defaultValue: 9, step: 1 },
    resistance: { min: 10, max: 10_000, defaultValue: 220 },
  },
  'resistor-color-code': {
    voltage: { min: 1, max: 24, defaultValue: 12, step: 1 },
    powerRating: { min: 0.25, max: 5, defaultValue: 0.25 },
  },
  'series-parallel': {
    voltage: { min: 1, max: 48, defaultValue: 12, step: 1 },
    r1: { min: 10, max: 10_000, defaultValue: 100 },
    r2: { min: 10, max: 10_000, defaultValue: 200 },
    r3: { min: 10, max: 10_000, defaultValue: 300 },
  },
  'power-energy': {
    voltage: { min: 1, max: 230, defaultValue: 230, step: 1 },
    current: { min: 0.1, max: 10, defaultValue: 5, step: 0.1 },
  },
  'meter-reading': {
    measured: { min: 0, max: 1_000_000, defaultValue: 9 },
  },
  'cable-sizing': {
    loadCurrent: { min: 1, max: 60, defaultValue: 10, step: 1 },
    length: { min: 1, max: 200, defaultValue: 20, step: 1 },
  },
  'protection-device': {
    ratedCurrent: { min: 6, max: 32, defaultValue: 16 },
    loadMultiplier: { min: 0, max: 8, defaultValue: 1, step: 0.1 },
    leakageMa: { min: 0, max: 100, defaultValue: 0, step: 1 },
  },
  'wiring-installation': {},
  kirchhoff: {
    v1: { min: 1, max: 24, defaultValue: 12, step: 1 },
    v2: { min: 1, max: 24, defaultValue: 6, step: 1 },
    r1: { min: 10, max: 10_000, defaultValue: 100 },
    r2: { min: 10, max: 10_000, defaultValue: 100 },
    r3: { min: 10, max: 10_000, defaultValue: 100 },
  },
  capacitor: {
    voltage0: { min: 1, max: 24, defaultValue: 10, step: 1 },
    resistance: { min: 10, max: 10_000, defaultValue: 1_000 },
    capacitance: { min: 10, max: 1_000, defaultValue: 100, step: 1 },
  },
} as const;

export type BoundaryKey = keyof typeof BOUNDARIES;

type Numeric<T> = Record<keyof T, number | string | boolean | number[] | undefined>;

const clampNumeric = <T,>(
  raw: Numeric<T>,
  table: Record<string, { min: number; max: number; defaultValue?: number; step?: number }>,
): { params: T; clampedNames: string[] } => {
  const params = {} as Record<string, unknown>;
  const clampedNames: string[] = [];
  for (const key of Object.keys(table)) {
    const b = table[key];
    const rawV = raw[key as keyof T];
    let v = typeof rawV === 'number' && Number.isFinite(rawV) ? rawV : (b.defaultValue ?? b.min);
    const before = v;
    v = clamp(v, b.min, b.max);
    if (b.step !== undefined) v = snap(v, b.step);
    v = Math.round(v * 1e9) / 1e9; // erase float dust deterministically
    if (v !== before || isNaN(rawV as number)) clampedNames.push(key);
    params[key] = v;
  }
  return { params: params as unknown as T, clampedNames };
};

// --- Per-simulation clampers -------------------------------------------------

export function clampOhmLaw(raw: Partial<OhmLawInput>): ClampResult<OhmLawInput> {
  const { params, clampedNames } = clampNumeric<OhmLawInput>(
    raw as Numeric<OhmLawInput>,
    BOUNDARIES['ohm-law'] as never,
  );
  const resistance = snap(params.resistance, 10); // logarithmic slider steps
  if (resistance !== params.resistance) clampedNames.push('resistance');
  params.resistance = resistance;
  return { params, clampedNames };
}

const VALID_RATINGS = [0.25, 0.5, 1, 2, 5] as const;

export function clampResistor(raw: Partial<ResistorInput>): ClampResult<ResistorInput> {
  const bands = raw.bands && raw.bands.length >= 4 && raw.bands.length <= 6
    ? raw.bands as BandSet
    : (['brown', 'black', 'red', 'gold'] as unknown as BandSet);
  const voltage = Math.min(24, Math.max(1, typeof raw.voltage === 'number' ? raw.voltage : 12));
  const rating = VALID_RATINGS.includes(raw.powerRating as (typeof VALID_RATINGS)[number])
    ? raw.powerRating as number
    : 0.25;
  const clampedNames: string[] = [];
  if (voltage !== raw.voltage || raw.voltage === undefined) clampedNames.push('voltage');
  if (rating !== raw.powerRating || raw.powerRating === undefined) clampedNames.push('powerRating');
  return {
    params: { bands, voltage: Math.round(voltage * 1e9) / 1e9, powerRating: rating },
    clampedNames,
  };
}

const TOPOLOGIES = ['series', 'parallel', 'mixed'] as const;

export function clampCircuit(raw: Partial<CircuitInput>): ClampResult<CircuitInput> {
  const { params, clampedNames } = clampNumeric<CircuitInput>(
    raw as Numeric<CircuitInput>,
    BOUNDARIES['series-parallel'] as never,
  );
  const topology = TOPOLOGIES.includes(raw.topology as (typeof TOPOLOGIES)[number])
    ? raw.topology as CircuitInput['topology']
    : 'series';
  for (const key of ['r1', 'r2', 'r3'] as const) {
    const s = snap(params[key], 10); // no zero-resistance branch
    if (s !== params[key]) clampedNames.push(key);
    params[key] = s;
  }
  return { params: { ...params, topology }, clampedNames };
}

export function clampKirchhoff(raw: Partial<KirchhoffInput>): ClampResult<KirchhoffInput> {
  const { params, clampedNames } = clampNumeric<KirchhoffInput>(
    raw as Numeric<KirchhoffInput>,
    BOUNDARIES.kirchhoff as never,
  );
  for (const key of ['r1', 'r2', 'r3'] as const) {
    const s = snap(params[key], 10);
    if (s !== params[key]) clampedNames.push(key);
    params[key] = s;
  }
  return { params, clampedNames };
}

const LOADS = ['resistive', 'inductive'] as const;

export function clampPower(raw: Partial<PowerInput>): ClampResult<PowerInput> {
  const { params, clampedNames } = clampNumeric<PowerInput>(
    raw as Numeric<PowerInput>,
    BOUNDARIES['power-energy'] as never,
  );
  const load = LOADS.includes(raw.load as (typeof LOADS)[number])
    ? raw.load as PowerInput['load']
    : 'resistive';
  const steps = Math.max(0, Math.min(1000, Math.round(raw.hoursSteps ?? 0)));
  if (steps !== raw.hoursSteps) clampedNames.push('hoursSteps');
  return { params: { ...params, load, hoursSteps: steps }, clampedNames };
}

const METER_MODES = ['vdc', 'vac', 'ohm', 'ma'] as const;

export function clampMeter(raw: Partial<MeterInput>): ClampResult<MeterInput> {
  const mode = METER_MODES.includes(raw.mode as (typeof METER_MODES)[number])
    ? raw.mode as MeterInput['mode']
    : 'vdc';
  const probeError = (['none', 'voltage_in_ohm', 'current_in_parallel', 'ohms_in_live'] as const)
    .includes(raw.probeError as never)
    ? raw.probeError as MeterInput['probeError']
    : 'none';
  const { params, clampedNames } = clampNumeric<MeterInput>(
    raw as Numeric<MeterInput>,
    BOUNDARIES['meter-reading'] as never,
  );
  const maxRangeIndex = METER_RANGES[mode].length - 1;
  const rawRangeIndex = raw.rangeIndex;
  const rounded = rawRangeIndex === undefined ? 0 : Math.round(rawRangeIndex);
  const rangeIndex = Number.isFinite(rounded)
    ? Math.max(0, Math.min(maxRangeIndex, rounded))
    : 0;
  if (rawRangeIndex !== undefined && rangeIndex !== rawRangeIndex) clampedNames.push('rangeIndex');
  return {
    params: { ...params, mode, rangeIndex, probeError },
    clampedNames,
  };
}

const CABLE_TYPES = ['NYA', 'NYM', 'NYY'] as const;
const V_NOM = [220, 380] as const;

export function clampCable(raw: Partial<CableInput>): ClampResult<CableInput> {
  const { params, clampedNames } = clampNumeric<CableInput>(
    raw as Numeric<CableInput>,
    BOUNDARIES['cable-sizing'] as never,
  );
  const cableType = CABLE_TYPES.includes(raw.cableType as (typeof CABLE_TYPES)[number])
    ? raw.cableType as CableInput['cableType']
    : 'NYA';
  const crossSection = CABLE_SECTIONS.includes(raw.crossSection as number)
    ? raw.crossSection as number
    : 2.5;
  const nominalVoltage = V_NOM.includes(raw.nominalVoltage as (typeof V_NOM)[number])
    ? raw.nominalVoltage as CableInput['nominalVoltage']
    : 220;
  if (crossSection !== raw.crossSection || raw.crossSection === undefined) clampedNames.push('crossSection');
  if (nominalVoltage !== raw.nominalVoltage || raw.nominalVoltage === undefined) clampedNames.push('nominalVoltage');
  if (cableType !== raw.cableType || raw.cableType === undefined) clampedNames.push('cableType');
  return { params: { ...params, cableType, crossSection, nominalVoltage }, clampedNames };
}

const LOAD_STATES = ['off', 'normal', 'overload', 'short'] as const;

export function clampProtection(raw: Partial<ProtectionInput>): ClampResult<ProtectionInput> {
  const { params, clampedNames } = clampNumeric<ProtectionInput>(
    raw as Numeric<ProtectionInput>,
    BOUNDARIES['protection-device'] as never,
  );
  const rated = MCB_RATINGS.includes(raw.ratedCurrent as number)
    ? raw.ratedCurrent as number
    : 16;
  const loadState = LOAD_STATES.includes(raw.loadState as (typeof LOAD_STATES)[number])
    ? raw.loadState as ProtectionInput['loadState']
    : 'normal';
  if (rated !== raw.ratedCurrent || raw.ratedCurrent === undefined) clampedNames.push('ratedCurrent');
  if (loadState !== raw.loadState || raw.loadState === undefined) clampedNames.push('loadState');
  const reset = raw.reset === true;
  return { params: { ...params, ratedCurrent: rated, loadState, reset }, clampedNames };
}

const TOPO_3 = ['one-way', 'two-way', 'intermediate'] as const;

export function clampWiring(raw: Partial<WiringInput>): ClampResult<WiringInput> {
  const topology = TOPO_3.includes(raw.topology as (typeof TOPO_3)[number])
    ? raw.topology as WiringInput['topology']
    : 'one-way';
  const minLen = topology === 'one-way' ? 1 : topology === 'two-way' ? 2 : 3;
  const switches = Array.isArray(raw.switches)
    ? raw.switches.map(Boolean)
    : Array.from({ length: minLen }, () => false);
  while (switches.length < minLen) switches.push(false);
  const trimmed = switches.slice(0, minLen);
  const fault = Boolean(raw.phaseToNeutralFault);
  const clampedNames: string[] = [];
  if (topology !== raw.topology || raw.topology === undefined) clampedNames.push('topology');
  return {
    params: { topology, switches: trimmed, phaseToNeutralFault: fault },
    clampedNames,
  };
}

/** Capacitor extension-mode clamping (RC curve). */
export function clampCapacitor(raw: {
  voltage0?: number; resistance?: number; capacitance?: number; mode?: 'charge' | 'discharge'; samples?: number;
}): ClampResult<{
  voltage0: number; resistance: number; capacitance: number; mode: 'charge' | 'discharge'; samples: number;
}> {
  const { params, clampedNames } = clampNumeric(
    raw as Numeric<{ voltage0: number; resistance: number; capacitance: number; mode: never; samples: never }>,
    BOUNDARIES.capacitor as never,
  );
  const mode = raw.mode === 'discharge' ? 'discharge' : 'charge';
  const samples = Math.max(4, Math.min(120, Math.round(raw.samples ?? 40)));
  return {
    params: {
      voltage0: params.voltage0,
      resistance: snap(params.resistance, 10),
      capacitance: params.capacitance,
      mode,
      samples,
    },
    clampedNames,
  };
}