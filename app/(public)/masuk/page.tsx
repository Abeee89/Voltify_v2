import type { Metadata } from 'next';
import { SignInForm } from '@/components/auth/sign-in-form';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Tabs } from '@/components/ui/tabs';
import { AUTH_TABS } from '@/app/(public)/_lib/auth-tabs';
import { redirectAuthenticatedVisitor } from '@/app/(public)/_lib/visitor';
import { requestResetAction, signInStaffAction } from './actions';

export const metadata: Metadata = { title: 'Masuk - E-Learning Dasar Listrik' };

/**
 * RD-AUTH-01 on `/masuk` (`FR-AUTH-001`, `SITEMAP.md` section 1): anonymous only, the staff
 * sign-in form, and the redirect of a live session.
 */
export default async function StaffSignInPage() {
  await redirectAuthenticatedVisitor();

  return (
    <Card variant="raised" className="h-fit w-full max-w-100">
      <CardHeader>
        {/* The one `h1` of the page: `Masuk`, with the mode switch under it (`ACCESSIBILITY.md`
            section 2, `WIREFRAME-SPEC.md` section 2). */}
        <h1 className="text-h1 text-text">Masuk</h1>
        <Tabs label="Pilih jenis akun" items={AUTH_TABS} activeId="staff" className="mt-2" />
      </CardHeader>
      <CardContent>
        <SignInForm mode="staff" action={signInStaffAction} resetAction={requestResetAction} />
      </CardContent>
    </Card>
  );
}
