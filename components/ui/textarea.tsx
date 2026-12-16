'use client';

import * as React from 'react';
import { cn } from '@/components/ui/cn';

/**
 * CMP-04 Textarea of `COMPONENT-INVENTORY.md` section 1.
 *
 * It carries the same four props as CMP-03 `Input` and for the same reason its row gives: the label,
 * the helper and the error are a property of the control (`ACCESSIBILITY.md` section 4 rules 1-2),
 * and a page that repeated them would repeat the ARIA wiring with them. The auto-grow of the row is
 * implemented here - the box measures its own content on input and on mount - and it stops at eight
 * rows, after which the field scrolls, so a 2000-character CP statement cannot push the rest of the
 * form off the screen.
 */
const MAX_ROWS = 8;

export type TextareaProps = Omit<React.ComponentProps<'textarea'>, 'id'> & {
  /** Stable identifier of the control: the label target, the error anchor and the request field. */
  id: string;
  /** The visible label. Never replaced by placeholder text. */
  label: string;
  /** Text below the field, linked with `aria-describedby`. */
  helper?: string;
  /** One Indonesian sentence from the server, linked and marked invalid. */
  error?: string;
  /** Rows the box starts at, before the content is measured. */
  rows?: number;
};

export function Textarea({
  id,
  label,
  helper,
  error,
  rows = 4,
  className,
  onInput,
  ...props
}: TextareaProps) {
  const helperId = helper === undefined ? undefined : `${id}-helper`;
  const errorId = error === undefined ? undefined : `${id}-error`;
  const describedBy = [helperId, errorId].filter((value) => value !== undefined).join(' ');

  const grow = React.useCallback((element: HTMLTextAreaElement | null) => {
    if (element === null) return;
    element.style.height = 'auto';
    const lineHeight = Number.parseFloat(window.getComputedStyle(element).lineHeight);
    const ceiling = (Number.isFinite(lineHeight) ? lineHeight : 24) * MAX_ROWS;
    element.style.height = `${Math.min(element.scrollHeight, ceiling)}px`;
  }, []);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body text-text">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        aria-describedby={describedBy === '' ? undefined : describedBy}
        aria-invalid={error === undefined ? undefined : true}
        ref={grow}
        onInput={(event) => {
          grow(event.currentTarget);
          onInput?.(event);
        }}
        className={cn(
          'w-full resize-none rounded-md border bg-surface px-3 py-2 text-body text-text',
          'placeholder:text-text-disabled disabled:bg-surface-disabled disabled:text-text-disabled',
          error === undefined ? 'border-border-strong' : 'border-danger',
          className,
        )}
        {...props}
      />
      {helper !== undefined && (
        <p id={helperId} className="text-small text-text-muted">
          {helper}
        </p>
      )}
      {error !== undefined && (
        <p id={errorId} className="text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
