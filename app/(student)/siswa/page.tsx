import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { ModuleCard } from '@/components/learning/module-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { listModuleProgress } from '@/modules/analytics';
import { listOwnEnrollments } from '@/modules/classes';
import { listModulesForStudent } from '@/modules/learning';

export const metadata: Metadata = { title: 'Beranda siswa - E-Learning Dasar Listrik' };

/**
 * The student home (`RD-CLASS-02`, `USER-FLOW.md` UF-02 step 5 and UF-03 step 1).
 *
 * It shows the classes the student is enrolled in, the empty state of UF-02 when there are none,
 * and the published modules of every reachable subject. A module card carries the reader's
 * progress; a completed module is 100%, every other state is the start of the reading view, which
 * has the exact section bar.
 */
export default async function StudentHomePage() {
  await requirePageActor('student');
  const requestHeaders = await headers();
  const [enrollments, modules, progress] = await Promise.all([
    listOwnEnrollments(requestHeaders),
    listModulesForStudent(requestHeaders),
    listModuleProgress(requestHeaders),
  ]);
  const progressByModule = new Map(progress.items.map((row) => [row.module_id, row]));

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-text">Beranda siswa</h1>
        <p className="max-w-(--measure-max) text-body text-text-muted">
          Kelas yang Anda ikuti dan modul yang dapat Anda baca.
        </p>
      </header>

      <Card variant="raised" className="max-w-(--measure-max)">
        <CardHeader>
          <h2 className="text-h2 text-text">Kelas saya</h2>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {enrollments.length === 0 ? (
            <>
              <p className="text-body text-text-muted">
                Anda belum tergabung di kelas mana pun. Minta kode kelas kepada guru Anda, lalu
                masukkan kode itu di halaman gabung kelas.
              </p>
              <div>
                <Button asChild>
                  <Link href="/gabung">Gabung kelas</Link>
                </Button>
              </div>
            </>
          ) : (
            <ul className="flex flex-col gap-2">
              {enrollments.map((enrollment) => (
                <li key={enrollment.class_id} className="text-body text-text">
                  {enrollment.class_name}
                  <span className="text-body text-text-muted"> - {enrollment.teacher_name}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="student-modules-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="student-modules-heading" className="text-h2 text-text">
            Modul
          </h2>
          <Button asChild variant="secondary" size="sm">
            <Link href="/siswa/modul">Lihat semua modul</Link>
          </Button>
        </div>
        {modules.items.length === 0 ? (
          <p className="max-w-(--measure-max) text-body text-text-muted">
            Belum ada modul terbit pada mata pelajaran yang Anda ikuti. Modul akan muncul di sini
            setelah guru menerbitkannya.
          </p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {modules.items.slice(0, 4).map((module) => {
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
      </section>
    </div>
  );
}