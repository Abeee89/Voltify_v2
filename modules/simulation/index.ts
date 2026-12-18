// Simulation module public entry (C03-03, FR-SIM-001..010).
// The page imports only this file (SIMULATION-MODULES.md §2); the engine
// module graph stays leaf — engine/** imports its own files only.

export { engineVersion } from './engine/version.ts';

// --- Engine computes --------------------------------------------------------

export {
  computeOhmLaw,
  computeResistor,
} from './engine/resistor.ts';
export {
  computeCircuit,
  computeKirchhoff,
} from './engine/circuit.ts';
export {
  computeProtection,
} from './engine/protection.ts';
export {
  computeCable,
} from './engine/cable.ts';
export {
  computeMeter,
} from './engine/meter.ts';
export {
  computeWiring,
} from './engine/wiring.ts';
export {
  computePower,
  computeCapacitor,
} from './engine/power.ts';

// --- Harness ----------------------------------------------------------------

export {
  clampOhmLaw,
  clampResistor,
  clampCircuit,
  clampKirchhoff,
  clampPower,
  clampMeter,
  clampCable,
  clampProtection,
  clampWiring,
  clampCapacitor,
  BOUNDARIES,
} from './harness/clamp.ts';
export type { ClampResult } from './harness/clamp.ts';
export {
  toSnapshot,
  snapshotBytes,
  SNAPSHOT_MAX_BYTES,
} from './harness/snapshot.ts';
export type { SimulationSnapshot } from './harness/snapshot.ts';

// --- Shared types -----------------------------------------------------------

export type {
  SimulationKey,
  SimulationInput,
  SimulationResult,
  FormulaId,
  TraceRow,
  SimFlags,
  OhmLawInput,
  OhmLawResult,
  ResistorInput,
  ResistorResult,
  CircuitInput,
  CircuitResult,
  KirchhoffInput,
  KirchhoffResult,
  ProtectionInput,
  ProtectionResult,
  CableInput,
  CableResult,
  MeterInput,
  MeterResult,
  WiringInput,
  WiringResult,
  PowerInput,
  PowerResult,
  CapacitorInput,
  CapacitorResult,
  BandColor,
  BandSet,
} from './engine/types.ts';
export {
  EngineDomainError,
  EngineCombinationError,
} from './engine/types.ts';

// --- Units and tables -------------------------------------------------------

export {
  formatQuantity,
  formatNumber,
  formatKwh,
  formatPercent,
  prefixSymbol,
} from './engine/units.ts';
export type { Quantity } from './engine/units.ts';
export {
  IEC_DIGITS,
  IEC_MULTIPLIER,
  IEC_TOLERANCE,
  IEC_TEMPCO,
  BAND_LABEL,
  PUIL_KHA,
  CABLE_SECTIONS,
  GAMMA_COPPER,
  VOLTAGE_DROP_LIMIT,
  MAGNETIC_TRIP_MULTIPLE,
  ELCB_THRESHOLD_MA,
  THERMAL_CURVE,
  MCB_RATINGS,
} from './engine/tables.ts';

// --- Formula ids used by the formula panel ----------------------------------

export const formulaIds = {
  ohmCurrent: 'F-OHM-CUR',
  ohmPower: 'F-OHM-POW',
  seriesEq: 'F-SER-EQ',
  parallelEq: 'F-PAR-EQ',
  mixedEq: 'F-MIX-EQ',
  kirchhoffMesh: 'F-KIR-MESH',
  colorValue: 'F-COD-VAL',
  colorTolerance: 'F-COD-TOL',
  colorImax: 'F-COD-IMAX',
  meterDisplay: 'F-MET-DISP',
  protectionThermal: 'F-PRO-THERM',
  protectionMagnetic: 'F-PRO-MAG',
  protectionElcb: 'F-PRO-ELCB',
  cableKha: 'F-CAB-KHA',
  cableDv: 'F-CAB-DV',
  cableDvPct: 'F-CAB-DVPCT',
  cableRule: 'F-CAB-RULE',
  wiringFault: 'F-WIR-FAULT',
  powerP: 'F-POW-P',
  powerQ: 'F-POW-Q',
  powerS: 'F-POW-S',
  powerTriangle: 'F-POW-TRI',
  powerKwh: 'F-POW-KWH',
  capacitorTau: 'F-CAP-TAU',
  capacitorCharge: 'F-CAP-CHG',
  capacitorDischarge: 'F-CAP-DIS',
  range: 'F-RANGE',
  trace: 'F-TRACE-LINE',
} as const;
// --- OP-SIM-01 service -------------------------------------------------------

export {
  recordAttempt,
  getSimulationForStudent,
  recordAttemptSchema,
} from './service.ts';
export type { RecordAttemptInput } from './schema.ts';
