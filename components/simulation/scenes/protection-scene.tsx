import { formatNumber, formatQuantity } from '@/modules/simulation/engine/units';
import type { ProtectionInput, ProtectionResult } from '@/modules/simulation/engine/types';
import type { SceneInteractionProps } from './types';

const LOAD_LABEL: Record<ProtectionInput['loadState'], string> = {
  off: 'Mati',
  normal: 'Normal',
  overload: 'Beban lebih',
  short: 'Hubung pendek',
};

const TRIP_LABEL: Record<ProtectionResult['tripType'], string> = {
  none: 'tidak ada',
  thermal: 'termal',
  magnetic: 'magnetik',
  elcb: 'ELCB',
};

export function ProtectionScene({
  params,
  result,
  hazardMode,
  onSceneKeyDown,
}: SceneInteractionProps & { params: ProtectionInput; result: ProtectionResult }) {
  const tripped = result.tripState === 'tripped';
  const showTrip = hazardMode && tripped;
  const delay = formatQuantity(result.tripDelay, 'time');
  const label = `Pengaman MCB ${params.ratedCurrent} A, beban ${LOAD_LABEL[params.loadState]}, faktor ${formatNumber(params.loadMultiplier)}, arus bocor ${params.leakageMa} mA. Keadaan ${tripped ? 'trip' : 'tertutup'}${tripped ? ` oleh ${TRIP_LABEL[result.tripType]}` : ''}.${showTrip ? ' Peringatan K3: pengaman trip.' : ''}`;

  return (
    <svg
      viewBox="0 0 440 260"
      role="img"
      tabIndex={0}
      aria-label={label}
      onKeyDown={onSceneKeyDown}
      className={`mx-auto h-auto w-full max-w-2xl ${showTrip ? 'text-warning' : 'text-text'}`}
    >
      <title>{label}</title>
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <rect x="80" y="72" width="130" height="130" rx="10" className="fill-surface" />
        <rect x="230" y="72" width="130" height="130" rx="10" className="fill-surface" />
        <line x1="145" y1="96" x2={tripped ? '122' : '145'} y2={tripped ? '140' : '178'} strokeWidth="5" />
        <circle cx="145" cy="178" r="7" className="fill-current" />
        <path d="M250 112 H340 M250 152 H340" strokeWidth="2" className="stroke-text-muted" />
        <circle cx="295" cy="132" r="16" className="fill-primary-soft" />
        {showTrip ? (
          <path d="M295 96 l-8 20 h12 l-6 20" className="stroke-warning" strokeWidth="2.5" />
        ) : null}
      </g>
      <g fill="currentColor" fontSize="12" fontFamily="var(--font-sans)">
        <text x="145" y="56" textAnchor="middle" fontWeight="600">
          MCB {params.ratedCurrent} A
        </text>
        <text x="145" y="224" textAnchor="middle">
          {tripped ? `Trip ${TRIP_LABEL[result.tripType]}` : 'Tertutup'}
        </text>
        <text x="295" y="56" textAnchor="middle" fontWeight="600">
          ELCB
        </text>
        <text x="295" y="224" textAnchor="middle">
          {params.leakageMa >= 30 ? 'Bocor ≥ 30 mA' : 'Bocor normal'}
        </text>
        <text x="220" y="246" textAnchor="middle" className="fill-text-muted">
          Beban {LOAD_LABEL[params.loadState]} · tunda {delay}
        </text>
      </g>
    </svg>
  );
}