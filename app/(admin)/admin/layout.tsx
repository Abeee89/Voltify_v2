import Link from 'next/link';
import type * as React from 'react';
import { signOutAction } from '@/app/(public)/actions';
import { SignOutButton } from '@/components/auth/sign-out-button';

/**
 * The administrator shell of `SITEMAP.md` section 3: one container, one navigation of the two
 * surfaces `RD-ADMIN-01` has built so far, and the sign-out control.
 *
 * It exists because the admin area has more than one page from C02-02 on, and the home page had
 * been repeating the container and the sign-out button on its own. The navigation names the
 * surfaces that exist rather than the ones `SITEMAP.md` plans: a link to a page the milestone has
 * not built would be a dead end, and the planning rows are M02 C02-03..C02-05's to add.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--page-max) flex-col gap-8 px-4 py-8 md:px-6 md:py-10 xl:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Navigasi admin" className="flex flex-wrap items-center gap-4 text-small">
          <Link href="/admin" className="text-primary underline">
            Beranda
          </Link>
          <Link href="/admin/kurikulum" className="text-primary underline">
            Kurikulum
          </Link>
        </nav>
        <SignOutButton action={signOutAction} />
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}