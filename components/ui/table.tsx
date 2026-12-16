import type * as React from 'react';
import { cn } from '@/components/ui/cn';

/**
 * CMP-19 Table of `COMPONENT-INVENTORY.md` section 1: a real `table`, never a grid of `div`s.
 *
 * The header cell carries `scope="col"` so a screen reader can pair a value with its column
 * (`ACCESSIBILITY.md` section 6), the caption is rendered from `TableCaption` and is the table's
 * accessible name, and the whole table scrolls inside its own container on a narrow screen. A table
 * is the compact variant only: a page that needs the comfortable row spacing passes it in, because
 * the spacing belongs to the surface, not to the primitive.
 *
 * The mobile card fallback the inventory names is the surface's decision, not the primitive's: the
 * admin curriculum page renders the same rows through CMP-69 `layout="card"` below `md` and this
 * table above it, so no row is duplicated in the markup a reader gets.
 */
export function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn('w-full border-collapse text-body', className)} {...props} />
    </div>
  );
}

export function TableCaption({ className, ...props }: React.ComponentProps<'caption'>) {
  return <caption className={cn('pb-2 text-left text-small text-text-muted', className)} {...props} />;
}

export function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return <thead className={cn('border-b border-border-strong', className)} {...props} />;
}

export function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return <tbody className={cn('divide-y divide-border-subtle', className)} {...props} />;
}

export function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return <tr className={cn('align-top', className)} {...props} />;
}

/**
 * A column header. `scope` defaults to `col` because every table in the catalogue is a column
 * table; a row header passes `scope="row"`.
 */
export function TableHead({ className, scope = 'col', ...props }: React.ComponentProps<'th'>) {
  return (
    <th
      scope={scope}
      className={cn('px-3 py-2 text-left text-small font-semibold text-text', className)}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
  return <td className={cn('px-3 py-3 text-text', className)} {...props} />;
}
