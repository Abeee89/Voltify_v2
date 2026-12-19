'use server';

import { auth } from '@/platform/auth';
import { redirect } from 'next/navigation';
import { recordAttempt } from '@/modules/simulation/service';
import { recordAttemptSchema, type RecordAttemptInput } from '@/modules/simulation/schema';
import { z } from 'zod';

/**
 * OP-SIM-01 recordAttempt server action (C03-05).
 *
 * Records a simulation attempt with server-side guards:
 * - catalog key exists
 * - engine version matches catalog
 * - catalog row is enabled
 * - module_id enrollment (if present)
 *
 * Returns the attempt_id on success, redirects to the same page on failure.
 */
export async function recordAttemptAction(formData: FormData): Promise<void> {
  // Get the authenticated student
  const session = await auth();
  if (!session?.user) {
    redirect('/masuk');
  }

  const actor = session.user;

  // Parse the form data into a Zod schema
  const raw = {
    simulation_key: formData.get('simulation_key') as string,
    module_id: formData.get('module_id') as string | null,
    params: formData.get('params') as string,
    result: formData.get('result') as string,
    engine_version: formData.get('engine_version') as string,
  };

  const validated = recordAttemptSchema.safeParse(raw);

  if (!validated.success) {
    console.error('recordAttempt validation failed:', validated.error.flatten().fieldErrors);
    redirect(`/siswa/simulasi/${formData.get('simulation_key')}`);
  }

  const input: RecordAttemptInput = validated.data;

  try {
    await recordAttempt(actor, input);
  } catch (error) {
    console.error('recordAttempt failed:', error);
    redirect(`/siswa/simulasi/${input.simulation_key}`);
  }
}
