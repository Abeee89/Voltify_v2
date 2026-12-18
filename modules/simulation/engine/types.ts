// Shared engine types, formula ids and result flags (C03-01, FR-SIM-001).
// Pure module: no React, no DB, no AI, no fetch (MODULE-MAP.md §4 rule 6).
// Erasable-syntax only: Node type stripping runs these files directly.

// --- Error classes -------------------------------------------------------

/**
 * Input outside the declared domain (SIMULATION-ENGINE.md §1). The harness
 * clamps first; the engine still asserts so a harness defect fails tests
 * instead of rendering a wrong number.
 */
export class EngineDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EngineDomainError';
  }
}

/**
 * No valid result for the input combination (SIMULATION-VALIDATION.md §6).
 * The UI shows "Perhitungan tidak tersedia untuk kombinasi ini" and keeps
 * the last valid values.
 */
export class EngineCombinationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EngineCombinationError';
  }
}

// --- Formula ids (trace rows the formula panel renders) ------------------

export type FormulaId =
  | 'F-OHM-CUR' // I = V / R
  | 'F-OHM-POW' // P = V * I
  | 'F-SER-EQ' // R_eq = R1 + R2 + R3
  | 'F-PAR-EQ' // 1/R_eq = 1/R1 + 1/R2 + 1/R3
  | 'F-MIX-EQ' // R_eq = (R1 || R2) + R3
  | 'F-KIR-MESH' // mesh equations (two-loop linear system)
  | 'F-COD-VAL' // R = (d1 d2 ...) * 10^multiplier
  | 'F-COD-TOL' // tolerance = +/- tol% from the band table
  | 'F-COD-IMAX' // I_max = sqrt(P_rated / R)
  | 'F-MET-DISP' // display = measured value in the selected range
  | 'F-PRO-THERM' // t_th from the thermal curve table (I/In)
  | 'F-PRO-MAG' // trip when I >= 5 * I_n (B-curve)
  | 'F-PRO-ELCB' // trip when leakage >= 30 mA
  | 'F-CAB-KHA' // I_z from the PUIL ampacity table
  | 'F-CAB-DV' // dV = 2*L*I / (gamma*A)
  | 'F-CAB-DVPCT' // dV% = dV / V_nom * 100
  | 'F-CAB-RULE' // I_b <= I_n <= I_z verdict
  | 'F-WIR-FAULT' // phase-to-neutral fault -> trip + offending conductor
  | 'F-POW-P' // P = V * I * cos(phi)
  | 'F-POW-Q' // Q = V * I * sin(phi)
  | 'F-POW-S' // S = V * I
  | 'F-POW-TRI' // S^2 = P^2 + Q^2
  | 'F-POW-KWH' // E = P * t
  | 'F-CAP-TAU' // tau = R * C
  | 'F-CAP-CHG' // Vc(t) = V0 * (1 - e^(-t/tau))
  | 'F-CAP-DIS' // Vc(t) = V0 * e^(-t/tau)
  | 'F-RANGE' // range-valid check
  | 'F-COD-TEMP' // temperature coefficient from the sixth band
  | 'F-TRACE-LINE'; // wiring path trace

// --- Trace row (formula panel source; UI standard §4) ---------------------

export interface TraceRow {
  id: FormulaId;
  /** Formula in compact math text, e.g. "I = V / R". */
  formula: string;
  /** Substitution, e.g. "9 / 220". */
  substitution: string;
  /** Exact numeric value; formatting happens in the units layer. */
  value: number;
  /** SI unit symbol, e.g. "A". */
  unit: string;
}

// --- Result flags (SIMULATION-ENGINE.md §1 and §4) ------------------------

export interface SimFlags {
  burnt: boolean;
  tripped: boolean;
  overheated: boolean;
  fuseBlown: boolean;
  unsafe: boolean;
  rangeValid: boolean;
}

export const NO_FLAGS: SimFlags = {
  burnt: false,
  tripped: false,
  overheated: false,
  fuseBlown: false,
  unsafe: false,
  rangeValid: true,
};

// --- Tolerance constants (engine constants, not UI claims) ----------------

/** KCL/KVL residual bound, A and V (SIMULATION-VALIDATION.md §4.2, §4.8). */
export const RESIDUAL_EPS = 1e-9;

// --- Simulation inputs -----------------------------------------------------

export interface OhmLawInput {
  voltage: number; // V, [1, 220]
  resistance: number; // ohm, [10, 10000]
}

export interface OhmLawResult extends SimFlags {
  current: number; // A
  power: number; // W
  /** Electron flow direction: -- to + terminal. */
  electronFlow: string;
  trace: TraceRow[];
}

export type BandColor =
  | 'black' | 'brown' | 'red' | 'orange' | 'yellow' | 'green'
  | 'blue' | 'violet' | 'grey' | 'white' | 'gold' | 'silver' | 'none';

/** Band string per IEC 60062; length 4, 5 or 6 (digits+multiplier+[tolerance]+[tempco]). */
export type BandSet = [BandColor, BandColor, BandColor, BandColor]
  | [BandColor, BandColor, BandColor, BandColor, BandColor]
  | [BandColor, BandColor, BandColor, BandColor, BandColor, BandColor];

export interface ResistorInput {
  bands: BandSet;
  voltage: number; // V, [1, 24]
  powerRating: number; // W, one of {0.25, 0.5, 1, 2, 5}
}

export interface ResistorResult extends SimFlags {
  resistance: number; // ohm
  tolerancePercent: number; // %
  /** Absolute tolerance in ohm. */
  toleranceAbs: number;
  iMax: number; // A, max safe current
  power: number; // W, dissipated
  trace: TraceRow[];
  tempcoPpm: number | null; // ppm/K for a six-band resistor, null otherwise
}

export type CircuitTopology = 'series' | 'parallel' | 'mixed';

export interface CircuitInput {
  topology: CircuitTopology;
  voltage: number; // V, [1, 48]
  r1: number; // ohm, [10, 10000]
  r2: number;
  r3: number;
}

export interface CircuitResult extends SimFlags {
  req: number; // ohm
  totalCurrent: number; // A
  branchCurrents: [number, number, number]; // A
  branchVoltages: [number, number, number]; // V
  kclResidual: number; // A
  kvlResidual: number; // V
  trace: TraceRow[];
}

export interface KirchhoffInput {
  v1: number; // V, [1, 24]
  v2: number; // V, [1, 24]
  r1: number; // ohm, [10, 10000]
  r2: number;
  r3: number;
}

export interface KirchhoffResult extends SimFlags {
  /** Mesh currents: i1 mesh 1 (V1-R1-R2), i2 mesh 2 (V2-R3-R2). */
  currents: [number, number]; // A
  /** Branch current through R2 = i1 - i2 (0 means no circulating current). */
  middleCurrent: number; // A
  kvlResiduals: [number, number]; // V
  kclResidual: number; // A
  trace: TraceRow[];
}

export interface ProtectionInput {
  /** Rated current of the MCB, from {6, 10, 16, 20, 25, 32} A. */
  ratedCurrent: number; // A
  /** Load state drives the simulated current value. */
  loadState: 'off' | 'normal' | 'overload' | 'short';
  /** Per-unit load current vs I_n (1.0 at rated). */
  loadMultiplier: number;
  /** Leakage current at the ELCB, mA. */
  leakageMa: number;
  /** Reset request: clears a tripped state. */
  reset: boolean;
}

export interface ProtectionResult extends SimFlags {
  tripState: 'closed' | 'tripped';
  tripType: 'none' | 'thermal' | 'magnetic' | 'elcb';
  /** Thermal trip delay, s. */
  tripDelay: number;
  /** Counter of trips since the simulation started a session. */
  tripCount: number;
  trace: TraceRow[];
}

export interface CableInput {
  cableType: 'NYA' | 'NYM' | 'NYY';
  loadCurrent: number; // I_b, A, [1, 60]
  length: number; // L, m, [1, 200]
  crossSection: number; // A, mm^2 from {1.5, 2.5, 4, 6, 10, 16}
  nominalVoltage: number; // V, {220, 380}
}

export interface CableResult extends SimFlags {
  iz: number; // A, KHA ampacity
  voltageDrop: number; // V
  voltageDropPercent: number; // %
  /** Verdict: safe | unsafe with the violated inequality named. */
  verdict: 'safe' | 'unsafe';
  violatedRule: 'ib_gt_in' | 'in_gt_iz' | 'dv_over' | 'none';
  trace: TraceRow[];
}

export type MeterMode = 'vdc' | 'vac' | 'ohm' | 'ma';

export interface MeterInput {
  mode: MeterMode;
  /** Range select index into the standard range set for the mode. */
  rangeIndex: number;
  /** True measured quantity (V or A or ohm). */
  measured: number;
  /** Probe placement error: measuring current in parallel, voltage in ohm mode, etc. */
  probeError: 'none' | 'voltage_in_ohm' | 'current_in_parallel' | 'ohms_in_live';
}

export interface MeterResult extends SimFlags {
  reading: number | null; // null when suppressed by overload or fuse blow
  overloaded: boolean;
  fuseBlown: boolean;
  range: string; // e.g. "200 mV"
  trace: TraceRow[];
}

export type WiringTopology = 'one-way' | 'two-way' | 'intermediate';

export interface WiringInput {
  topology: WiringTopology;
  /** Switch positions; booleans per switch. */
  switches: boolean[];
  phaseToNeutralFault: boolean;
}

export interface WiringResult extends SimFlags {
  lampOn: boolean;
  faultTripped: boolean;
  offendingConductor: 'fasa' | 'netral' | 'none';
  trace: TraceRow[];
}

export type PowerLoad = 'resistive' | 'inductive';

export interface PowerInput {
  load: PowerLoad;
  voltage: number; // V, [1, 230]
  current: number; // A, [0.1, 10]
  /** Number of simulated 1-hour steps for the kWh register. */
  hoursSteps: number;
}

export interface PowerResult extends SimFlags {
  activePower: number; // W
  reactivePower: number; // var
  apparentPower: number; // VA
  cosPhi: number;
  /** Register advancement for the given steps, kWh. */
  kwh: number;
  trace: TraceRow[];
}

export interface CapacitorInput {
  voltage0: number; // V, [1, 24]
  resistance: number; // ohm, [10, 10000]
  capacitance: number; // uF, [10, 1000]
  mode: 'charge' | 'discharge';
  /** Curve sample count (fixed steps); animation interpolates, never integrates. */
  samples: number;
}

export interface CapacitorPoint {
  t: number; // s
  vc: number; // V
}

export interface CapacitorResult extends SimFlags {
  tau: number; // s
  /** Time to 63.2 % (charge) / 36.8 % (discharge), i.e. tau. */
  tauTime: number; // s
  /** Closed-form Vc at t = tau: V0*0.6321 (charge) / V0*0.3679 (discharge). */
  vcAtTau: number; // V
  curve: CapacitorPoint[];
  trace: TraceRow[];
}

// --- Simulation keys (eight catalog rows + two extension modes) -----------

export type SimulationKey =
  | 'ohm-law'
  | 'resistor-color-code'
  | 'series-parallel'
  | 'power-energy'
  | 'meter-reading'
  | 'cable-sizing'
  | 'protection-device'
  | 'wiring-installation';

export type SimulationInput =
  | OhmLawInput
  | ResistorInput
  | CircuitInput
  | PowerInput
  | MeterInput
  | CableInput
  | ProtectionInput
  | WiringInput;

export type SimulationResult =
  | OhmLawResult
  | ResistorResult
  | CircuitResult
  | PowerResult
  | MeterResult
  | CableResult
  | ProtectionResult
  | WiringResult;

// --- Per-simulation input boundary (harness clamp source; FR-SIM-006) ----

export interface ParamBoundary {
  min: number;
  max: number;
  /** Default value used by the page view model (RD-SIM-01). */
  defaultValue: number;
  /** Optional step for sliders. */
  step?: number;
}

export type SimulationBoundaries = Record<string, ParamBoundary | number[]>;