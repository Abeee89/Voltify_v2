import { expect, test } from '@playwright/test';
import { DEMO, signInAsStaff, signInAsStudent } from './support/demo';

/*
 * E-202 of `M02 TEST-PLAN.md` section 1.3, on the demo dataset of section 2:
 *
 * "student opens a published module; reads a section with formula/diagram/simulation; completion
 * recorded once; next module offered"
 *
 * The demo seed has no modules (C02-05 owns seeded material), so the journey authors and publishes
 * one through the teacher surface of E-201's flow, then signs in as the enrolled student. The
 * module deliberately has one section, which is both the last section and the completion gate, so
 * the panel's automatic submission is the transition under test. The completion assertion is made
 * again after a reload: the second visit must read the stored state, not submit a second time.
 *
 * The simulation leg is E-203's and is `BLOCKED` on the catalog (`F-138`); this journey does not
 * assert an embed that no M02 surface can create. The formula leg is visible: the section body
 * carries inline and display TeX, and the assertion is the KaTeX DOM, not a screenshot.
 */

const configured = Boolean(process.env.E2E_BASE_URL ?? process.env.DATABASE_URL);

test.describe('E-202: the student reads and completes a module', () => {
  test.skip(
    !configured,
    'needs a seeded Neon branch and `npm run dev` (or E2E_BASE_URL pointing at one)',
  );

  test('reading view, formula, one completion and a stored second visit', async ({
    page,
    browser,
  }) => {
    await signInAsStaff(page, DEMO.teacher.email, DEMO.teacher.secret, /\/guru$/);

    await page.goto('/guru/modul');
    const existing = await page.locator('main ul > li').count();
    const title = `Modul E-202 ${Date.now()}`;

    await page.getByRole('link', { name: 'Modul baru' }).click();
    const subjectValue = await page
      .locator('#subject_id option', { hasText: DEMO.subjectCode })
      .first()
      .getAttribute('value');
    await page.locator('#subject_id').selectOption(subjectValue ?? '');
    await page.locator('#title').fill(title);
    await page.locator('#order_index').fill(String(existing + 1));
    await page.getByRole('button', { name: 'Buat modul' }).click();
    await expect(page).toHaveURL(/\/guru\/modul\/[0-9a-f-]{36}$/);
    const moduleId = page.url().split('/').pop() ?? '';

    await page.getByRole('link', { name: 'Tambah bagian' }).click();
    await page.locator('#heading').fill('Hukum Ohm');
    await page.locator('#content_type').selectOption('formula');
    await page.locator('#content_markdown').fill('$$V = I \\times R$$');
    // UF-09 step 3: the preview is the reading renderer, including KaTeX.
    await expect(page.locator('.katex').first()).toBeVisible();
    await page.getByRole('button', { name: 'Simpan bagian' }).click();
    await expect(page.getByRole('link', { name: 'Ubah' }).first()).toBeVisible();

    await page.getByRole('link', { name: 'Tambah bagian' }).click();
    await page.locator('#heading').fill('Rangkaian seri');
    await page.locator('#content_type').selectOption('diagram');
    await page
      .locator('#content_markdown')
      .fill('```diagram series\n```\nDua resistor disusun berurutan.');
    await expect(page.locator('svg[role="img"]').first()).toBeVisible();
    await page.getByRole('button', { name: 'Simpan bagian' }).click();
    await expect(page.getByRole('link', { name: 'Ubah' })).toHaveCount(2);

    await page.getByRole('link', { name: 'Tambah tujuan' }).click();
    await page.locator('#code').fill('TP-01');
    await page.locator('#statement').fill('Peserta didik mampu menghitung tegangan listrik.');
    await page.locator('#cognitive_level').selectOption('c3');
    await page.getByRole('button', { name: 'Simpan tujuan' }).click();
    await expect(page.getByText('TP-01', { exact: true })).toBeVisible();

    await page.goto(`/guru/modul/${moduleId}`);
    await page.getByRole('button', { name: 'Terbitkan' }).click();
    await expect(
      page.getByText('Modul terbit. Materi belum masuk indeks tutor AI; siswa sudah dapat membacanya.'),
    ).toBeVisible();

    const studentContext = await browser.newContext();
    const studentPage = await studentContext.newPage();
    const externalRequests: string[] = [];
    const appOrigin = new URL(process.env.E2E_BASE_URL ?? 'http://localhost:3000').origin;
    studentPage.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol.startsWith('http') && url.origin !== appOrigin) {
        externalRequests.push(url.href);
      }
    });

    await signInAsStudent(studentPage, DEMO.student.identifier, DEMO.student.pin, /\/siswa$/);
    await studentPage.goto('/siswa/modul');
    await studentPage.getByRole('link', { name: new RegExp(title) }).click();
    await expect(studentPage).toHaveURL(new RegExp(`/siswa/modul/${moduleId}$`));

    await expect(studentPage.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(studentPage.getByRole('navigation', { name: 'Bagian modul' })).toBeVisible();
    await expect(studentPage.getByRole('heading', { level: 2, name: 'Hukum Ohm' })).toBeVisible();
    await expect(studentPage.locator('.katex').first()).toBeVisible();
    await expect(studentPage.getByRole('heading', { name: 'Tujuan pembelajaran' })).toBeVisible();
    await expect(studentPage.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');

    // Section navigation: the second section is the last one and carries the inline SVG.
    await studentPage.getByRole('link', { name: 'Berikutnya' }).click();
    await expect(studentPage).toHaveURL(new RegExp(`/siswa/modul/${moduleId}\\?bagian=`));
    await expect(
      studentPage.getByRole('heading', { level: 2, name: 'Rangkaian seri' }),
    ).toBeVisible();
    await expect(studentPage.locator('svg[role="img"]').first()).toBeVisible();
    await expect(studentPage.getByRole('link', { name: 'Sebelumnya' })).toBeVisible();

    // The last section is the completion gate, so the panel submits itself once.
    await expect(
      studentPage.getByText('Modul selesai. Kemajuan Anda tersimpan.'),
    ).toBeVisible({ timeout: 20_000 });
    await expect(studentPage.getByText('Selesai', { exact: true })).toBeVisible();
    await expect(studentPage.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    expect(externalRequests).toEqual([]);

    // A second visit reads the stored completion instead of writing it again.
    await studentPage.reload();
    await expect(
      studentPage.getByText('Modul ini sudah selesai. Kemajuan Anda tersimpan.'),
    ).toBeVisible();
    await expect(studentPage.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    await expect(studentPage.getByText('Ini modul terakhir pada mata pelajaran ini.')).toBeVisible();
    await studentContext.close();

    // Hygiene: the demo branch does not grow a module with every run.
    await page.goto(`/guru/modul/${moduleId}`);
    await page.getByRole('button', { name: 'Arsipkan modul' }).click();
    await expect(
      page.getByText('Modul diarsipkan dan tidak lagi dapat dibuka siswa.'),
    ).toBeVisible();
  });
});