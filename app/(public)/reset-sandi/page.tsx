import type { Metadata } from 'next';
import { ResetConfirmForm } from '@/components/auth/reset-confirm-form';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ResetLinkProblem } from '@/components/auth/reset-link-problem';
import { redirectAuthenticatedVisitor } from '@/app/(public)/_lib/visitor';
import { resetConfirmAction } from './actions';

export const metadata: Metadata = { title: 'Kata sandi baru - E-Learning Dasar Listrik' };

/**
 * `/reset-sandi` (`OP-AUTH-05`, `SITEMAP.md` section 1): anonymous only, the tokenised link's
 * confirmation screen (`USER-FLOW.md` UF-13 step 2).
 *
 * A page opened without a token has nothing to submit, so it answers with the refusal the
 * operation gives a token that is expired, already claimed or never issued (`ResetLinkProblem`).
 * Every token that does reach the operation is still decided by it.
 */
export default async function ResetCredentialPage({
  searchParams,
}: {
  searchParams: Promise<{ readonly token?: string | readonly string[] }>;
}) {
  await redirectAuthenticatedVisitor();
  const { token } = await searchParams;
  const usable = typeof token === 'string' && token.trim() !== '';

  return (
    <Card variant="raised" className="h-fit w-full max-w-100">
      <CardHeader>
        <h1 className="text-h1 text-text">Kata sandi baru</h1>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {usable ? (
          <ResetConfirmForm action={resetConfirmAction} token={token} />
        ) : (
          <ResetLinkProblem />
        )}
      </CardContent>
    </Card>
  );
}
