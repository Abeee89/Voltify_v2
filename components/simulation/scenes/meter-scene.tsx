'use client';

import { formatNumber } from '@/modules/simulation/engine/units';
import type { MeterInput, MeterResult, MeterMode } from '@/modules/simulation/engine/types';
import type { SceneInteractionProps } from './types';

const METER_MODES: MeterMode[] = ['vdc', 'vac', 'ohm', 'ma'];
const PROBE_ERRORS: MeterInput['probeError'][] = ['none', 'voltage_in_ohm', 'current_in_parallel', 'ohms_in_live'];

export function MeterScene({
  params,
  result,
  reducedMotion,
  onSceneKeyDown,
}: SceneInteractionProps & { params: MeterInput; result: MeterResult }) {
  const mode = METER_MODES.includes(params.mode) ? params.mode : 'vdc';
  const probeError = PROBE_ERRORS.includes(params.probeError) ? params.probeError : 'none';

  const displayValue = result.reading ?? 0;
  const displayUnit = result.range;

  const label = `Multimeter ${mode}. Nilai ${displayValue} ${displayUnit}. ${result.fuseBlown ? 'Kesalahan probe: sekring putus.' : result.overloaded ? 'Nilai melebihi batas ukur.' : ''}`;

  const getDisplayValue = (value: number | null): string => {
    if (value === null) return '--';
    return formatNumber(value, 3);
  };

  const getModeLabel = (m: MeterMode): string => {
    const labels: Record<MeterMode, string> = {
      vdc: 'Tegangan DC',
      vac: 'Tegangan AC',
      ohm: 'Hambatan',
      ma: 'Arus',
    };
    return labels[m];
  };

  const getRangeLabel = (index: number): string => {
    return `Range ${index + 1}`;
  };

  return (
    <svg
      viewBox="0 0 400 320"
      role="img"
      tabIndex={0}
      aria-label={label}
      onKeyDown={onSceneKeyDown}
      className="mx-auto h-auto w-full max-w-2xl text-text"
    >
      <title>{label}</title>
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        {/* Multimeter body */}
        <rect x="100" y="50" width="200" height="220" rx="10" />
        {/* Screen */}
        <rect x="115" y="70" width="170" height="80" rx="4" />
        {/* Range selector */}
        <circle cx="100" cy="180" r="40" />
        <line x1="100" y1="180" x2="100" y2="155" />
        <line x1="100" y1="180" x2="75" y2="195" />
        <line x1="100" y1="180" x2="125" y2="195" />
        {/* Ports */}
        <circle cx="115" cy="260" r="15" />
        <circle cx="150" cy="260" r="15" />
        <circle cx="185" cy="260" r="15" />
        <circle cx="220" cy="260" r="15" />
        {/* Wires */}
        <line x1="115" y1="260" x2="180" y2="260" />
        <line x1="150" y1="260" x2="180" y2="260" />
        <line x1="185" y1="260" x2="180" y2="260" />
        <line x1="220" y1="260" x2="180" y2="260" />
        {/* Probe indicator */}
        <circle cx="180" cy="260" r="8" fill={result.fuseBlown ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" />
      </g>

      <g fill="currentColor" fontSize="14" fontFamily="var(--font-sans)">
        {/* Screen display */}
        <text x="200" y="115" textAnchor="middle" fontSize="28" fontWeight="bold">
          {getDisplayValue(displayValue)}
        </text>
        <text x="200" y="145" textAnchor="middle" className="fill-text-muted">
          {displayUnit}
        </text>

        {/* Mode label */}
        <text x="200" y="210" textAnchor="middle">
          {getModeLabel(mode)}
        </text>

        {/* Range selector label */}
        <text x="100" y="235" textAnchor="middle">
          {getRangeLabel(params.rangeIndex)}
        </text>

        {/* Ports label */}
        <text x="115" y="285" textAnchor="middle" fontSize="10" className="fill-text-muted">
          COM
        </text>
        <text x="150" y="285" textAnchor="middle" fontSize="10" className="fill-text-muted">
          VΩmA
        </text>
        <text x="185" y="285" textAnchor="middle" fontSize="10" className="fill-text-muted">
          10A
        </text>
        <text x="220" y="285" textAnchor="middle" fontSize="10" className="fill-text-muted">
          e
        </text>

        {/* Error indicators */}
        {result.fuseBlown && (
          <text x="280" y="90" fill="#ef4444">
            FUSE BLOWN
          </text>
        )}
        {result.overloaded && !result.fuseBlown && (
          <text x="280" y="90" fill="#ef4444">
            OVERLOAD
          </text>
        )}
        {probeError !== 'none' && (
          <text x="280" y="110" fill="#ef4444">
            {probeError}
          </text>
        )}
      </g>
    </svg>
  );
}
