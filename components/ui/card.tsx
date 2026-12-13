import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '@/components/ui/cn';

/**
 * CMP-12 Card of `COMPONENT-INVENTORY.md` section 1, on the shadcn/ui API.
 *
 * `raised` and `interactive` keep the `--border-strong` edge that `DESIGN-SYSTEM.md` section 5
 * requires beside a shadow. An `interactive` card is a link: pass `asChild` with an anchor,
 * never a click handler on the div.
 */
const cardVariants = cva(
  'flex flex-col gap-4 rounded-lg bg-surface py-5 md:gap-6 md:py-6',
  {
    variants: {
      variant: {
        flat: 'border border-border-subtle',
        raised: 'border border-border-strong shadow-1',
        interactive:
          'border border-border-strong shadow-1 transition-shadow duration-fast ease-out hover:shadow-2 focus-within:border-primary',
      },
    },
    defaultVariants: { variant: 'flat' },
  },
);

export type CardProps = React.ComponentProps<'div'> &
  VariantProps<typeof cardVariants> & { asChild?: boolean };

export function Card({ className, variant, asChild = false, ...props }: CardProps) {
  const Component = asChild ? Slot : 'div';
  return <Component className={cn(cardVariants({ variant }), className)} {...props} />;
}

export function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-1 px-5 md:px-6', className)} {...props} />;
}

/** One `h3` per card (`DESIGN-SYSTEM.md` section 3). */
export function CardTitle({ className, ...props }: React.ComponentProps<'h3'>) {
  return <h3 className={cn('text-h3 text-text', className)} {...props} />;
}

export function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('px-5 md:px-6', className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div className={cn('flex items-center gap-3 px-5 md:px-6', className)} {...props} />
  );
}
