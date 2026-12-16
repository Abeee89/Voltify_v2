'use client';

import { useTransition } from 'react';
import { Button } from '@/components/ui/button';

/**
 * The sign-out control of the member shells (`OP-AUTH-03`).
 *
 * It takes its action as a prop because `COMPONENT-INVENTORY.md` section 8 rule 4 keeps a component
 * free of data access: the shell that renders it owns the entry point, and the button only reports
 * whether that entry point is in flight.
 */
export type SignOutButtonProps = {
  action: () => Promise<void>;
};

export function SignOutButton({ action }: SignOutButtonProps) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      loading={pending}
      loadingLabel="Keluar…"
      onClick={() => {
        startTransition(async () => {
          await action();
        });
      }}
    >
      Keluar
    </Button>
  );
}
