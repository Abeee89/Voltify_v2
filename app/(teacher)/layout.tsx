import Link from 'next/link';
import type * as React from 'react';
import { signOutAction } from '@/app/(public)/actions';
import { SignOutButton } from '@/components/auth/sign-out-button';

/**
 * The teacher shell of `SITEMAP.md` §3: one container, one navigation of the surfaces `RD-CLASS-01`
 * and `RD-LEARN-02` have built so far, and the sign-out control.
 *
 * It exists because the teacher area has more than one page from C02-03 on, and the home page had
 * been repeating the container and the sign-out button on its own. The navigation names the surfaces
 * that exist rather than the ones `SITEMAP.md` plans: a link to a page no chapter has built would be
 * a dead end, and the class, bank-question and export rows are later chapters' to add.
 */
export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--page-max) flex-col gap-8 px-4 py-8 md:px-6 md:py-10 xl:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Navigasi guru" className="flex flex-wrap items-center gap-4 text-small">
          <Link href="/guru" className="text-primary underline">
            Beranda
          </Link>
          <Link href="/guru/modul" className="text-primary underline">
            Modul
          </Link>
        </nav>
        <SignOutButton action={signOutAction} />
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}