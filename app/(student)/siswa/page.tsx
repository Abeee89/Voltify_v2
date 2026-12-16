import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { signOutAction } from '@/app/(public)/actions';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { listOwnEnrollments } from '@/modules/classes';

export const metadata: Metadata = { title: 'Beranda siswa - E-Learning Dasar Listrik' };

/**
 * The student home of M01: the shell the student sign-in answers with (`USER-FLOW.md` UF-01 step 3)
 * and the surface `RD-CLASS-02` is read through.
 *
 * It shows the classes the student is enrolled in and, when there are none, the empty state of
 * UF-02 step 1, which names the class code and links to `/gabung` - the leg the sign-in journey
 * needs before it can join anything. Modules, simulations and assessments belong to their own
 * milestones and are not a part of this shell.
 */
export default async function StudentHomePage() {
  await requirePageActor('student');
  const enrollments = await listOwnEnrollments(await headers());

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--page-max) flex-col gap-8 px-4 py-8 md:px-6 md:py-10 xl:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-h1 text-text">Beranda siswa</h1>
        <SignOutButton action={signOutAction} />
      </header>
      <main className="flex-1">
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
      </main>
    </div>
  );
}
