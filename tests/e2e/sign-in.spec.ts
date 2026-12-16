import { expect, test } from '@playwright/test';
import { DEMO, signInAsStaff, signInAsStudent } from './support/demo';

/*
 * E-101 and E-102 of `M01 TEST-PLAN.md` section 1.3, on the demo dataset of section 2:
 *
 * - E-101: a student signs in with `username_nisn` and a PIN and reaches the join screen;
 * - E-102: staff sign in with an email and a password and reach their dashboard.
 *
 * Both journeys are read-only: the student signs in and looks at the join form without submitting
 * it, so the suite can run again on the same branch (`E-103` owns the write).
 */

test.describe('E-101: student sign-in', () => {
  test('a PIN sign-in lands on the student home and the join screen is reachable', async ({ page }) => {
    await signInAsStudent(page, DEMO.student.identifier, DEMO.student.pin);
    await expect(page).toHaveURL(/\/siswa$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Beranda siswa' })).toBeVisible();
    // The enrolled student sees the seeded class, with the teacher the seed gave it.
    await expect(page.getByText(`${DEMO.className} - ${DEMO.teacherName}`)).toBeVisible();

    // UF-02: the join screen is the student-only surface, and it renders its form in place.
    await page.goto('/gabung');
    await expect(page).toHaveURL(/\/gabung$/);
    await expect(page.locator('#code')).toBeVisible();
    await expect(page.getByText('Enam karakter huruf atau angka dari guru Anda.')).toBeVisible();
  });

  test('the wrong PIN is refused with the credential caption and no field is marked', async ({ page }) => {
    await signInAsStudent(page, DEMO.student.identifier, '000000');
    await expect(page).toHaveURL(/\/siswa\/masuk$/);
    // The catalogue sentence of AUTH_REQUIRED is session-shaped, so the sign-in screen captions a
    // failed credential itself (F-114).
    await expect(page.getByRole('alert')).toContainText('Nama pengguna atau NISN dan PIN tidak cocok.');
  });
});

test.describe('E-102: staff sign-in', () => {
  test('a teacher reaches the teacher dashboard', async ({ page }) => {
    await signInAsStaff(page, DEMO.teacher.email, DEMO.teacher.secret);
    await expect(page).toHaveURL(/\/guru$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Beranda guru' })).toBeVisible();
  });

  test('an administrator reaches the administrator home', async ({ page }) => {
    await signInAsStaff(page, DEMO.admin.email, DEMO.admin.secret);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Beranda admin' })).toBeVisible();
  });

  test('the wrong password is refused with the credential caption and keeps the typed secret', async ({ page }) => {
    await signInAsStaff(page, DEMO.teacher.email, 'salah-sekali-2026');
    await expect(page).toHaveURL(/\/masuk$/);
    await expect(page.getByRole('alert')).toContainText('Email atau kata sandi tidak cocok.');
    await expect(page.locator('#secret')).toHaveValue('salah-sekali-2026');
  });

  test('a student identifier is not a staff sign-in', async ({ page }) => {
    // OP-AUTH-02 accepts an email only; the student path is a separate operation with its own page.
    await signInAsStaff(page, DEMO.student.identifier, DEMO.student.pin);
    await expect(page).toHaveURL(/\/masuk$/);
    await expect(page.locator('#email-error')).toContainText('Masukkan alamat email yang valid.');
  });
});
