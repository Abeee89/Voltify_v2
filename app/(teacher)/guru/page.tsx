import type { Metadata } from 'next';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export const metadata: Metadata = { title: 'Beranda guru - E-Learning Dasar Listrik' };

/**
 * The teacher home of M01: the shell the staff sign-in answers with (`USER-FLOW.md` UF-01 step 4).
 *
 * It exists so that the sign-in journey ends on a rendered surface rather than on a missing route.
 * The container, the navigation and the sign-out control live in `layout.tsx` since the teacher area
 * has more than one page; this page is the landing text and the pointer to the module surface that
 * does exist.
 */
export default async function TeacherHomePage() {
  await requirePageActor('teacher');

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-h1 text-text">Beranda guru</h1>
      <Card variant="raised" className="max-w-(--measure-max)">
        <CardHeader>
          <h2 className="text-h2 text-text">Selamat datang</h2>
        </CardHeader>
        <CardContent>
          <p className="text-body text-text-muted">
            Modul pembelajaran ditulis pada halaman Modul. Kelas, asesmen, dan peta belajar akan
            tampil di beranda ini pada tahap berikutnya.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}