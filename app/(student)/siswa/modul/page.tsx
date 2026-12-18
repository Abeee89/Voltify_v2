import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { ModuleCard } from '@/components/learning/module-card';
import { Button } from '@/components/ui/button';
import { listModuleProgress } from '@/modules/analytics';
import { listModulesForStudent } from '@/modules/learning';

export const metadata: Metadata = { title: 'Modul - E-Learning Dasar Listrik' };

/**
 * The student's module list (`RD-LEARN-01` list half, `SITEMAP.md` §2.1's `Modul` destination).
 *
 * The list is every published module of every subject the student's live enrollments reach. A card
 * that is already complete says so and links back into the reading view at its first section; the
 * reading header is where the exact section position is shown.
 */
export default async function StudentModuleListPage() {
  await requirePageActor('student');
  const requestHeaders = await headers();
  const [modules, progress] = await Promise.all([
    listModulesForStudent(requestHeaders),
    listModuleProgress(requestHeaders),
  ]);
  const progressByModule = new Map(progress.items.map((row) => [row.module_id, row]));

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-text">Modul</h1>
        <p className="max-w-(--measure-max) text-body text-text-muted">
          Modul terbit pada mata pelajaran yang Anda ikuti. Buka satu modul untuk membaca bagiannya
          dan menandainya selesai pada bagian terakhir.
        </p>
      </header>

      {modules.items.length === 0 ? (
        <div className="flex max-w-(--measure-max) flex-col gap-4">
          <p className="text-body text-text-muted">
            Belum ada modul terbit yang dapat Anda baca. Modul muncul setelah guru menerbitkannya
            pada kelas yang Anda ikuti.
          </p>
          <div>
            <Button asChild variant="secondary">
              <Link href="/siswa">Kembali ke beranda</Link>
            </Button>
          </div>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {modules.items.map((module) => {
            const row = progressByModule.get(module.module_id);
            const state = row?.status ?? 'not_started';
            return (
              <li key={module.module_id}>
                <ModuleCard
                  href={`/siswa/modul/${module.module_id}`}
                  title={module.title}
                  summary={module.summary}
                  meta={`Modul ${module.order_index}`}
                  status="published"
                  variant="student"
                  progress={{ state, percent: state === 'completed' ? 100 : 0 }}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}