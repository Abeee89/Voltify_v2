import { formatQuantity } from '@/modules/simulation/engine/units';
import type { OhmLawInput, OhmLawResult } from '@/modules/simulation/engine/types';
import type { SceneInteractionProps } from './types';

export function OhmLawScene({
  params,
  result,
  reducedMotion,
  onSceneKeyDown,
}: SceneInteractionProps & { params: OhmLawInput; result: OhmLawResult }) {
  const v = formatQuantity(params.voltage, 'voltage');
  const r = formatQuantity(params.resistance, 'resistance');
  const i = formatQuantity(result.current, 'current');
  const p = formatQuantity(result.power, 'power');
  const label = `Rangkaian hukum Ohm. Tegangan ${v}, hambatan ${r}, arus ${i}, daya ${p}. Aliran elektron ${result.electronFlow}.`;
  const dur = Math.min(6, Math.max(0.5, 0.2 / Math.max(result.current, 0.001)));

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
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d="M70 70 H370 V190 H70" />
        <path d="M70 190 V70" />
        <line x1="58" y1="110" x2="82" y2="110" />
        <line x1="64" y1="122" x2="76" y2="122" />
        <line x1="58" y1="146" x2="82" y2="146" />
        <line x1="64" y1="158" x2="76" y2="158" />
        <path d="M170 70 l12 -14 l14 28 l14 -28 l14 28 l14 -28 l14 28 l12 -14" />
      </g>
      <g className="fill-primary">
        {!reducedMotion ? (
          [0, 1, 2, 3].map((index) => (
            <circle key={index} r="3.5">
              <animateMotion
                dur={`${dur}s`}
                begin={`${(index * dur) / 4}s`}
                repeatCount="indefinite"
                path="M70 70 H370 V190 H70"
              />
            </circle>
          ))
        ) : (
          <>
            <circle cx="120" cy="70" r="3.5" />
            <circle cx="210" cy="190" r="3.5" />
          </>
        )}
      </g>
      <g fill="currentColor" fontSize="13" fontFamily="var(--font-sans)">
        <text x="88" y="118" className="fill-primary">
          V
        </text>
        <text x="88" y="136" className="fill-text-muted">
          {v}
        </text>
        <text x="212" y="46" textAnchor="middle">
          R = {r}
        </text>
        <text x="220" y="232" textAnchor="middle">
          I = {i}
        </text>
        <text x="220" y="250" textAnchor="middle" className="fill-text-muted">
          P = {p} · elektron {result.electronFlow}
        </text>
        <text x="42" y="98" className="fill-text-muted">
          +
        </text>
        <text x="42" y="190" className="fill-text-muted">
          −
        </text>
      </g>
    </svg>
  );
}