import type { Metadata } from 'next';
import { ChangeCredentialForm } from '@/components/auth/change-credential-form';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { requireChangeCredentialSession } from '@/app/(public)/_lib/visitor';
import { changeCredentialAction } from './actions';

export const metadata: Metadata = { title: 'Ganti kata sandi - E-Learning Dasar Listrik' };

/**
 * `/ganti-sandi` (`OP-AUTH-06`, `SITEMAP.md` section 1): every authenticated role, and the one
 * member surface a session with `must_change_credential` reaches (`USER-FLOW.md` UF-13 step 4).
 * The flag decides how much the page explains, never whether the operation is allowed.
 */
export default async function ChangeCredentialPage() {
  const session = await requireChangeCredentialSession();

  return (
    <Card variant="raised" className="h-fit w-full max-w-100">
      <CardHeader>
        <h1 className="text-h1 text-text">Ganti kata sandi</h1>
      </CardHeader>
      <CardContent>
        <ChangeCredentialForm
          action={changeCredentialAction}
          forced={session.mustChangeCredential}
        />
      </CardContent>
    </Card>
  );
}
