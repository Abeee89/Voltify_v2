import Link from 'next/link';
import type * as React from 'react';
import { signOutAction } from '@/app/(public)/actions';
import { SignOutButton } from '@/components/auth/sign-out-button';

/**
 * The student shell of `SITEMAP.md` §2.1: one container, the two surfaces M02 has built, and the
 * sign-out control. The navigation names only destinations that exist; simulations, notes, cards
 * and feedback are later chapters' items and are added when those pages arrive.
 */
export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--page-max) flex-col gap-8 px-4 py-8 md:px-6 md:py-10 xl:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Navigasi siswa" className="flex flex-wrap items-center gap-4 text-small">
          <Link href="/siswa" className="text-primary underline">
            Beranda
          </Link>
          <Link href="/siswa/modul" className="text-primary underline">
            Modul
          </Link>
        </nav>
        <SignOutButton action={signOutAction} />
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}