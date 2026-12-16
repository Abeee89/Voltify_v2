import { expect, test } from '@playwright/test';
import { DEMO, signInAsStudent } from './support/demo';

/*
 * E-103 of `M01 TEST-PLAN.md` section 1.3: a class join by code "enrolls once; class and teacher
 * names visible" (`FR-AUTH-003`, `USER-FLOW.md` UF-02).
 *
 * The journey writes one enrollment, so a second run on the same branch finds the student already
 * enrolled and the operation answers `CONFLICT`. Both outcomes are accepted - the caption of the
 * second is exactly the state the first produced - and the observable result that must hold either
 * way is asserted after it: the class appears on the student home with its teacher.
 */

test.describe('E-103: join a class by code', () => {
  test('the code enrolls the student once and the class appears with its teacher', async ({ page }) => {
    await signInAsStudent(page, DEMO.joiner.identifier, DEMO.joiner.pin, /\/siswa$/);

    await page.goto('/gabung');
    // The field up-cases what the student types, because a class code is upper case.
    await page.fill('#code', DEMO.classCode.toLowerCase());
    await expect(page.locator('#code')).toHaveValue(DEMO.classCode);
    await page.click('form button[type="submit"]');

    const joined = page.getByRole('heading', { level: 2, name: DEMO.className });
    const alreadyEnrolled = page.getByText('Anda sudah terdaftar di kelas ini.');
    await expect(joined.or(alreadyEnrolled)).toBeVisible();

    if (await joined.isVisible()) {
      // UF-02 step 3: the confirmation names the class and its teacher before the student continues.
      await expect(page.getByText(`Guru: ${DEMO.teacherName}`)).toBeVisible();
      await page.getByRole('link', { name: 'Mulai belajar' }).click();
    } else {
      await page.goto('/siswa');
    }

    await expect(page).toHaveURL(/\/siswa$/);
    await expect(page.getByText(`${DEMO.className} - ${DEMO.teacherName}`)).toBeVisible();
  });

  test('an unknown code is refused without revealing whether a class exists', async ({ page }) => {
    await signInAsStudent(page, DEMO.joiner.identifier, DEMO.joiner.pin, /\/siswa$/);
    await page.goto('/gabung');
    await page.fill('#code', 'ZZZZZZ');
    await page.click('form button[type="submit"]');
    // A dead code is a `CONFLICT`, so the banner carries the catalogue sentence of that code and
    // the field below the input carries the sentence that names the condition.
    await expect(
      page.getByText('Data sudah ada atau sedang dalam keadaan yang tidak memungkinkan tindakan ini.'),
    ).toBeVisible();
    await expect(page.locator('#code-error')).toContainText('Kode kelas sudah tidak berlaku.');
    // The form stays put: the student can try the code the teacher reads out next.
    await expect(page.locator('#code')).toHaveValue('ZZZZZZ');
  });

  test('the join screen is behind the student sign-in', async ({ page }) => {
    // RD-AUTH-01: an anonymous visit is sent to the student sign-in, not to the staff one.
    await page.goto('/gabung');
    await expect(page).toHaveURL(/\/siswa\/masuk$/);
  });
});