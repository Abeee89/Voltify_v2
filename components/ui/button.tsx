import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '@/components/ui/cn';

/**
 * CMP-01 Button of `COMPONENT-INVENTORY.md` section 1, on the shadcn/ui API (`variant`,
 * `size`, `asChild`, className merge) so an upstream fix can be ported.
 *
 * Every tone reads a token of `DESIGN-SYSTEM.md` sections 2, 5, 6 and 8. `danger` has no
 * darker hover token, so its one-step-darker hover is a filter step, which section 6 permits.
 * All three sizes keep the `--control-h` height of section 4.
 */
const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 rounded-md border font-sans transition-colors duration-fast ease-out disabled:pointer-events-none disabled:border-border-subtle disabled:bg-surface-disabled disabled:text-text-disabled',
  {
    variants: {
      variant: {
        primary:
          'border-primary bg-primary text-on-primary hover:border-primary-hover hover:bg-primary-hover',
        secondary: 'border-border-strong bg-surface text-text hover:bg-surface-muted',
        quiet: 'border-transparent bg-transparent text-primary hover:bg-primary-soft',
        danger: 'border-danger bg-danger text-on-primary hover:brightness-90',
      },
      size: {
        sm: 'h-11 px-3 text-small',
        md: 'h-11 px-4 text-body',
        lg: 'h-12 px-6 text-body',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    /** Render the single child element instead of a `button` (for example a link). */
    asChild?: boolean;
    /** Keep the width, replace the label with a spinner, and stay unfocusable until settled. */
    loading?: boolean;
    /** Present-participle label shown while `loading`. */
    loadingLabel?: string;
  };

export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  loadingLabel,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot : 'button';

  return (
    <Component
      className={cn(buttonVariants({ variant, size }), className)}
      aria-busy={loading || undefined}
      disabled={asChild ? undefined : disabled || loading}
      {...props}
    >
      {loading ? (
        <>
          <span
            aria-hidden="true"
            className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
          {loadingLabel ?? children}
        </>
      ) : (
        children
      )}
    </Component>
  );
}
