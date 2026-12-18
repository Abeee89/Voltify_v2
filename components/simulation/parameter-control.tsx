import {
  BAND_COLOR_OPTIONS,
  formatParameterValue,
  type ParameterSpec,
} from '@/modules/simulation/registry';
import {
  IEC_DIGITS,
  IEC_MULTIPLIER,
  IEC_TEMPCO,
  IEC_TOLERANCE,
} from '@/modules/simulation/engine/tables';
import type { BandColor } from '@/modules/simulation/engine/types';

type BandRole = 'digit' | 'multiplier' | 'tolerance' | 'tempco';

function bandRole(index: number, count: number): BandRole {
  if (count === 6) {
    if (index < 3) return 'digit';
    if (index === 3) return 'multiplier';
    if (index === 4) return 'tolerance';
    return 'tempco';
  }
  if (count === 5) {
    if (index < 3) return 'digit';
    if (index === 3) return 'multiplier';
    return 'tolerance';
  }
  if (index < 2) return 'digit';
  if (index === 2) return 'multiplier';
  return 'tolerance';
}

const ROLE_LABEL: Record<BandRole, string> = {
  digit: 'angka',
  multiplier: 'pengali',
  tolerance: 'toleransi',
  tempco: 'suhu',
};

function defaultBand(index: number, count: number): BandColor {
  const role = bandRole(index, count);
  if (role === 'digit') return index === 0 ? 'brown' : 'black';
  if (role === 'multiplier') return 'brown';
  if (role === 'tolerance') return 'gold';
  return 'brown';
}

function allowedColors(role: BandRole): readonly { value: BandColor; label: string }[] {
  return BAND_COLOR_OPTIONS.filter(({ value }) => {
    if (role === 'digit') return IEC_DIGITS[value] !== null;
    if (role === 'multiplier') return IEC_MULTIPLIER[value] !== null;
    if (role === 'tolerance') return IEC_TOLERANCE[value] !== null;
    return IEC_TEMPCO[value] !== null;
  });
}

function resizeBands(current: BandColor[], count: number): BandColor[] {
  const next = current.slice(0, count);
  while (next.length < count) next.push(defaultBand(next.length, count));
  return next;
}

export interface ParameterControlProps {
  spec: ParameterSpec;
  value: unknown;
  onChange: (next: unknown) => void;
  onKeyActivity?: (active: boolean) => void;
}

export function ParameterControl({ spec, value, onChange, onKeyActivity }: ParameterControlProps) {
  if (spec.kind === 'bands') {
    const colors: BandColor[] = Array.isArray(value) ? (value as BandColor[]) : ['brown', 'black', 'red', 'gold'];
    const count = colors.length >= 4 && colors.length <= 6 ? colors.length : 4;
    return (
      <div className="flex flex-col gap-2" data-testid={`control-${spec.name}`}>
        <label htmlFor={`sim-${spec.name}-count`} className="text-small font-medium text-text">
          {spec.label}
        </label>
        <select
          id={`sim-${spec.name}-count`}
          className="h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-body text-text"
          value={count}
          onChange={(event) => onChange(resizeBands(colors as BandColor[], Number(event.target.value)))}
          onKeyDown={() => onKeyActivity?.(true)}
          onKeyUp={() => onKeyActivity?.(false)}
        >
          {spec.counts.map((option) => (
            <option key={option} value={option}>
              {option} pita
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-2">
          {Array.from({ length: count }, (_, index) => {
            const role = bandRole(index, count);
            const options = allowedColors(role);
            const selected = colors[index] ?? defaultBand(index, count);
            const id = `sim-${spec.name}-${index}`;
            return (
              <div key={id} className="flex flex-col gap-1">
                <label htmlFor={id} className="text-caption text-text-muted">
                  Pita {index + 1} · {ROLE_LABEL[role]}
                </label>
                <select
                  id={id}
                  className="h-11 w-full rounded-md border border-border-strong bg-surface px-2 text-small text-text"
                  value={selected}
                  onChange={(event) => {
                    const next = [...colors];
                    next[index] = event.target.value as BandColor;
                    onChange(resizeBands(next, count));
                  }}
                  onKeyDown={() => onKeyActivity?.(true)}
                  onKeyUp={() => onKeyActivity?.(false)}
                >
                  {options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const id = `sim-${spec.name}`;

  if (spec.kind === 'select') {
    const current = value === undefined ? '' : String(value);
    return (
      <div className="flex flex-col gap-2" data-testid={`control-${spec.name}`}>
        <label htmlFor={id} className="text-small font-medium text-text">
          {spec.label}
        </label>
        <select
          id={id}
          className="h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-body text-text"
          value={current}
          onChange={(event) => {
            const option = spec.options.find((candidate) => String(candidate.value) === event.target.value);
            if (option !== undefined) onChange(option.value);
          }}
          onKeyDown={() => onKeyActivity?.(true)}
          onKeyUp={() => onKeyActivity?.(false)}
        >
          {spec.options.map((option) => (
            <option key={String(option.value)} value={String(option.value)}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  if (spec.kind === 'switch') {
    return (
      <label
        htmlFor={id}
        className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-body text-text"
        data-testid={`control-${spec.name}`}
      >
        <span>{spec.label}</span>
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
          onKeyDown={() => onKeyActivity?.(true)}
          onKeyUp={() => onKeyActivity?.(false)}
          className="size-5 accent-[var(--primary)]"
        />
      </label>
    );
  }

  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : spec.min;
  const display = formatParameterValue(spec, numeric);
  const isLog = spec.scale === 'log' && spec.min > 0;
  const position = isLog
    ? Math.round(
        (Math.log(numeric / spec.min) / Math.log(spec.max / spec.min)) * 1000,
      )
    : numeric;
  const min = isLog ? 0 : spec.min;
  const max = isLog ? 1000 : spec.max;
  const step = isLog ? 1 : spec.step;

  return (
    <div className="flex flex-col gap-2" data-testid={`control-${spec.name}`}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-small font-medium text-text">
          {spec.label}
        </label>
        <output htmlFor={id} className="text-small font-medium text-text-muted">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, position))}
        aria-valuetext={display}
        className="h-11 w-full accent-[var(--primary)]"
        onChange={(event) => {
          const nextPosition = Number(event.target.value);
          if (isLog) {
            const raw = spec.min * (spec.max / spec.min) ** (nextPosition / 1000);
            const snapped = Math.round(raw / spec.step) * spec.step;
            onChange(Math.min(spec.max, Math.max(spec.min, snapped)));
          } else {
            onChange(nextPosition);
          }
        }}
        onKeyDown={() => onKeyActivity?.(true)}
        onKeyUp={() => onKeyActivity?.(false)}
      />
      <div className="flex justify-between text-caption text-text-muted" aria-hidden="true">
        <span>{formatParameterValue(spec, spec.min)}</span>
        <span>{formatParameterValue(spec, spec.max)}</span>
      </div>
    </div>
  );
}