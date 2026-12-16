import { expect, test } from '@playwright/test';
import { DEMO, signInAsStaff, signInAsStudent, signOut } from './support/demo';

/*
 * E-104 of `M01 TEST-PLAN.md` section 1.3: sign-out, and the reset flow.
 *
 * Two halves, and only the second is a state change:
 *
 * - sign-out (`OP-AUTH-03`) has to leave a session that no longer opens a guarded page, which is
 *   what "inert" means here - whether the library also clears the cookie or leaves it in place, the
 *   row behind it is gone, and the next guarded request is refused;
 * - the reset journey starts with the request (`OP-AUTH-04`) and continues on the tokenised link
 *   (`OP-AUTH-05`). M01 has no mailer and no inbox, so the link cannot be delivered to a browser:
 *   the request leg and the refusal of an unusable link are asserted here, and the leg that needs a
 *   delivered token is covered with a database fixture by I-104 in
 *   `tests/integration/identity-credential.test.ts`. The part of the journey a signed-in user does
 *   complete - `OP-AUTH-06` on `/ganti-sandi` - is asserted here end to end, and the demo secret is
 *   restored at the end so the dataset stays usable for the next run.
 *
 * A refusal is asserted through its caption rather than through `role="alert"`: Next renders its own
 * route announcer with that role in every document.
 */

test.describe('E-104: sign-out', () => {
  test('the session of a signed-out student opens nothing', async ({ page }) => {
    await signInAsStudent(page, DEMO.student.identifier, DEMO.student.pin, /\/siswa$/);

    await signOut(page);
    // The guarded pages refuse the request that follows a sign-out, whichever cookie survives it.
    await page.goto('/siswa');
    await expect(page).toHaveURL(/\/siswa\/masuk$/);
    await page.goto('/ganti-sandi');
    await expect(page).toHaveURL(/\/masuk$/);
  });

  test('a staff sign-out answers with the staff sign-in form', async ({ page }) => {
    await signInAsStaff(page, DEMO.teacher.email, DEMO.teacher.secret, /\/guru$/);
    await signOut(page);
    await page.goto('/guru');
    await expect(page).toHaveURL(/\/masuk$/);
  });
});

test.describe('E-104: reset flow', () => {
  test('the request is accepted without revealing whether the account exists', async ({ page }) => {
    await page.goto('/masuk');
    await page.getByRole('button', { name: 'Lupa kata sandi?' }).click();
    await expect(page.locator('#identifier')).toBeVisible();
    await page.fill('#identifier', DEMO.student.identifier);
    await page.getByRole('button', { name: 'Kirim permintaan reset' }).click();
    // The same answer for an account and for nobody: the panel speaks about "bila akun itu ada".
    await expect(page.getByRole('heading', { level: 2, name: 'Permintaan reset diterima' })).toBeVisible();
    await expect(page.getByText('Bila akun itu ada, permintaannya tercatat.')).toBeVisible();

    // A second request with an identifier no account carries reads the same.
    await page.getByRole('button', { name: 'Kembali ke halaman masuk' }).click();
    // A per-run identifier: three requests for one identifier inside an hour are `RATE_LIMITED`, and
    // a fixed value would make the fourth run of this file fail on a limit it did not reach itself.
    await page.getByRole('button', { name: 'Lupa kata sandi?' }).click();
    await page.fill('#identifier', `tidakada${Date.now()}`);
    await page.getByRole('button', { name: 'Kirim permintaan reset' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Permintaan reset diterima' })).toBeVisible();
  });

  test('an unusable reset link is refused instead of asked for a new secret', async ({ page }) => {
    await page.goto('/reset-sandi?token=bukan-token-yang-terbit');
    // The page renders the form: the operation owns the claim, and a reload must not burn a link.
    await page.fill('#secret', 'RahasiaBaru2026');
    await page.click('form button[type="submit"]');
    // A refused token is a page-level answer: the form is replaced by the refusal.
    await expect(page.getByText('Tautan reset sudah tidak berlaku. Minta tautan baru.')).toBeVisible();
    await expect(page.locator('form')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Kembali ke halaman masuk' })).toBeVisible();
  });

  test('the signed-in half of the journey changes the secret and restores it', async ({ page }) => {
    const temporary = 'E2E-guru-pass-2026';
    await signInAsStaff(page, DEMO.teacher.email, DEMO.teacher.secret, /\/guru$/);

    // OP-AUTH-06, the step UF-13 ends on: a new secret and a return to the role home.
    await page.goto('/ganti-sandi');
    await page.fill('#current', DEMO.teacher.secret);
    await page.fill('#next', temporary);
    await page.click('form button[type="submit"]');
    await expect(page).toHaveURL(/\/guru$/);

    await signOut(page);
    await signInAsStaff(page, DEMO.teacher.email, temporary, /\/guru$/);
    // The previous secret is gone.
    await signOut(page);
    await signInAsStaff(page, DEMO.teacher.email, DEMO.teacher.secret);
    await expect(page.getByText('Email atau kata sandi tidak cocok.')).toBeVisible();

    // Restore the demo secret, so the dataset is what the seed left.
    await signInAsStaff(page, DEMO.teacher.email, temporary, /\/guru$/);
    await page.goto('/ganti-sandi');
    await page.fill('#current', temporary);
    await page.fill('#next', DEMO.teacher.secret);
    await page.click('form button[type="submit"]');
    await expect(page).toHaveURL(/\/guru$/);
  });
});