import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';

/**
 * The refusal of a reset link that cannot be used, on `/reset-sandi` (`USER-FLOW.md` UF-13 step 2).
 *
 * Two arrivals share it: a page opened without a token at all, and a token the operation refused
 * because it is expired, already used or never issued. The second case is a field-level
 * `VALIDATION_FAILED` naming `token` (`modules/identity` `invalidResetToken`), and the token is a
 * hidden field with no control of its own - a summary that offered "fix the marked field" would
 * point at nothing. So the refusal is a page-level banner with the remedy that exists: a new
 * request from the sign-in form.
 *
 * The operation's own sentence is the default, so the two arrivals cannot drift apart in wording.
 */
export type ResetLinkProblemProps = {
  message?: string;
};

export function ResetLinkProblem({
  message = 'Tautan reset sudah tidak berlaku. Minta tautan baru.',
}: ResetLinkProblemProps) {
  return (
    <div className="flex flex-col gap-4">
      <ErrorBanner variant="page" message={message} />
      <p className="text-body text-text-muted">
        Buka halaman ini dari tautan reset terbaru yang Anda terima, atau minta tautan baru dari
        halaman masuk.
      </p>
      <div>
        <Button asChild variant="secondary">
          <Link href="/masuk">Kembali ke halaman masuk</Link>
        </Button>
      </div>
    </div>
  );
}
