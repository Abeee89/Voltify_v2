import { cn } from '@/components/ui/cn';

/**
 * CMP-38 `CompletionBar` of `COMPONENT-INVENTORY.md` §1: the percentage as text beside the bar, and
 * one progressbar role for assistive technology. The caller supplies the sentence and the percent,
 * so the reading view can speak about sections and a card can speak about its module without this
 * component knowing either vocabulary.
 */
export type CompletionBarProps = {
  percent: number;
  label: string;
  className?: string;
};

export function CompletionBar({ percent, label, className }: CompletionBarProps) {
  const value = Math.min(100, Math.max(0, Math.round(percent)));

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-small text-text-muted">{label}</span>
        <span className="text-small tabular-nums text-text-muted">{value}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={label}
        className="h-2 overflow-hidden rounded-full bg-surface-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-fast ease-out"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}