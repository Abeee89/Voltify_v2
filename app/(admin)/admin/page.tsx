import type { Metadata } from 'next';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export const metadata: Metadata = { title: 'Beranda admin - E-Learning Dasar Listrik' };

/**
 * The administrator home of M01: the shell the administrator's sign-in answers with
 * (`USER-FLOW.md` UF-01 step 4, `ROLE_HOME.admin`).
 *
 * It exists for the same reason as the teacher shell: an account the seed creates has to be able to
 * sign in and land somewhere that renders. The container, the navigation and the sign-out control
 * live in `layout.tsx` since the admin area has more than one page; this page is the landing text
 * and the pointer to the curriculum surface that does exist.
 */
export default async function AdminHomePage() {
  await requirePageActor('admin');

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-h1 text-text">Beranda admin</h1>
      <main className="flex-1">
        <Card variant="raised" className="max-w-(--measure-max)">
          <CardHeader>
            <h2 className="text-h2 text-text">Selamat datang</h2>
          </CardHeader>
          <CardContent>
            <p className="text-body text-text-muted">
              Kurikulum sekolah dikelola pada halaman Kurikulum. Tahun ajaran, mata pelajaran, dan
              katalog akan tampil di beranda ini pada tahap berikutnya. Akun pengguna dibuat melalui
              modul admin.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}