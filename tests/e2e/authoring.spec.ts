import { expect, test } from '@playwright/test';
import { DEMO, signInAsStaff, signInAsStudent } from './support/demo';

/*
 * E-201 of `M02 TEST-PLAN.md` section 1.3, on the demo dataset of section 2 (teacher, one student,
 * one class, subject DDTK):
 *
 * "teacher authors (save meta + section + objective), previews, publishes a module | the draft is
 * invisible to a student; after publish the student sees it"
 *
 * The journey walks `USER-FLOW.md` UF-09 steps 1-6 in order - create, sections with their live
 * preview, objectives, the completeness gate, publish, preview - and asserts the route-level half
 * of the visibility clause: the authoring surface is teacher-only, so a student who holds the
 * identifier of a draft is sent to their own home instead of the module.
 *
 * The reading half of the clause ("after publish the student sees it") is C02-04's: no student
 * reading surface exists yet, and `M02 TEST-PLAN.md` section 4 forbids asserting a surface that no
 * chapter owns. That clause is reported `BLOCKED (student reading surface is C02-04)` in
 * `docs/13-reports/C02-03-MODULE-AUTHORING-REPORT.md`, never silently dropped.
 *
 * The run leaves one module behind on the branch, because no operation deletes a module
 * (`API-SPEC.md` section 5 has no such operation). Two things keep a rerun green and the demo
 * dataset honest: the new module's `order_index` is derived from the list the page shows, which is
 * what the unique `(subject, order)` rule of `saveModuleMetaSchema` needs, and the module is
 * archived at the end of the journey, so the material students see does not grow with every run.
 */

test.describe('E-201: the teacher authors a module', () => {
  test('UF-09 steps 1-6 with the publication gate, and a student cannot open the draft', async ({
    page,
    browser,
  }) => {
    await signInAsStaff(page, DEMO.teacher.email, DEMO.teacher.secret, /\/guru$/);

    // UF-09 step 1: the list of the author's own modules, and the create form in place.
    await page.goto('/guru/modul');
    await expect(page.getByRole('heading', { level: 1, name: 'Modul' })).toBeVisible();
    const existing = await page.locator('main ul > li').count();
    const title = `Modul E-201 ${Date.now()}`;

    await page.getByRole('link', { name: 'Modul baru' }).click();
    await expect(page.locator('#title')).toBeVisible();

    const subjectValue = await page
      .locator('#subject_id option', { hasText: DEMO.subjectCode })
      .first()
      .getAttribute('value');
    await page.locator('#subject_id').selectOption(subjectValue ?? '');
    await page.locator('#title').fill(title);
    await page.locator('#order_index').fill(String(existing + 1));
    await page.getByRole('button', { name: 'Buat modul' }).click();

    // The redirect lands on the editor of the new draft.
    await expect(page).toHaveURL(/\/guru\/modul\/[0-9a-f-]{36}$/);
    const moduleId = page.url().split('/').pop() ?? '';
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.getByText('Draf', { exact: true })).toBeVisible();

    // The completeness gate: a draft with neither objective nor section cannot be published.
    await expect(page.getByText('Modul belum dapat diterbitkan:')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Terbitkan' })).toBeDisabled();

    // The draft is unreachable for a student: the authoring route is teacher-only.
    const studentContext = await browser.newContext();
    const studentPage = await studentContext.newPage();
    await signInAsStudent(studentPage, DEMO.student.identifier, DEMO.student.pin, /\/siswa$/);
    await studentPage.goto(`/guru/modul/${moduleId}`);
    await expect(studentPage).toHaveURL(/\/siswa$/);
    await studentContext.close();

    // UF-09 step 2: a section, previewed while it is typed.
    await page.getByRole('link', { name: 'Tambah bagian' }).click();
    await expect(page.locator('#heading')).toBeVisible();
    await page.locator('#heading').fill('Hukum Ohm');
    await page.locator('#content_markdown').fill('# Tegangan\n\nV = I x R');
    await expect(page.getByText('Tegangan', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Simpan bagian' }).click();
    await expect(page.getByRole('link', { name: 'Ubah' }).first()).toBeVisible();

    // UF-09 step 4: an objective with its cognitive level.
    await page.getByRole('link', { name: 'Tambah tujuan' }).click();
    await page.locator('#code').fill('TP-01');
    await page.locator('#statement').fill('Peserta didik mampu menghitung tegangan listrik.');
    await page.locator('#cognitive_level').selectOption('c3');
    await page.getByRole('button', { name: 'Simpan tujuan' }).click();
    await expect(page.getByText('TP-01', { exact: true })).toBeVisible();
    await expect(page.getByText('C3 · Menerapkan', { exact: true })).toBeVisible();

    // A save leaves its own panel open; the teacher returns to the overview to publish.
    await page.goto(`/guru/modul/${moduleId}`);

    // UF-09 step 6: the gate turns green, then the module is published.
    await expect(
      page.getByText('Modul lengkap: satu tujuan pembelajaran dan satu bagian berisi'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Terbitkan' }).click();
    await expect(
      page.getByText('Modul terbit. Materi belum masuk indeks tutor AI; siswa sudah dapat membacanya.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Arsipkan modul' })).toBeVisible();

    // UF-09 step 5: the preview is the reading view, under its banner.
    await page.getByRole('link', { name: 'Pratinjau' }).click();
    await expect(page).toHaveURL(/\?pratinjau=1$/);
    await expect(page.getByText('Pratinjau', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '1. Hukum Ohm' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tegangan' })).toBeVisible();

    await page.getByRole('link', { name: 'Kembali mengedit' }).click();
    await expect(page).toHaveURL(new RegExp(`/guru/modul/${moduleId}$`));

    // A published module is frozen, so no editing control is offered any more.
    await expect(page.getByRole('link', { name: 'Ubah metadata' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Tambah bagian' })).toHaveCount(0);

    // Hygiene for the next run on this branch, and for the demo dataset itself.
    await page.getByRole('button', { name: 'Arsipkan modul' }).click();
    await expect(
      page.getByText('Modul diarsipkan dan tidak lagi dapat dibuka siswa.'),
    ).toBeVisible();
  });
});

test.describe('E-201: the authoring surface is teacher-only', () => {
  test('a student reaches the module routes as a student of their own home', async ({ page }) => {
    await signInAsStudent(page, DEMO.student.identifier, DEMO.student.pin, /\/siswa$/);

    await page.goto('/guru/modul');
    await expect(page).toHaveURL(/\/siswa$/);

    await page.goto('/guru/modul/00000000-0000-4000-8000-000000000000');
    await expect(page).toHaveURL(/\/siswa$/);
  });
});
