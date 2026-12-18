import { cn } from '@/components/ui/cn';

export type SimulationSafetyMode = 'safe' | 'k3';

export function ModeSwitch({
  value,
  onChange,
  className,
}: {
  value: SimulationSafetyMode;
  onChange: (next: SimulationSafetyMode) => void;
  className?: string;
}) {
  const isK3 = value === 'k3';
  return (
    <fieldset
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-4',
        className,
      )}
      data-testid="simulation-mode-switch"
    >
      <legend className="px-1 text-small font-medium text-text">Mode tampilan</legend>
      <div className="flex flex-wrap gap-3">
        <label className="inline-flex min-h-(--tap-min) cursor-pointer items-center gap-2 text-body text-text">
          <input
            type="radio"
            name="simulation-safety-mode"
            value="safe"
            checked={!isK3}
            onChange={() => onChange('safe')}
            className="size-4 accent-[var(--primary)]"
          />
          Mode aman
        </label>
        <label className="inline-flex min-h-(--tap-min) cursor-pointer items-center gap-2 text-body text-text">
          <input
            type="radio"
            name="simulation-safety-mode"
            value="k3"
            checked={isK3}
            onChange={() => onChange('k3')}
            className="size-4 accent-[var(--warning)]"
          />
          Mode K3
        </label>
      </div>
      <p className="text-small text-text-muted" data-testid="simulation-mode-state">
        {isK3
          ? 'Mode K3 aktif: peristiwa berbahaya ditampilkan sebagai peringatan keselamatan.'
          : 'Mode aman aktif: peristiwa berbahaya disembunyikan; perhitungan tetap sama.'}
      </p>
    </fieldset>
  );
}