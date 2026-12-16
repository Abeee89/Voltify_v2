import type * as React from 'react';
import { cn } from '@/components/ui/cn';

/**
 * CMP-27 ErrorBanner of `COMPONENT-INVENTORY.md` section 1.
 *
 * One Indonesian sentence from the catalogue of `API-ERROR-HANDLING.md` section 4, announced with
 * `role="alert"` so it is the page's live region (the most specific component on the page owns it,
 * `COMPONENT-INVENTORY.md` section 8 rule 3). `inline` is the form banner of `WIREFRAME-SPEC.md`
 * section 2, placed above the submit button; `page` is the same message for a surface that could
 * not be rendered at all.
 *
 * `focusHref` is the link of `ACCESSIBILITY.md` section 4 rule 3: the summary of a failed form
 * links to the first invalid field, and the form moves focus there.
 */
export type ErrorBannerProps = {
  /** The message shown verbatim. */
  message: string;
  variant?: 'inline' | 'page';
  /** `#<field-id>` of the first invalid field, when the failure named one. */
  focusHref?: string;
  /** Link text; a silent anchor would not tell the reader what it does. */
  focusLabel?: string;
  className?: string;
};

/** The `ErrorBanner` component: `role="alert"`, `--danger` on `--danger-soft`. */
export function ErrorBanner({
  message,
  variant = 'inline',
  focusHref,
  focusLabel = 'Perbaiki kolom yang ditandai',
  className,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col gap-1 rounded-md border border-danger bg-danger-soft text-danger',
        variant === 'inline' ? 'px-3 py-2' : 'gap-2 px-5 py-4 md:px-6',
        className,
      )}
    >
      <p className="text-small font-semibold">{message}</p>
      {focusHref !== undefined && (
        <a href={focusHref} className="text-small underline">
          {focusLabel}
        </a>
      )}
    </div>
  );
}

