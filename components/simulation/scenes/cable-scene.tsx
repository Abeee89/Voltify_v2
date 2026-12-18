import {
  formatNumber,
  formatPercent,
  formatQuantity,
} from '@/modules/simulation/engine/units';
import type { CableInput, CableResult } from '@/modules/simulation/engine/types';
import type { SceneInteractionProps } from './types';

const RULE_LABEL: Record<CableResult['violatedRule'], string> = {
  ib_gt_in: 'Arus beban melebihi KHA',
  in_gt_iz: 'Nilai pengaman melebihi KHA',
  dv_over: 'Susut tegangan melebihi batas',
  none: 'Tidak ada pelanggaran',
};

export function CableScene({
  params,
  result,
  hazardMode,
  onSceneKeyDown,
}: SceneInteractionProps & { params: CableInput; result: CableResult }) {
  const iz = formatQuantity(result.iz, 'current');
  const drop = formatQuantity(result.voltageDrop, 'voltage');
  const dropPercent = formatPercent(result.voltageDropPercent);
  const safe = result.verdict === 'safe';
  const hot = hazardMode && result.overheated;
  const tone = !safe ? (hot ? 'text-danger' : 'text-warning') : 'text-success';
  const label = `Kabel ${params.cableType} ${formatNumber(params.crossSection)} mm², panjang ${params.length} m, arus beban ${formatQuantity(params.loadCurrent, 'current')}. KHA ${iz}, susut tegangan ${drop} (${dropPercent}). Keputusan: ${safe ? 'aman' : 'tidak aman'} — ${RULE_LABEL[result.violatedRule]}.${hot ? ' Konduktor terlalu panas.' : ''}`;

  return (
    <svg
      viewBox="0 0 440 260"
      role="img"
      tabIndex={0}
      aria-label={label}
      onKeyDown={onSceneKeyDown}
      className={`mx-auto h-auto w-full max-w-2xl ${tone}`}
    >
      <title>{label}</title>
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <rect x="70" y="86" width="300" height="78" rx="12" className="fill-surface" />
        <circle cx="125" cy="125" r="25" className={hot ? 'fill-danger-soft' : 'fill-primary-soft'} />
        <circle cx="125" cy="125" r="11" className="fill-current" />
        <path d="M190 104 H330 M190 146 H330" strokeWidth="2" className="stroke-text-muted" />
        <path d="M70 86 l-18 -16 M370 164 l18 16" strokeWidth="2" className="stroke-text-muted" />
      </g>
      <g fill="currentColor" fontSize="12" fontFamily="var(--font-sans)">
        <text x="220" y="42" textAnchor="middle" fontWeight="600">
          {params.cableType} {formatNumber(params.crossSection)} mm² · {params.length} m
        </text>
        <text x="220" y="62" textAnchor="middle" className="fill-text-muted">
          I_b = {formatQuantity(params.loadCurrent, 'current')} · I_z = {iz}
        </text>
        <text x="220" y="198" textAnchor="middle">
          ΔV = {drop} ({dropPercent})
        </text>
        <text x="220" y="222" textAnchor="middle" fontWeight="600">
          {safe ? 'Aman' : 'Tidak aman'} · {RULE_LABEL[result.violatedRule]}
        </text>
        <text x="220" y="246" textAnchor="middle" className="fill-text-muted">
          {params.nominalVoltage} V · {hazardMode && result.overheated ? 'suhu konduktor tinggi' : 'suhu konduktor normal'}
        </text>
      </g>
    </svg>
  );
}