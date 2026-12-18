import {
  formatKwh,
  formatNumber,
  formatPercent,
  formatQuantity,
} from '@/modules/simulation/engine/units';
import type { TraceRow } from '@/modules/simulation/engine/types';

function formatTraceValue(row: TraceRow): string {
  switch (row.unit) {
    case 'A':
      return formatQuantity(row.value, 'current');
    case 'mA':
      return `${formatNumber(row.value)} mA`;
    case 'V':
      return formatQuantity(row.value, 'voltage');
    case 'Ω':
      return formatQuantity(row.value, 'resistance');
    case 'W':
      return formatQuantity(row.value, 'power');
    case 'var':
      return formatQuantity(row.value, 'reactivePower');
    case 'VA':
      return formatQuantity(row.value, 'apparentPower');
    case 'kWh':
      return formatKwh(row.value);
    case 's':
      return formatQuantity(row.value, 'time');
    case '%':
      return formatPercent(row.value);
    case 'ppm/K':
      return `${formatNumber(row.value)} ppm/K`;
    case 'VA²':
      return `${formatNumber(row.value)} VA²`;
    case 'safe':
    case 'unsafe':
      return row.unit === 'safe' ? 'aman' : 'tidak aman';
    case 'on':
    case 'off':
      return row.unit === 'on' ? 'menyala' : 'mati';
    default:
      return `${formatNumber(row.value)}${row.unit ? ` ${row.unit}` : ''}`;
  }
}

export function FormulaPanel({ trace }: { trace: readonly TraceRow[] }) {
  return (
    <section
      aria-labelledby="simulation-formula-heading"
      data-testid="simulation-formula-panel"
      className="rounded-lg border border-border-subtle bg-surface p-5"
    >
      <h2 id="simulation-formula-heading" className="text-h3 text-text">
        Panel rumus
      </h2>
      <p className="mt-1 text-small text-text-muted">
        Setiap baris berasal dari jejak perhitungan mesin, bukan dari model bahasa.
      </p>
      <dl className="mt-4 flex flex-col divide-y divide-border-subtle">
        {trace.map((row, index) => (
          <div
            key={`${row.id}-${index}`}
            className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
          >
            <dt className="text-small font-medium text-text">{row.formula}</dt>
            <dd className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-small text-text-muted">
              <span className="font-mono text-caption">{row.substitution}</span>
              <span aria-hidden="true">=</span>
              <output className="font-medium text-text">{formatTraceValue(row)}</output>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}