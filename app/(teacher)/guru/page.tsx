import type { Metadata } from 'next';
import { signOutAction } from '@/app/(public)/actions';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export const metadata: Metadata = { title: 'Beranda guru - E-Learning Dasar Listrik' };

/**
 * The teacher home of M01: the shell the staff sign-in answers with (`USER-FLOW.md` UF-01 step 4).
 *
 * It exists so that the sign-in journey ends on a rendered surface rather than on a missing route,
 * and it says what it is: the class, module and assessment screens of `RD-CLASS-01` and its
 * relatives arrive with the milestone that specifies them.
 */
export default async function TeacherHomePage() {
  await requirePageActor('teacher');

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--page-max) flex-col gap-8 px-4 py-8 md:px-6 md:py-10 xl:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-h1 text-text">Beranda guru</h1>
        <SignOutButton action={signOutAction} />
      </header>
      <main className="flex-1">
        <Card variant="raised" className="max-w-(--measure-max)">
          <CardHeader>
            <h2 className="text-h2 text-text">Selamat datang</h2>
          </CardHeader>
          <CardContent>
            <p className="text-body text-text-muted">
              Kelas, modul, dan asesmen Anda akan tampil di beranda ini pada tahap berikutnya. Sampai
              saat itu, kelas dan kode kelas diatur melalui modul kelas.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
