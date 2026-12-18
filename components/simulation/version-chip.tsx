import { cn } from '@/components/ui/cn';

export function VersionChip({ version, className }: { version: string; className?: string }) {
  return (
    <span
      data-testid="simulation-version"
      className={cn(
        'inline-flex items-center rounded-full border border-border-subtle bg-surface-muted px-2.5 py-1 text-caption text-text-muted',
        className,
      )}
    >
      Versi mesin {version}
    </span>
  );
}