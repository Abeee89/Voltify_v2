import { expect, test } from '@playwright/test';
import { DEMO, sessionCookie, signInAsStaff, signInAsStudent, signOut } from './support/demo';

/*
 * E-104 of `M01 TEST-PLAN.md` section 1.3: sign-out, and the reset flow.
 *
 * Two halves, and only the second is a state change:
 *
 * - sign-out (`OP-AUTH-03`) has to leave a cookie that no longer opens a guarded page, which is
 *   what "inert" means here - the browser keeps the cookie, the server stops honouring it;
 * - the reset journey starts with the request (`OP-AUTH-04`) and continues on the tokenised link
 *   (`OP-AUTH-05`). M01 has no mailer and no inbox, so the link cannot be delivered to a browser:
 *   the request leg and the refusal of an unusable link are asserted here, and the leg that needs
 *   a delivered token is covered with a database fixture by I-104 in
 *   `tests/integration/identity-credential.test.ts`. The part of the journey a signed-in user does
 *   complete - `OP-AUTH-06` on `/ganti-sandi` - is asserted here end to end, and the demo secret is
 *   restored at the end so the dataset stays usable for the next run.
 */

test.describe('E-104: sign-out', () => {
  test('the cookie of a signed-out session opens nothing', async ({ page }) => {
    await signInAsStudent(page, DEMO.student.identifier, DEMO.student.pin);
    await expect(page).toHaveURL(/\/siswa$/);

    await signOut(page);
    // The library keeps the cookie, and the session behind it is gone: the guarded page refuses it.
    await page.goto('/siswa');
    await expect(page).toHaveURL(/\/siswa\/masuk$/);
    await page.goto('/ganti-sandi');
    await expect(page).toHaveURL(/\/masuk$/);
  });

  test('a staff sign-out answers with the staff sign-in form', async ({ page }) => {
    await signInAsStaff(page, DEMO.teacher.email, DEMO.teacher.secret);
    await expect(page).toHaveURL(/\/guru$/);
    await signOut(page);
    expect(await sessionCookie(page)).not.toBe('');
    await page.goto('/guru');
    await expect(page).toHaveURL(/\/masuk$/);
  });
});

test.describe('E-104: reset flow', () => {
  test('the request is accepted without revealing whether the account exists', async ({ page }) => {
    await page.goto('/masuk');
    await page.click('text/Lupa kata sandi?');
    await expect(page.locator('#identifier')).toBeVisible();
    await page.fill('#identifier', DEMO.student.identifier);
    await page.click('text/Kirim permintaan reset');
    // The same answer for an account and for nobody: the panel speaks about "bila akun itu ada".
    await expect(page.getByRole('heading', { level: 2, name: 'Permintaan reset diterima' })).toBeVisible();
    await expect(page.getByText('Bila akun itu ada, permintaannya tercatat.')).toBeVisible();

    // A second request with an identifier no account carries reads the same.
    await page.click('text/Kembali ke halaman masuk');
    await page.click('text/Lupa kata sandi?');
    await page.fill('#identifier', 'tidakada2026');
    await page.click('text/Kirim permintaan reset');
    await expect(page.getByRole('heading', { level: 2, name: 'Permintaan reset diterima' })).toBeVisible();
  });

  test('an unusable reset link is refused instead of asked for a new secret', async ({ page }) => {
    await page.goto('/reset-sandi?token=bukan-token-yang-terbit');
    // Nothing to submit: the page has no form, and it says why.
    await expect(page.getByRole('alert')).toContainText('Tautan reset sudah tidak berlaku. Minta tautan baru.');
    await expect(page.locator('form')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Kembali ke halaman masuk' })).toBeVisible();
  });

  test('the signed-in half of the journey changes the secret and restores it', async ({ page }) => {
    const temporary = 'E2E-guru-pass-2026';
    await signInAsStaff(page, DEMO.teacher.email, DEMO.teacher.secret);
    await expect(page).toHaveURL(/\/guru$/);

    // OP-AUTH-06, the step UF-13 ends on: a new secret and a return to the role home.
    await page.goto('/ganti-sandi');
    await page.fill('#current', DEMO.teacher.secret);
    await page.fill('#next', temporary);
    await page.click('form button[type="submit"]');
    await expect(page).toHaveURL(/\/guru$/);

    await signOut(page);
    await signInAsStaff(page, DEMO.teacher.email, temporary);
    await expect(page).toHaveURL(/\/guru$/);
    // The previous secret is gone.
    await signOut(page);
    await signInAsStaff(page, DEMO.teacher.email, DEMO.teacher.secret);
    await expect(page.getByRole('alert')).toContainText('Email atau kata sandi tidak cocok.');

    // Restore the demo secret, so the dataset is what the seed left.
    await signInAsStaff(page, DEMO.teacher.email, temporary);
    await expect(page).toHaveURL(/\/guru$/);
    await page.goto('/ganti-sandi');
    await page.fill('#current', temporary);
    await page.fill('#next', DEMO.teacher.secret);
    await page.click('form button[type="submit"]');
    await expect(page).toHaveURL(/\/guru$/);
  });
});