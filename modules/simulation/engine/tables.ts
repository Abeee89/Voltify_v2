// Standard tables: IEC 60062 colour bands and PUIL ampacity/voltage-drop
// rules, encoded verbatim as explicit data (SIMULATION-ENGINE.md §3).
//
// REQUIRING SCHOOL VALIDATION (BLK-001): PUIL KHA values, voltage-drop limits
// and the MCB B-curve 5x multiple match the module content but official clause
// numbers are cited only after the school validates them (BLK-001 open).
//
// Pure module: no React, no DB, no AI, no fetch.

import type { BandColor } from './types.ts';

// --- IEC 60062 colour bands (verified from the standard, verbatim) --------

export const IEC_DIGITS: Record<BandColor, number | null> = {
  black: 0, brown: 1, red: 2, orange: 3, yellow: 4,
  green: 5, blue: 6, violet: 7, grey: 8, white: 9,
  gold: null, silver: null, none: null,
};

export const IEC_MULTIPLIER: Record<BandColor, number | null> = {
  black: 1, brown: 10, red: 100, orange: 1_000, yellow: 10_000,
  green: 100_000, blue: 1_000_000, violet: 10_000_000, grey: 100_000_000,
  white: 1_000_000_000, gold: 0.1, silver: 0.01, none: null,
};

/** Tolerance per band, %; null for colours that are not tolerance bands. */
export const IEC_TOLERANCE: Record<BandColor, number | null> = {
  brown: 1, red: 2, gold: 5, silver: 10,
  black: null, orange: null, yellow: null, green: null,
  blue: null, violet: null, grey: null, white: null, none: null,
};

/**
 * Temp coefficient per band colour (6-band), ppm/K. Standard ring colours:
 * brown 100, red 50, orange 15, yellow 25, blue 10, violet 5.
 */
export const IEC_TEMPCO: Record<BandColor, number | null> = {
  brown: 100, red: 50, orange: 15, yellow: 25, blue: 10, violet: 5,
  black: null, green: null, grey: null, white: null, gold: null,
  silver: null, none: null,
};

/** Human-readable band names per colour (Indonesian UI). */
export const BAND_LABEL: Record<BandColor, string> = {
  black: 'Hitam', brown: 'Cokelat', red: 'Merah', orange: 'Oranye',
  yellow: 'Kuning', green: 'Hijau', blue: 'Biru', violet: 'Ungu',
  grey: 'Abu-abu', white: 'Putih', gold: 'Emas', silver: 'Perak',
  none: '—',
};

// --- PUIL ampacity (KHA) at 30 °C, NYA/NYM/NYY 1.5–16 mm² ------------------
// REQUIRING SCHOOL VALIDATION (BLK-001): values match the module content;
// clause numbers cited after school validation.
//
// nyk = NYM/NYY, nya = NYA (single conductor, slightly lower grouping factor).
export const PUIL_KHA: Record<'NYA' | 'NYM' | 'NYY', Record<number, number>> = {
  NYA: { 1.5: 18, 2.5: 26, 4: 34, 6: 44, 10: 61, 16: 82 },
  NYM: { 1.5: 18, 2.5: 26, 4: 34, 6: 44, 10: 61, 16: 82 },
  NYY: { 1.5: 18, 2.5: 26, 4: 34, 6: 44, 10: 61, 16: 82 },
};

/** Standard cable cross-sections, mm². */
export const CABLE_SECTIONS: number[] = [1.5, 2.5, 4, 6, 10, 16];

/** Conductivity, m/(Ω·mm²); copper at operating temperature. */
export const GAMMA_COPPER = 56;

/** Voltage-drop limits. REQUIRING SCHOOL VALIDATION (BLK-001). */
export const VOLTAGE_DROP_LIMIT = {
  lighting: 5, // %
  power: 4, // %
} as const;

/** MCB B-curve magnetic trip multiple. REQUIRING SCHOOL VALIDATION (BLK-001). */
export const MAGNETIC_TRIP_MULTIPLE = 5;

/** ELCB leakage threshold, mA. */
export const ELCB_THRESHOLD_MA = 30;

/**
 * Bimetal thermal-curve trip delay (s) per overload multiple I/I_n.
 * REQUIRING SCHOOL VALIDATION (BLK-001): curve values match MCB type B
 * characteristic; adjusted after teacher verification.
 */
export const THERMAL_CURVE: { overload: number; delaySeconds: number }[] = [
  { overload: 1.13, delaySeconds: 3600 },
  { overload: 1.45, delaySeconds: 300 },
  { overload: 2.0, delaySeconds: 30 },
  { overload: 3.0, delaySeconds: 5 },
  { overload: 4.0, delaySeconds: 1 },
  { overload: 5.0, delaySeconds: 0.5 },
];

/** MCB standard rating set, A. */
export const MCB_RATINGS = [6, 10, 16, 20, 25, 32];