'use client';

import type { WiringInput, WiringResult } from '@/modules/simulation/engine/types';
import type { SceneInteractionProps } from './types';

const TOPOLOGIES: WiringInput['topology'][] = ['one-way', 'two-way', 'intermediate'];
const MIN_SWITCHES: Record<WiringInput['topology'], number> = {
  'one-way': 1,
  'two-way': 2,
  intermediate: 3,
};

export function WiringScene({
  params,
  result,
  reducedMotion,
  onSceneKeyDown,
}: SceneInteractionProps & { params: WiringInput; result: WiringResult }) {
  const topology = TOPOLOGIES.includes(params.topology) ? params.topology : 'one-way';
  const n = MIN_SWITCHES[topology];

  const label = `Instalasi penerangan ${topology}. Lampu ${result.lampOn ? 'nyala' : 'mati'}. ${result.tripped ? `Gangguan fasa–netral terdeteksi pada ${result.offendingConductor}.` : 'Sistem aman.'}`;

  const getTopologyLabel = (t: WiringInput['topology']): string => {
    const labels: Record<WiringInput['topology'], string> = {
      'one-way': 'Satu arah',
      'two-way': 'Dua arah',
      intermediate: 'Intermediate',
    };
    return labels[t];
  };

  const getSwitchLabel = (index: number): string => {
    return `S${index + 1}`;
  };

  const getSwitchState = (state: boolean): string => {
    return state ? 'ON' : 'OFF';
  };

  return (
    <svg
      viewBox="0 0 600 400"
      role="img"
      tabIndex={0}
      aria-label={label}
      onKeyDown={onSceneKeyDown}
      className="mx-auto h-auto w-full max-w-2xl text-text"
    >
      <title>{label}</title>
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {/* Ceiling */}
        <line x1="50" y1="50" x2="550" y2="50" />

        {/* Phase wire (Fasa) */}
        <line x1="100" y1="50" x2="100" y2="100" />
        <line x1="100" y1="100" x2="150" y2="100" />
        {topology === 'two-way' && <line x1="150" y1="100" x2="200" y2="50" />}

        {/* Neutral wire (Netral) */}
        <line x1="500" y1="50" x2="500" y2="100" />
        <line x1="500" y1="100" x2="450" y2="100" />
        {topology === 'two-way' && <line x1="450" y1="100" x2="400" y2="50" />}

        {/* Switches */}
        {topology === 'one-way' && (
          <>
            <line x1="150" y1="100" x2="150" y2="150" />
            <circle cx="150" cy="150" r="8" fill={params.switches[0] ? 'currentColor' : 'none'} />
            <line x1="150" y1="150" x2="150" y2="200" />
          </>
        )}

        {topology === 'two-way' && (
          <>
            <line x1="150" y1="100" x2="150" y2="150" />
            <circle cx="150" cy="150" r="8" fill={params.switches[0] ? 'currentColor' : 'none'} />
            <line x1="150" y1="150" x2="150" y2="200" />

            <line x1="200" y1="50" x2="200" y2="100" />
            <line x1="200" y1="100" x2="200" y2="150" />
            <circle cx="200" cy="150" r="8" fill={params.switches[1] ? 'currentColor' : 'none'} />
            <line x1="200" y1="150" x2="200" y2="200" />
          </>
        )}

        {topology === 'intermediate' && (
          <>
            <line x1="150" y1="100" x2="150" y2="150" />
            <circle cx="150" cy="150" r="8" fill={params.switches[0] ? 'currentColor' : 'none'} />
            <line x1="150" y1="150" x2="150" y2="200" />

            <line x1="200" y1="50" x2="200" y2="100" />
            <line x1="200" y1="100" x2="200" y2="150" />
            <circle cx="200" cy="150" r="8" fill={params.switches[1] ? 'currentColor' : 'none'} />
            <line x1="200" y1="150" x2="200" y2="200" />

            <line x1="250" y1="50" x2="250" y2="100" />
            <line x1="250" y1="100" x2="250" y2="150" />
            <circle cx="250" cy="150" r="8" fill={params.switches[2] ? 'currentColor' : 'none'} />
            <line x1="250" y1="150" x2="250" y2="200" />
          </>
        )}

        {/* Wire to lamp */}
        {topology === 'one-way' && <line x1="150" y1="200" x2="150" y2="250" />}
        {topology === 'two-way' && <line x1="200" y1="200" x2="200" y2="250" />}
        {topology === 'intermediate' && <line x1="250" y1="200" x2="250" y2="250" />}

        {/* Lamp */}
        <line x1="150" y1="250" x2="200" y2="300" />
        <line x1="200" y1="300" x2="250" y2="250" />
        <circle cx="200" cy="300" r="20" fill={result.lampOn ? 'currentColor' : 'none'} />
        <line x1="200" y1="280" x2="200" y2="320" />

        {/* Neutral return */}
        {topology === 'one-way' && <line x1="250" y1="250" x2="500" y2="100" />}
        {topology === 'two-way' && <line x1="300" y1="250" x2="500" y2="100" />}
        {topology === 'intermediate' && <line x1="350" y1="250" x2="500" y2="100" />}
      </g>

      <g fill="currentColor" fontSize="14" fontFamily="var(--font-sans)">
        {/* Topology label */}
        <text x="50" y="35" className="fill-text-muted">
          {getTopologyLabel(topology)}
        </text>

        {/* Switch labels */}
        {Array.from({ length: n }).map((_, i) => (
          <text key={i} x={50 + i * 60} y="180">
            {getSwitchLabel(i)}
          </text>
        ))}

        {/* Switch states */}
        {Array.from({ length: n }).map((_, i) => (
          <text key={i} x={50 + i * 60} y="170" fill={params.switches[i] ? 'currentColor' : 'none'}>
            {getSwitchState(params.switches[i])}
          </text>
        ))}

        {/* Lamp label */}
        <text x="200" y="340" textAnchor="middle">
          Lampu
        </text>
        <text x="200" y="358" textAnchor="middle" fill={result.lampOn ? 'currentColor' : 'none'}>
          {result.lampOn ? 'NYALA' : 'MATI'}
        </text>

        {/* Phase/Neutral labels */}
        <text x="90" y="40" textAnchor="middle" className="fill-text-muted">
          Fasa
        </text>
        <text x="510" y="40" textAnchor="middle" className="fill-text-muted">
          Netral
        </text>

        {/* Fault indicator */}
        {result.tripped && (
          <text x="300" y="380" fill="#ef4444">
            GAGAL: {result.offendingConductor} terganggu
          </text>
        )}
      </g>
    </svg>
  );
}
