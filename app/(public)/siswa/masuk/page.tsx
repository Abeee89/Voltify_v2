import type { Metadata } from 'next';
import { SignInForm } from '@/components/auth/sign-in-form';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Tabs } from '@/components/ui/tabs';
import { AUTH_TABS } from '@/app/(public)/_lib/auth-tabs';
import { redirectAuthenticatedVisitor } from '@/app/(public)/_lib/visitor';
import { requestResetAction, signInStudentAction } from './actions';

export const metadata: Metadata = { title: 'Masuk siswa - E-Learning Dasar Listrik' };

/**
 * RD-AUTH-01 on `/siswa/masuk` (`FR-AUTH-001`, `SITEMAP.md` section 1): anonymous only, the student
 * form, and the redirect of a live session.
 */
export default async function StudentSignInPage() {
  await redirectAuthenticatedVisitor();

  return (
    <Card variant="raised" className="h-fit w-full max-w-100">
      <CardHeader>
        <h1 className="text-h1 text-text">Masuk</h1>
        <Tabs label="Pilih jenis akun" items={AUTH_TABS} activeId="student" className="mt-2" />
      </CardHeader>
      <CardContent>
        <SignInForm mode="student" action={signInStudentAction} resetAction={requestResetAction} />
      </CardContent>
    </Card>
  );
}
