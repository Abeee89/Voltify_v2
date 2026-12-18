export type HazardKind = 'burnout' | 'trip' | 'overheat';

export interface HazardNotice {
  kind: HazardKind;
  text: string;
}

/** Derive the one K3 event the engine already flagged; never recompute physics. */
export function hazardFor(key: string, result: Record<string, unknown>): HazardNotice | null {
  if (key === 'resistor-color-code' && result.burnt === true) {
    return {
      kind: 'burnout',
      text: 'Peringatan K3: resistor terbakar karena daya melebihi batas nominal.',
    };
  }
  if (key === 'protection-device' && result.tripState === 'tripped') {
    const type = typeof result.tripType === 'string' ? result.tripType : 'pengaman';
    const label =
      type === 'thermal' ? 'termal' : type === 'magnetic' ? 'magnetik' : type === 'elcb' ? 'ELCB' : type;
    return {
      kind: 'trip',
      text: `Peringatan K3: pengaman trip (${label}).`,
    };
  }
  if (key === 'cable-sizing' && (result.overheated === true || result.verdict === 'unsafe')) {
    return {
      kind: 'overheat',
      text:
        result.overheated === true
          ? 'Peringatan K3: suhu konduktor meningkat karena arus melebihi KHA.'
          : 'Peringatan K3: kombinasi kabel tidak aman menurut aturan PUIL.',
    };
  }
  return null;
}

export function HazardOverlay({ notice }: { notice: HazardNotice }) {
  const tone =
    notice.kind === 'burnout'
      ? 'border-danger bg-danger text-on-primary'
      : notice.kind === 'trip'
        ? 'border-warning bg-warning text-on-primary'
        : 'border-danger bg-danger text-on-primary';

  return (
    <div
      data-testid="simulation-hazard-overlay"
      data-hazard-kind={notice.kind}
      className={`pointer-events-none absolute inset-x-3 bottom-3 rounded-md border px-3 py-2 text-small font-medium shadow-1 ${tone}`}
    >
      {notice.text}
    </div>
  );
}