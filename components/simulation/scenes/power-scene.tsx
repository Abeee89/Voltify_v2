import {
  formatKwh,
  formatNumber,
  formatQuantity,
} from '@/modules/simulation/engine/units';
import type {
  CapacitorInput,
  CapacitorResult,
  PowerInput,
  PowerResult,
} from '@/modules/simulation/engine/types';
import type { SceneInteractionProps } from './types';

type PowerSceneProps = SceneInteractionProps & {
  modeId: string;
  params: PowerInput | CapacitorInput;
  result: PowerResult | CapacitorResult;
};

export function PowerScene({
  modeId,
  params,
  result,
  onSceneKeyDown,
}: PowerSceneProps) {
  if (modeId === 'capacitor') {
    const p = params as CapacitorInput;
    const r = result as CapacitorResult;
    const maxT = r.curve[r.curve.length - 1]?.t ?? 1;
    const maxV = Math.max(r.curve[0]?.vc ?? 0, p.voltage0, 1);
    const points = r.curve
      .map((point) => {
        const x = 60 + (point.t / maxT) * 340;
        const y = 220 - (point.vc / maxV) * 170;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');
    const tau = formatQuantity(r.tau, 'time');
    const vcTau = formatQuantity(r.vcAtTau, 'voltage');
    const label = `${p.mode === 'charge' ? 'Pengisian' : 'Pengosongan'} kapasitor. Tegangan awal ${formatQuantity(p.voltage0, 'voltage')}, hambatan ${formatQuantity(p.resistance, 'resistance')}, kapasitansi ${formatQuantity(p.capacitance * 1e-6, 'capacitance')}. Konstanta waktu ${tau}, tegangan pada tau ${vcTau}.`;

    return (
      <svg
        viewBox="0 0 440 260"
        role="img"
        tabIndex={0}
        aria-label={label}
        onKeyDown={onSceneKeyDown}
        className="mx-auto h-auto w-full max-w-2xl text-text"
      >
        <title>{label}</title>
        <g fill="none" stroke="currentColor" strokeWidth="2" className="text-text-muted">
          <line x1="60" y1="220" x2="410" y2="220" />
          <line x1="60" y1="220" x2="60" y2="40" />
        </g>
        <polyline
          points={points}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-primary"
        />
        <line
          x1={60 + (r.tau / maxT) * 340}
          y1="40"
          x2={60 + (r.tau / maxT) * 340}
          y2="220"
          strokeDasharray="4 4"
          strokeWidth="1.5"
          className="stroke-warning"
        />
        <g fill="currentColor" fontSize="12" fontFamily="var(--font-sans)">
          <text x="60" y="34">Vc (V)</text>
          <text x="402" y="242" textAnchor="end">t (s)</text>
          <text x="400" y="56" textAnchor="end" fontWeight="600">
            τ = {tau}
          </text>
          <text x="400" y="74" textAnchor="end" className="fill-text-muted">
            Vc(τ) = {vcTau}
          </text>
          <text x="70" y="56">
            {p.mode === 'charge' ? 'Mengisi' : 'Mengosongkan'} · C = {formatNumber(p.capacitance)} µF
          </text>
        </g>
      </svg>
    );
  }

  const p = params as PowerInput;
  const r = result as PowerResult;
  const active = formatQuantity(r.activePower, 'power');
  const reactive = formatQuantity(r.reactivePower, 'reactivePower');
  const apparent = formatQuantity(r.apparentPower, 'apparentPower');
  const kwh = formatKwh(r.kwh);
  const label = `Segitiga daya untuk beban ${p.load === 'resistive' ? 'resistif' : 'induktif'}. Daya aktif ${active}, reaktif ${reactive}, semu ${apparent}, cos phi ${formatNumber(r.cosPhi)}. Energi ${kwh}.`;
  const qHeight = r.reactivePower > 0 ? 90 : 0;

  return (
    <svg
      viewBox="0 0 440 260"
      role="img"
      tabIndex={0}
      aria-label={label}
      onKeyDown={onSceneKeyDown}
      className="mx-auto h-auto w-full max-w-2xl text-text"
    >
      <title>{label}</title>
      <g fill="none" strokeWidth="3" strokeLinecap="round">
        <line x1="55" y1="200" x2="330" y2="200" className="stroke-primary" />
        <line x1="330" y1="200" x2="330" y2={200 - qHeight} className="stroke-warning" />
        <line x1="55" y1="200" x2="330" y2={200 - qHeight} className="stroke-success" />
        <path d="M85 200 a30 30 0 0 0 12 -24" strokeWidth="2" className="stroke-text-muted" />
      </g>
      <g fill="currentColor" fontSize="12" fontFamily="var(--font-sans)">
        <text x="190" y="222" textAnchor="middle">P = {active}</text>
        {qHeight > 0 ? (
          <text x="342" y={200 - qHeight / 2} >
            Q = {reactive}
          </text>
        ) : (
          <text x="342" y="204">Q = {reactive}</text>
        )}
        <text x="190" y={r.reactivePower > 0 ? 128 : 166} textAnchor="middle">S = {apparent}</text>
        <text x="55" y="42">cos φ = {formatNumber(r.cosPhi)}</text>
        <text x="55" y="62" className="fill-text-muted">
          {p.load === 'resistive' ? 'Beban resistif' : 'Beban induktif'} · {p.hoursSteps} jam
        </text>
        <text x="400" y="146" textAnchor="end" fontWeight="600">
          {kwh}
        </text>
        <text x="400" y="164" textAnchor="end" className="fill-text-muted">
          register energi
        </text>
      </g>
    </svg>
  );
}