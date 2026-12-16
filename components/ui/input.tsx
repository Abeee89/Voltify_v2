'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';

/**
 * CMP-03 Input of `COMPONENT-INVENTORY.md` section 1, on the shadcn/ui API so an upstream fix can
 * be ported, owned here with the tokens of `DESIGN-SYSTEM.md` sections 5 and 8.
 *
 * The three variants the inventory names are the `type` prop: `text`, `password` with a reveal
 * toggle, and `code` (a six-character join code, letter-spaced in `measure` type). The props that
 * are not shadcn's exist because the accessibility note of that row is a property of the control,
 * not of each page: `label` is the visible label (`ACCESSIBILITY.md` section 4 rule 1), and
 * `helper` and `error` are linked to the input with `aria-describedby` while the failure marks it
 * `aria-invalid` and takes the `--danger` boundary and helper tone (rule 2, `DESIGN-SYSTEM.md`
 * section 8). A page with an input of its own would have to repeat all of it.
 *
 * `id` is required and doubles as the request field name, so `ACCESSIBILITY.md` section 4 rule 3 -
 * the summary of a failed form links to the first invalid field - is a plain anchor to `#<id>`.
 */
export type InputProps = Omit<React.ComponentProps<'input'>, 'id' | 'type'> & {
  /** Stable identifier of the control: the label target, the error anchor and the request field. */
  id: string;
  /** The visible label. Never replaced by placeholder text. */
  label: string;
  type?: 'text' | 'password' | 'code';
  /** Text below the field, linked with `aria-describedby`. */
  helper?: string;
  /** One Indonesian sentence from the server, linked and marked invalid. */
  error?: string;
};

export function Input({
  id,
  label,
  type = 'text',
  helper,
  error,
  className,
  ...props
}: InputProps) {
  const [revealed, setRevealed] = React.useState(false);
  const secret = type === 'password';
  const code = type === 'code';
  const helperId = helper === undefined ? undefined : `${id}-helper`;
  const errorId = error === undefined ? undefined : `${id}-error`;
  const describedBy = [helperId, errorId].filter((value) => value !== undefined).join(' ');

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body text-text">
        {label}
      </label>
      <div className={cn(secret && 'relative flex items-center')}>
        <input
          id={id}
          type={secret && revealed ? 'text' : secret ? 'password' : 'text'}
          aria-describedby={describedBy === '' ? undefined : describedBy}
          aria-invalid={error === undefined ? undefined : true}
          className={cn(
            'h-(--control-h) w-full rounded-md border bg-surface px-3 text-body text-text',
            'placeholder:text-text-disabled disabled:bg-surface-disabled disabled:text-text-disabled',
            error === undefined ? 'border-border-strong' : 'border-danger',
            secret && 'pr-24',
            code && 'font-mono text-measure tracking-[0.3em] uppercase',
            className,
          )}
          {...props}
        />
        {secret && (
          <Button
            type="button"
            variant="quiet"
            size="sm"
            aria-pressed={revealed}
            className="absolute right-1"
            onClick={() => setRevealed((value) => !value)}
          >
            {revealed ? 'Sembunyikan' : 'Lihat'}
          </Button>
        )}
      </div>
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
