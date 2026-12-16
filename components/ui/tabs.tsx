import Link from 'next/link';
import { cn } from '@/components/ui/cn';

/**
 * CMP-10 Tabs of `COMPONENT-INVENTORY.md` section 1, in the variant the auth pages use.
 *
 * The auth mode switch is a choice between two routes (`/siswa/masuk` and `/masuk`, `SITEMAP.md`
 * section 1, `USER-FLOW.md` UF-01 step 1), so each tab is a link and the active one carries
 * `aria-current="page"` rather than `role="tab"`: with no panel to control, the ARIA tab pattern
 * would promise a behaviour the page does not have (`ACCESSIBILITY.md` section 2). The component
 * is a labelled `nav` of links, which is what a screen reader and a keyboard both expect here, and
 * the panel-switching variant the inventory also lists arrives with the surfaces that need it.
 */
export interface TabItem {
  /** Stable value compared with `activeId`. */
  readonly id: string;
  /** The visible label. */
  readonly label: string;
  /** Where the tab leads. */
  readonly href: string;
}

export type TabsProps = {
  /** Accessible name of the tab set, in Indonesian. */
  label: string;
  items: readonly TabItem[];
  /** The `id` of the tab the reader is on. */
  activeId: string;
  variant?: 'underline' | 'pill';
  className?: string;
};

/** The `Tabs` component: a labelled navigation of links, one of them current. */
export function Tabs({ label, items, activeId, variant = 'underline', className }: TabsProps) {
  return (
    <nav aria-label={label} className={className}>
      <ul className="flex items-stretch gap-1">
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <li key={item.id} className="flex">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex h-11 items-center px-4 text-body transition-colors duration-fast ease-out',
                  variant === 'underline' && 'border-b-2',
                  variant === 'underline' && (active ? 'border-primary text-text' : 'border-border-subtle text-text-muted hover:text-text'),
                  variant === 'pill' && 'rounded-full border',
                  variant === 'pill' &&
                    (active
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border-subtle text-text-muted hover:bg-surface-muted'),
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
