// Simulation registry (T03-019, C03-03): the page view model, one entry per
// catalog row, with the two extension modes addressable through `?view=`.
//
// Pure module: imports only engine/ and harness/ files; no React, no DB, no
// AI, no fetch. The catalog seed (C03-05) and the unit tests import this file.

import { engineVersion } from './engine/version.ts';
import {
  computeCable,
} from './engine/cable.ts';
import {
  computeCircuit,
  computeKirchhoff,
} from './engine/circuit.ts';
import {
  computeMeter,
} from './engine/meter.ts';
import {
  computePower,
  computeCapacitor,
} from './engine/power.ts';
import {
  computeProtection,
} from './engine/protection.ts';
import {
  computeOhmLaw,
  computeResistor,
} from './engine/resistor.ts';
import {
  computeWiring,
} from './engine/wiring.ts';
import {
  BAND_LABEL,
  CABLE_SECTIONS,
  MCB_RATINGS,
} from './engine/tables.ts';
import {
  clampCable,
  clampCapacitor,
  clampCircuit,
  clampKirchhoff,
  clampMeter,
  clampOhmLaw,
  clampPower,
  clampProtection,
  clampResistor,
  clampWiring,
} from './harness/clamp.ts';
import type { ClampResult } from './harness/clamp.ts';
import type {
  BandColor,
  CableInput,
  CapacitorInput,
  CircuitInput,
  KirchhoffInput,
  MeterInput,
  OhmLawInput,
  PowerInput,
  ProtectionInput,
  ResistorInput,
  SimulationKey,
  WiringInput,
  CapacitorResult,
  CableResult,
  CircuitResult,
  KirchhoffResult,
  MeterResult,
  OhmLawResult,
  PowerResult,
  ProtectionResult,
  ResistorResult,
  WiringResult,
} from './engine/types.ts';
import { formatNumber, formatQuantity } from './engine/units.ts';
import type { Quantity } from './engine/units.ts';

/** Values the harness keeps between events; modes clamp before evaluating. */
export type ParameterValues = Record<string, unknown>;

export interface ParameterOption {
  value: string | number;
  label: string;
}

export type ParameterSpec =
  | {
      kind: 'range';
      name: string;
      label: string;
      min: number;
      max: number;
      step: number;
      quantity?: Quantity;
      unit?: string;
      scale?: 'linear' | 'log';
    }
  | {
      kind: 'select';
      name: string;
      label: string;
      options: readonly ParameterOption[];
    }
  | {
      kind: 'switch';
      name: string;
      label: string;
    }
  | {
      kind: 'bands';
      name: string;
      label: string;
      counts: readonly number[];
    };

export interface SimulationModeDefinition {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly parameters: readonly ParameterSpec[];
  readonly defaults: ParameterValues;
  clamp(raw: ParameterValues): ClampResult<ParameterValues>;
  compute(params: ParameterValues): ParameterValues;
}

export interface SimulationDefinition {
  readonly key: SimulationKey;
  readonly name: string;
  readonly topicTag: string;
  readonly engineVersion: string;
  /** C03-04 adds the meter and wiring surfaces; the registry rows exist now. */
  readonly available: boolean;
  readonly modes: readonly SimulationModeDefinition[];
}

interface ModeSpec<P extends object, R extends object> {
  id: string;
  label: string;
  description: string;
  parameters: readonly ParameterSpec[];
  defaults: P;
  clamp(raw: Partial<P>): ClampResult<P>;
  compute(input: P): R;
}

function defineMode<P extends object, R extends object>(spec: ModeSpec<P, R>): SimulationModeDefinition {
  return {
    id: spec.id,
    label: spec.label,
    description: spec.description,
    parameters: spec.parameters,
    defaults: spec.defaults as unknown as ParameterValues,
    clamp(raw) {
      const result = spec.clamp(raw as Partial<P>);
      return {
        params: result.params as unknown as ParameterValues,
        clampedNames: result.clampedNames,
      };
    },
    compute(params) {
      return spec.compute(params as unknown as P) as unknown as ParameterValues;
    },
  };
}

const range = (
  name: string,
  label: string,
  min: number,
  max: number,
  step: number,
  extra: Pick<Extract<ParameterSpec, { kind: 'range' }>, 'quantity' | 'unit' | 'scale'> = {},
): ParameterSpec => ({ kind: 'range', name, label, min, max, step, ...extra });

const select = (
  name: string,
  label: string,
  options: readonly ParameterOption[],
): ParameterSpec => ({ kind: 'select', name, label, options });



const bands = (): ParameterSpec => ({
  kind: 'bands',
  name: 'bands',
  label: 'Pita resistor',
  counts: [4, 5, 6],
});

export const BAND_COLOR_OPTIONS: readonly { value: BandColor; label: string }[] = (
  Object.keys(BAND_LABEL) as BandColor[]
)
  .filter((color) => color !== 'none')
  .map((color) => ({ value: color, label: BAND_LABEL[color] }));

export const POWER_RATING_OPTIONS: readonly ParameterOption[] = [0.25, 0.5, 1, 2, 5].map((value) => ({
  value,
  label: `${formatNumber(value)} W`,
}));

const CROSS_SECTION_OPTIONS: readonly ParameterOption[] = CABLE_SECTIONS.map((value) => ({
  value,
  label: `${formatNumber(value)} mm²`,
}));

const MCB_OPTIONS: readonly ParameterOption[] = MCB_RATINGS.map((value) => ({
  value,
  label: `${value} A`,
}));

const ohmLawMode = defineMode<OhmLawInput, OhmLawResult>({
  id: 'ohm-law',
  label: 'Hukum Ohm',
  description: 'Arus dan daya dari tegangan dan hambatan.',
  parameters: [
    range('voltage', 'Tegangan', 1, 220, 1, { quantity: 'voltage' }),
    range('resistance', 'Hambatan', 10, 10_000, 10, { quantity: 'resistance', scale: 'log' }),
  ],
  defaults: { voltage: 9, resistance: 220 },
  clamp: clampOhmLaw,
  compute: computeOhmLaw,
});

const resistorMode = defineMode<ResistorInput, ResistorResult>({
  id: 'resistor-color-code',
  label: 'Kode Warna',
  description: 'Nilai, toleransi dan daya aman dari pita warna.',
  parameters: [
    bands(),
    range('voltage', 'Tegangan kerja', 1, 24, 1, { quantity: 'voltage' }),
    select('powerRating', 'Daya nominal', POWER_RATING_OPTIONS),
  ],
  defaults: { bands: ['brown', 'black', 'red', 'gold'], voltage: 12, powerRating: 0.25 },
  clamp: clampResistor,
  compute: computeResistor,
});

const circuitMode = defineMode<CircuitInput, CircuitResult>({
  id: 'circuit',
  label: 'Rangkaian',
  description: 'Rangkaian seri, paralel atau campuran.',
  parameters: [
    select('topology', 'Topologi', [
      { value: 'series', label: 'Seri' },
      { value: 'parallel', label: 'Paralel' },
      { value: 'mixed', label: 'Campuran' },
    ]),
    range('voltage', 'Tegangan sumber', 1, 48, 1, { quantity: 'voltage' }),
    range('r1', 'R1', 10, 10_000, 10, { quantity: 'resistance', scale: 'log' }),
    range('r2', 'R2', 10, 10_000, 10, { quantity: 'resistance', scale: 'log' }),
    range('r3', 'R3', 10, 10_000, 10, { quantity: 'resistance', scale: 'log' }),
  ],
  defaults: { topology: 'series', voltage: 12, r1: 100, r2: 200, r3: 300 },
  clamp: clampCircuit,
  compute: computeCircuit,
});

const kirchhoffMode = defineMode<KirchhoffInput, KirchhoffResult>({
  id: 'kirchhoff',
  label: 'Kirchhoff dua loop',
  description: 'Arus mesh pada dua loop dengan dua sumber.',
  parameters: [
    range('v1', 'V1', 1, 24, 1, { quantity: 'voltage' }),
    range('v2', 'V2', 1, 24, 1, { quantity: 'voltage' }),
    range('r1', 'R1', 10, 10_000, 10, { quantity: 'resistance', scale: 'log' }),
    range('r2', 'R2', 10, 10_000, 10, { quantity: 'resistance', scale: 'log' }),
    range('r3', 'R3', 10, 10_000, 10, { quantity: 'resistance', scale: 'log' }),
  ],
  defaults: { v1: 12, v2: 6, r1: 100, r2: 100, r3: 100 },
  clamp: clampKirchhoff,
  compute: computeKirchhoff,
});

const powerMode = defineMode<PowerInput, PowerResult>({
  id: 'power',
  label: 'Daya dan energi',
  description: 'Daya aktif, reaktif, semu dan kWh.',
  parameters: [
    select('load', 'Jenis beban', [
      { value: 'resistive', label: 'Resistif' },
      { value: 'inductive', label: 'Induktif' },
    ]),
    range('voltage', 'Tegangan', 1, 230, 1, { quantity: 'voltage' }),
    range('current', 'Arus', 0.1, 10, 0.1, { quantity: 'current' }),
    range('hoursSteps', 'Langkah waktu', 1, 10, 1, { unit: 'jam' }),
  ],
  defaults: { load: 'resistive', voltage: 230, current: 5, hoursSteps: 10 },
  clamp: clampPower,
  compute: computePower,
});

const capacitorMode = defineMode<CapacitorInput, CapacitorResult>({
  id: 'capacitor',
  label: 'Pengisian kapasitor',
  description: 'Kurva RC dari nilai tertutup, bukan integrasi.',
  parameters: [
    range('voltage0', 'Tegangan awal', 1, 24, 1, { quantity: 'voltage' }),
    range('resistance', 'Hambatan', 10, 10_000, 10, { quantity: 'resistance', scale: 'log' }),
    range('capacitance', 'Kapasitansi', 10, 1000, 10, { quantity: 'capacitance' }),
    select('mode', 'Proses', [
      { value: 'charge', label: 'Mengisi' },
      { value: 'discharge', label: 'Mengosongkan' },
    ]),
  ],
  defaults: { voltage0: 10, resistance: 1000, capacitance: 100, mode: 'charge', samples: 40 },
  clamp: clampCapacitor,
  compute: computeCapacitor,
});

const cableMode = defineMode<CableInput, CableResult>({
  id: 'cable-sizing',
  label: 'Penampang kabel',
  description: 'KHA, susut tegangan dan keputusan aturan PUIL.',
  parameters: [
    select('cableType', 'Jenis kabel', [
      { value: 'NYA', label: 'NYA' },
      { value: 'NYM', label: 'NYM' },
      { value: 'NYY', label: 'NYY' },
    ]),
    range('loadCurrent', 'Arus beban', 1, 60, 1, { quantity: 'current' }),
    range('length', 'Panjang', 1, 200, 1, { unit: 'm' }),
    select('crossSection', 'Penampang', CROSS_SECTION_OPTIONS),
    select('nominalVoltage', 'Tegangan nominal', [
      { value: 220, label: '220 V' },
      { value: 380, label: '380 V' },
    ]),
  ],
  defaults: { cableType: 'NYA', loadCurrent: 10, length: 20, crossSection: 2.5, nominalVoltage: 220 },
  clamp: clampCable,
  compute: computeCable,
});

const protectionMode = defineMode<ProtectionInput, ProtectionResult>({
  id: 'protection-device',
  label: 'Pengaman listrik',
  description: 'Trip termal, magnetik dan ELCB.',
  parameters: [
    select('loadState', 'Keadaan beban', [
      { value: 'off', label: 'Mati' },
      { value: 'normal', label: 'Normal' },
      { value: 'overload', label: 'Beban lebih' },
      { value: 'short', label: 'Hubung pendek' },
    ]),
    select('ratedCurrent', 'Nilai MCB', MCB_OPTIONS),
    range('loadMultiplier', 'Faktor beban', 0, 8, 0.1),
    range('leakageMa', 'Arus bocor', 0, 100, 1, { unit: 'mA' }),
  ],
  defaults: { ratedCurrent: 16, loadState: 'normal', loadMultiplier: 1, leakageMa: 0, reset: false },
  clamp: clampProtection,
  compute: computeProtection,
});

// C03-04 owns the meter and wiring surfaces. Their registry rows are data for
// U-313 and the C03-05 seed; the page shows the Disabled state until then.
const meterMode = defineMode<MeterInput, MeterResult>({
  id: 'meter-reading',
  label: 'Pembacaan alat ukur',
  description: 'Mode, batas ukur dan kesalahan probe.',
  parameters: [],
  defaults: { mode: 'vdc', rangeIndex: 2, measured: 9, probeError: 'none' },
  clamp: clampMeter,
  compute: computeMeter,
});

const wiringMode = defineMode<WiringInput, WiringResult>({
  id: 'wiring-installation',
  label: 'Instalasi penerangan',
  description: 'Sakelar satu arah, dua arah dan intermediate.',
  parameters: [],
  defaults: { topology: 'one-way', switches: [false], phaseToNeutralFault: false },
  clamp: clampWiring,
  compute: computeWiring,
});

export const SIMULATION_CATALOG: readonly SimulationDefinition[] = [
  {
    key: 'resistor-color-code',
    name: 'Kode Warna Resistor',
    topicTag: 'dasar-komponen',
    engineVersion,
    available: true,
    modes: [resistorMode],
  },
  {
    key: 'ohm-law',
    name: 'Hukum Ohm',
    topicTag: 'hukum-ohm',
    engineVersion,
    available: true,
    modes: [ohmLawMode],
  },
  {
    key: 'series-parallel',
    name: 'Rangkaian Seri dan Paralel',
    topicTag: 'rangkaian',
    engineVersion,
    available: true,
    modes: [circuitMode, kirchhoffMode],
  },
  {
    key: 'power-energy',
    name: 'Daya dan Energi Listrik',
    topicTag: 'daya-energi',
    engineVersion,
    available: true,
    modes: [powerMode, capacitorMode],
  },
  {
    key: 'meter-reading',
    name: 'Pembacaan Alat Ukur',
    topicTag: 'pengukuran',
    engineVersion,
    available: false,
    modes: [meterMode],
  },
  {
    key: 'cable-sizing',
    name: 'Pemilihan Penampang Kabel',
    topicTag: 'instalasi',
    engineVersion,
    available: true,
    modes: [cableMode],
  },
  {
    key: 'protection-device',
    name: 'Pengaman Listrik',
    topicTag: 'proteksi',
    engineVersion,
    available: true,
    modes: [protectionMode],
  },
  {
    key: 'wiring-installation',
    name: 'Instalasi Penerangan',
    topicTag: 'instalasi',
    engineVersion,
    available: false,
    modes: [wiringMode],
  },
];

export const SIMULATION_KEYS: readonly SimulationKey[] = SIMULATION_CATALOG.map(
  (definition) => definition.key,
);

const BY_KEY = new Map<string, SimulationDefinition>(
  SIMULATION_CATALOG.map((definition) => [definition.key, definition]),
);

export function getSimulation(key: string): SimulationDefinition | undefined {
  return BY_KEY.get(key);
}

export function isSimulationKey(value: string): value is SimulationKey {
  return BY_KEY.has(value);
}

export function getSimulationMode(
  definition: SimulationDefinition,
  modeId: string | undefined,
): SimulationModeDefinition {
  return definition.modes.find((mode) => mode.id === modeId) ?? definition.modes[0];
}

/** Parse the URL query into raw values; clamping stays in the mode. */
export function readSimulationSearch(
  mode: SimulationModeDefinition,
  search: Readonly<Record<string, string | string[] | undefined>>,
): ParameterValues {
  const raw: ParameterValues = {};
  for (const spec of mode.parameters) {
    const queryValue = search[spec.name];
    const value = Array.isArray(queryValue) ? queryValue[0] : queryValue;
    if (value === undefined || value === '') continue;

    if (spec.kind === 'range') {
      const numeric = Number(value);
      if (Number.isFinite(numeric)) raw[spec.name] = numeric;
      continue;
    }
    if (spec.kind === 'select') {
      const option = spec.options.find((candidate) => String(candidate.value) === value);
      if (option !== undefined) raw[spec.name] = option.value;
      continue;
    }
    if (spec.kind === 'switch') {
      raw[spec.name] = value === '1' || value === 'true' || value === 'on';
      continue;
    }
    const colors = value.split(',');
    if (
      colors.length >= 4
      && colors.length <= 6
      && colors.every((color) => color in BAND_LABEL)
    ) {
      raw[spec.name] = colors;
    }
  }
  return raw;
}

/** Serialise the current state for deep links; defaults are always explicit. */
export function buildSimulationSearch(
  definition: SimulationDefinition,
  mode: SimulationModeDefinition,
  params: ParameterValues,
): string {
  const search = new URLSearchParams();
  if (mode.id !== definition.modes[0].id) search.set('view', mode.id);
  for (const spec of mode.parameters) {
    const value = params[spec.name];
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) search.set(spec.name, value.join(','));
    else if (typeof value === 'boolean') search.set(spec.name, value ? '1' : '0');
    else search.set(spec.name, String(value));
  }
  return search.toString();
}

export function formatParameterValue(spec: ParameterSpec, value: unknown): string {
  if (typeof value !== 'number') return value === undefined ? '—' : String(value);
  if (spec.kind === 'range') {
    if (spec.quantity !== undefined) return formatQuantity(value, spec.quantity);
    if (spec.unit !== undefined) return `${formatNumber(value)} ${spec.unit}`;
  }
  return formatNumber(value);
}

export const SIMULATION_TOPIC_TAGS = [
  'dasar-komponen',
  'hukum-ohm',
  'rangkaian',
  'daya-energi',
  'pengukuran',
  'instalasi',
  'proteksi',
] as const;