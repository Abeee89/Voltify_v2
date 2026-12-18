import { formatQuantity } from '@/modules/simulation/engine/units';
import type {
  CircuitInput,
  CircuitResult,
  KirchhoffInput,
  KirchhoffResult,
} from '@/modules/simulation/engine/types';
import type { SceneInteractionProps } from './types';

type CircuitSceneProps = SceneInteractionProps & {
  modeId: string;
  params: CircuitInput | KirchhoffInput;
  result: CircuitResult | KirchhoffResult;
};

export function CircuitScene({
  modeId,
  params,
  result,
  hazardMode,
  reducedMotion,
  onSceneKeyDown,
}: CircuitSceneProps) {
  const isKirchhoff = modeId === 'kirchhoff';
  const circuit = result as CircuitResult;
  const kirchhoff = result as KirchhoffResult;
  const p = params as CircuitInput & KirchhoffInput;
  const hot = hazardMode && result.overheated === true;
  const wireClass = hot ? 'text-danger' : 'text-text';

  if (isKirchhoff) {
    const i1 = formatQuantity(kirchhoff.currents[0], 'current');
    const i2 = formatQuantity(kirchhoff.currents[1], 'current');
    const middle = formatQuantity(kirchhoff.middleCurrent, 'current');
    const label = `Rangkaian dua loop Kirchhoff. V1 ${formatQuantity(p.v1, 'voltage')}, V2 ${formatQuantity(p.v2, 'voltage')}, R1 ${formatQuantity(p.r1, 'resistance')}, R2 ${formatQuantity(p.r2, 'resistance')}, R3 ${formatQuantity(p.r3, 'resistance')}. Arus I1 ${i1}, I2 ${i2}, arus tengah ${middle}.`;
    return (
      <svg
        viewBox="0 0 440 260"
        role="img"
        tabIndex={0}
        aria-label={label}
        onKeyDown={onSceneKeyDown}
        className={`mx-auto h-auto w-full max-w-2xl ${wireClass}`}
      >
        <title>{label}</title>
        <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
          <path d="M55 70 H385 V190 H55 Z" />
          <path d="M220 70 V190" />
          <line x1="45" y1="120" x2="65" y2="120" />
          <line x1="375" y1="120" x2="395" y2="120" />
          <rect x="112" y="60" width="58" height="20" rx="4" />
          <rect x="190" y="130" width="60" height="20" rx="4" />
          <rect x="272" y="60" width="58" height="20" rx="4" />
        </g>
        {!reducedMotion ? (
          <g className="fill-primary">
            <circle r="3">
              <animateMotion dur="1.8s" repeatCount="indefinite" path="M55 130 H220" />
            </circle>
            <circle r="3">
              <animateMotion dur="1.8s" begin="0.9s" repeatCount="indefinite" path="M220 130 H385" />
            </circle>
          </g>
        ) : null}
        <g fill="currentColor" fontSize="12" fontFamily="var(--font-sans)">
          <text x="141" y="52" textAnchor="middle">R1 {formatQuantity(p.r1, 'resistance')}</text>
          <text x="220" y="166" textAnchor="middle">R2 {formatQuantity(p.r2, 'resistance')}</text>
          <text x="301" y="52" textAnchor="middle">R3 {formatQuantity(p.r3, 'resistance')}</text>
          <text x="32" y="122" textAnchor="end">V1 {formatQuantity(p.v1, 'voltage')}</text>
          <text x="408" y="122">V2 {formatQuantity(p.v2, 'voltage')}</text>
          <text x="220" y="222" textAnchor="middle">I1 = {i1} · I2 = {i2}</text>
          <text x="220" y="242" textAnchor="middle" className="fill-text-muted">I tengah = {middle}</text>
        </g>
      </svg>
    );
  }

  const topology = (params as CircuitInput).topology;
  const total = formatQuantity(circuit.totalCurrent, 'current');
  const req = formatQuantity(circuit.req, 'resistance');
  const branchText = circuit.branchCurrents
    .map((current, index) => `I${index + 1} ${formatQuantity(current, 'current')}`)
    .join(', ');
  const label = `Rangkaian ${topology}. Tegangan ${formatQuantity(p.voltage, 'voltage')}, hambatan ekuivalen ${req}, arus total ${total}. ${branchText}.`;
  const dur = Math.min(6, Math.max(0.6, 0.2 / Math.max(circuit.totalCurrent, 0.001)));

  return (
    <svg
      viewBox="0 0 440 260"
      role="img"
      tabIndex={0}
      aria-label={label}
      onKeyDown={onSceneKeyDown}
      className={`mx-auto h-auto w-full max-w-2xl ${wireClass}`}
    >
      <title>{label}</title>
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        {topology === 'series' ? (
          <>
            <path d="M55 70 H385 V205 H55 Z" />
            <line x1="45" y1="120" x2="65" y2="120" />
            <rect x="130" y="60" width="46" height="20" rx="4" />
            <rect x="207" y="60" width="46" height="20" rx="4" />
            <rect x="284" y="60" width="46" height="20" rx="4" />
          </>
        ) : topology === 'parallel' ? (
          <>
            <path d="M55 70 H385 M55 205 H385" />
            <path d="M55 70 V205" />
            {[165, 255, 345].map((x) => (
              <g key={x}>
                <path d={`M${x} 70 V132 M${x} 160 V205`} />
                <rect x={x - 25} y="132" width="50" height="28" rx="4" />
              </g>
            ))}
          </>
        ) : (
          <>
            <path d="M55 70 H385 V205 H55 Z" />
            <path d="M150 130 H300" />
            <rect x="170" y="56" width="46" height="20" rx="4" />
            <rect x="170" y="132" width="46" height="20" rx="4" />
            <rect x="285" y="56" width="46" height="20" rx="4" />
            <path d="M150 70 V132 M265 70 V132" />
          </>
        )}
      </g>
      {!reducedMotion ? (
        <g className="fill-primary">
          {[0, 1, 2].map((index) => (
            <circle key={index} r="3">
              <animateMotion
                dur={`${dur}s`}
                begin={`${(index * dur) / 3}s`}
                repeatCount="indefinite"
                path="M55 70 H385 V205 H55 Z"
              />
            </circle>
          ))}
        </g>
      ) : null}
      <g fill="currentColor" fontSize="12" fontFamily="var(--font-sans)">
        <text x="55" y="44">V = {formatQuantity(p.voltage, 'voltage')}</text>
        <text x="385" y="44" textAnchor="end">R_eq = {req}</text>
        {topology === 'series' ? (
          <>
            <text x="153" y="52" textAnchor="middle">R1</text>
            <text x="230" y="52" textAnchor="middle">R2</text>
            <text x="307" y="52" textAnchor="middle">R3</text>
          </>
        ) : topology === 'parallel' ? (
          <>
            <text x="165" y="122" textAnchor="middle">R1</text>
            <text x="255" y="122" textAnchor="middle">R2</text>
            <text x="345" y="122" textAnchor="middle">R3</text>
          </>
        ) : (
          <>
            <text x="193" y="50" textAnchor="middle">R1</text>
            <text x="193" y="178" textAnchor="middle">R2</text>
            <text x="308" y="50" textAnchor="middle">R3</text>
          </>
        )}
        <text x="220" y="230" textAnchor="middle">I total = {total}</text>
        <text x="220" y="250" textAnchor="middle" className="fill-text-muted">
          {topology === 'series' ? 'Satu jalur arus' : 'Arus cabang memenuhi KCL'}
        </text>
      </g>
    </svg>
  );
}