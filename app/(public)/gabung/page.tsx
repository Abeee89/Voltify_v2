import type { Metadata } from 'next';
import { JoinForm } from '@/components/auth/join-form';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { joinClassAction } from './actions';

export const metadata: Metadata = { title: 'Gabung kelas - E-Learning Dasar Listrik' };

/**
 * RD-CLASS-06's screen: `/gabung` is for a signed-in student only (`SITEMAP.md` section 1). An
 * anonymous visitor is sent to the student sign-in form, a flagged session to the credential
 * change, and staff to their own home - the page itself never explains a door the reader cannot
 * open.
 */
export default async function JoinClassPage() {
  await requirePageActor('student');

  return (
    <Card variant="raised" className="h-fit w-full max-w-100">
      <CardHeader>
        <h1 className="text-h1 text-text">Gabung kelas</h1>
        <p className="text-body text-text-muted">
          Masukkan kode kelas yang diberikan guru Anda.
        </p>
      </CardHeader>
      <CardContent>
        <JoinForm action={joinClassAction} />
      </CardContent>
    </Card>
  );
}
