import type * as React from 'react';
import { cn } from '@/components/ui/cn';

/**
 * CMP-05 Select of `COMPONENT-INVENTORY.md` section 1.
 *
 * The row names two variants - the native element on mobile and a listbox on desktop - and this file
 * builds the native one for both, which the row permits ("the native element is kept where a long
 * list is expected, so the platform picker is used"): the CP status has two options, and a native
 * `<select>` is keyboard-operable, announced and touch-friendly without shipping a listbox. The
 * listbox variant is not built in M02, and the inventory row records that.
 *
 * Like CMP-03 and CMP-04, the label, the helper and the error belong to the control, so a page that
 * renders three selects cannot drop the ARIA wiring from one of them.
 */
export type SelectOption = {
  readonly value: string;
  readonly label: string;
};

export type SelectProps = Omit<React.ComponentProps<'select'>, 'id' | 'children'> & {
  /** Stable identifier of the control: the label target, the error anchor and the request field. */
  id: string;
  /** The visible label. Never replaced by placeholder text. */
  label: string;
  /** The options, in the order they are shown. */
  options: readonly SelectOption[];
  /** Text below the field, linked with `aria-describedby`. */
  helper?: string;
  /** One Indonesian sentence from the server, linked and marked invalid. */
  error?: string;
};

export function Select({
  id,
  label,
  options,
  helper,
  error,
  className,
  ...props
}: SelectProps) {
  const helperId = helper === undefined ? undefined : `${id}-helper`;
  const errorId = error === undefined ? undefined : `${id}-error`;
  const describedBy = [helperId, errorId].filter((value) => value !== undefined).join(' ');

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body text-text">
        {label}
      </label>
      <select
        id={id}
        aria-describedby={describedBy === '' ? undefined : describedBy}
        aria-invalid={error === undefined ? undefined : true}
        className={cn(
          'h-(--control-h) w-full rounded-md border bg-surface px-3 text-body text-text',
          'disabled:bg-surface-disabled disabled:text-text-disabled',
          error === undefined ? 'border-border-strong' : 'border-danger',
          className,
        )}
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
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
