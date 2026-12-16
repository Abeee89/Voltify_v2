import type { Metadata } from 'next';
import { signOutAction } from '@/app/(public)/actions';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export const metadata: Metadata = { title: 'Beranda admin - E-Learning Dasar Listrik' };

/**
 * The administrator home of M01: the shell the administrator's sign-in answers with
 * (`USER-FLOW.md` UF-01 step 4, `ROLE_HOME.admin`).
 *
 * It exists for the same reason as the teacher shell: an account the seed creates has to be able to
 * sign in and land somewhere that renders, and the administrator surfaces of `RD-ADMIN-01` - the
 * academic year, the subject, the catalog - arrive with the milestone that specifies them.
 */
export default async function AdminHomePage() {
  await requirePageActor('admin');

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--page-max) flex-col gap-8 px-4 py-8 md:px-6 md:py-10 xl:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-h1 text-text">Beranda admin</h1>
        <SignOutButton action={signOutAction} />
      </header>
      <main className="flex-1">
        <Card variant="raised" className="max-w-(--measure-max)">
          <CardHeader>
            <h2 className="text-h2 text-text">Selamat datang</h2>
          </CardHeader>
          <CardContent>
            <p className="text-body text-text-muted">
              Tahun ajaran, mata pelajaran, dan katalog akan tampil di beranda ini pada tahap
              berikutnya. Akun pengguna dibuat melalui modul admin.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
