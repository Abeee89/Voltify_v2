// SI units, deterministic prefix selection and Indonesian display formatting
// (C03-01). The layer formats, it never computes physics (SIMULATION-ENGINE.md §2).
// Indonesian decimal comma, e.g. 40,9 mA.

export type Quantity =
  | 'voltage'
  | 'current'
  | 'resistance'
  | 'power'
  | 'energy'
  | 'time'
  | 'frequency'
  | 'capacitance'
  | 'reactivePower'
  | 'apparentPower';

interface UnitDef {
  symbol: string;
  prefix: number; // 10^; 0 = none
  max: number; // inclusive value bound for this prefix tier
}

// SI prefix tiers per quantity, deterministic nearest-conventional selection.
const TIERS: Record<Quantity, UnitDef[]> = {
  voltage: [
    { symbol: 'mV', prefix: -3, max: 0.999 },
    { symbol: 'V', prefix: 0, max: 999.999 },
    { symbol: 'kV', prefix: 3, max: Infinity },
  ],
  current: [
    { symbol: 'µA', prefix: -6, max: 0.000_999 },
    { symbol: 'mA', prefix: -3, max: 0.999 },
    { symbol: 'A', prefix: 0, max: Infinity },
  ],
  resistance: [
    { symbol: 'Ω', prefix: 0, max: 999.999 },
    { symbol: 'kΩ', prefix: 3, max: 999_999 },
    { symbol: 'MΩ', prefix: 6, max: Infinity },
  ],
  power: [
    { symbol: 'mW', prefix: -3, max: 0.999 },
    { symbol: 'W', prefix: 0, max: 999.999 },
    { symbol: 'kW', prefix: 3, max: Infinity },
  ],
  energy: [
    { symbol: 'mJ', prefix: -3, max: 0.999 },
    { symbol: 'J', prefix: 0, max: 999.999 },
    { symbol: 'kJ', prefix: 3, max: Infinity },
  ],
  time: [
    { symbol: 'ms', prefix: -3, max: 0.999 },
    { symbol: 's', prefix: 0, max: 59.999 },
    { symbol: 'min', prefix: 0, max: Infinity },
  ],
  frequency: [{ symbol: 'Hz', prefix: 0, max: Infinity }],
  capacitance: [
    { symbol: 'nF', prefix: -9, max: 0.000_000_999 },
    { symbol: 'µF', prefix: -6, max: 0.000_999 },
    { symbol: 'mF', prefix: -3, max: Infinity },
  ],
  reactivePower: [
    { symbol: 'var', prefix: 0, max: 999.999 },
    { symbol: 'kvar', prefix: 3, max: Infinity },
  ],
  apparentPower: [
    { symbol: 'VA', prefix: 0, max: 999.999 },
    { symbol: 'kVA', prefix: 3, max: Infinity },
  ],
};

/** 3 significant figures, Indonesian decimal comma; no trailing zeros. */
export function formatQuantity(value: number, quantity: Quantity, digits = 3): string {
  if (!Number.isFinite(value)) return '—';
  const tier = TIERS[quantity].find((t) => Math.abs(value) <= t.max) ?? TIERS[quantity][TIERS[quantity].length - 1];
  const scaled = value / 10 ** tier.prefix;
  return `${formatNumber(scaled, digits)} ${tier.symbol}`;
}

/** Pure number with 3 significant figures, comma decimal separator. */
export function formatNumber(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = Number(value.toPrecision(digits));
  return String(rounded).replace('.', ',');
}

/** Expose the selected prefix symbol; the UI uses it for axis labels. */
export function prefixSymbol(quantity: Quantity, value: number): string {
  const tier = TIERS[quantity].find((t) => Math.abs(value) <= t.max) ?? TIERS[quantity][TIERS[quantity].length - 1];
  return tier.symbol;
}

/** kWh register display: fixed 3 decimals, comma separator (energy only). */
export function formatKwh(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return `${value.toFixed(3).replace('.', ',')} kWh`;
}

/** Percentage display with one decimal, comma separator. */
export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return `${value.toFixed(1).replace('.', ',')} %`;
}