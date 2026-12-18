import {
  formatPercent,
  formatQuantity,
} from '@/modules/simulation/engine/units';
import type { BandColor, ResistorInput, ResistorResult } from '@/modules/simulation/engine/types';
import type { SceneInteractionProps } from './types';

const BAND_FILL: Record<BandColor, string> = {
  black: '#111827',
  brown: '#6b3f1d',
  red: '#dc2626',
  orange: '#ea580c',
  yellow: '#eab308',
  green: '#16a34a',
  blue: '#2563eb',
  violet: '#7c3aed',
  grey: '#6b7280',
  white: '#f8fafc',
  gold: '#c9a227',
  silver: '#9ca3af',
  none: 'transparent',
};

export function ResistorScene({
  params,
  result,
  hazardMode,
  onSceneKeyDown,
}: SceneInteractionProps & { params: ResistorInput; result: ResistorResult }) {
  const r = formatQuantity(result.resistance, 'resistance');
  const tol = formatPercent(result.tolerancePercent);
  const power = formatQuantity(result.power, 'power');
  const iMax = formatQuantity(result.iMax, 'current');
  const tempco = result.tempcoPpm === null ? '' : `, koefisien suhu ${result.tempcoPpm} ppm/K`;
  const label = `Resistor ${params.bands.length} pita: ${r} toleransi ${tol}${tempco}. Daya ${power}, arus aman maksimum ${iMax}.${hazardMode && result.burnt ? ' Resistor terbakar.' : ''}`;
  const burnt = hazardMode && result.burnt;

  return (
    <svg
      viewBox="0 0 440 260"
      role="img"
      tabIndex={0}
      aria-label={label}
      onKeyDown={onSceneKeyDown}
      className={`mx-auto h-auto w-full max-w-2xl ${burnt ? 'text-danger' : 'text-text'}`}
    >
      <title>{label}</title>
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <line x1="40" y1="120" x2="120" y2="120" />
        <line x1="320" y1="120" x2="400" y2="120" />
        <rect
          x="120"
          y="88"
          width="200"
          height="64"
          rx="10"
          className={burnt ? 'fill-danger-soft stroke-danger' : 'fill-surface stroke-current'}
        />
        {params.bands.map((band, index) => (
          <rect
            key={`${band}-${index}`}
            x={148 + index * 26}
            y="88"
            width="14"
            height="64"
            fill={BAND_FILL[band]}
            stroke="none"
          />
        ))}
      </g>
      {burnt ? (
        <g className="fill-danger" fontSize="13" fontWeight="600">
          <text x="220" y="188" textAnchor="middle">
            Terbakar — daya melebihi batas
          </text>
        </g>
      ) : null}
      <g fill="currentColor" fontSize="13" fontFamily="var(--font-sans)">
        <text x="220" y="42" textAnchor="middle" fontWeight="600">
          {r} {tol}
        </text>
        <text x="220" y="62" textAnchor="middle" className="fill-text-muted">
          {params.bands.length} pita · {params.powerRating} W
        </text>
        <text x="220" y="224" textAnchor="middle">
          Daya {power}
        </text>
        <text x="220" y="244" textAnchor="middle" className="fill-text-muted">
          I_max {iMax}
          {tempco}
        </text>
      </g>
    </svg>
  );
}