import { expect, test, type Page } from '@playwright/test';
import { DEMO, signInAsStudent } from '../support/demo';

/*
 * E-301..E-304 of `M03 TEST-PLAN.md` (C03-03):
 * - E-301 drag/keyboard parameter change updates scene and formula panel;
 * - E-302 keyboard-only traversal of the implemented surfaces;
 * - E-303 safe/K3 mode gates the hazard overlay and announces it once;
 * - E-304 deep-link clamping and unknown-key not-found.
 *
 * The demo seed is required; the suite self-skips on a checkout without a
 * disposable database, matching the integration-test contract.
 */

async function studentPage(page: Page): Promise<void> {
  await signInAsStudent(page, DEMO.student.identifier, DEMO.student.pin, /\/siswa$/);
}

test.describe('C03-03 simulation UI', () => {
  test.skip(!process.env.DATABASE_URL, 'requires the seeded demo database');

  test('E-301: a parameter change updates the scene, formula panel and URL', async ({ page }) => {
    await studentPage(page);
    await page.goto('/siswa/simulasi/ohm-law');

    await expect(page.getByRole('heading', { level: 1, name: 'Hukum Ohm' })).toBeVisible();
    await expect(page.getByTestId('simulation-scene')).toHaveAttribute('data-scene-key', 'ohm-law');
    await expect(page.getByTestId('simulation-version')).toContainText('1.0.0');
    const panel = page.getByTestId('simulation-formula-panel');
    await expect(panel).toContainText('I = V / R');
    await expect(page.getByRole('img', { name: /Tegangan 9 V/ })).toBeVisible();

    const voltage = page.getByLabel('Tegangan', { exact: true });
    await voltage.focus();
    await page.keyboard.press('ArrowRight');
    await expect(voltage).toHaveAttribute('aria-valuetext', '10 V');
    await expect(panel).toContainText('45,5 mA');
    await expect(page.getByTestId('simulation-announcement')).toContainText('Tegangan: 10 V');
  });

  test('E-302: every rendered control is focusable and a range responds to arrows', async ({ page }) => {
    await studentPage(page);
    const keys = [
      'resistor-color-code',
      'ohm-law',
      'series-parallel',
      'power-energy',
      'cable-sizing',
      'protection-device',
    ];

    for (const key of keys) {
      await page.goto(`/siswa/simulasi/${key}`);
      const controls = page.locator('main [data-testid^="control-"] :is(input, select)');
      const count = await controls.count();
      expect(count, key).toBeGreaterThan(0);

      for (let index = 0; index < count; index += 1) {
        await controls.nth(index).focus();
        await expect(controls.nth(index), `${key} control ${index}`).toBeFocused();
      }

      const range = page.locator('main [data-testid^="control-"] input[type="range"]').first();
      await range.focus();
      const before = await range.inputValue();
      await page.keyboard.press('ArrowRight');
      let after = await range.inputValue();
      if (after === before) {
        await page.keyboard.press('ArrowLeft');
        after = await range.inputValue();
      }
      expect(after, `${key} arrow key changes the range`).not.toBe(before);
    }
  });

  test('E-303: mode K3 reveals the hazard overlay; safe mode hides it', async ({ page }) => {
    await studentPage(page);
    await page.goto('/siswa/simulasi/protection-device');

    await page.locator('#sim-loadState').selectOption('short');
    await expect(page.getByTestId('simulation-hazard-overlay')).toHaveCount(0);

    await page.getByLabel('Mode K3').check();
    const overlay = page.getByTestId('simulation-hazard-overlay');
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText('pengaman trip');
    await expect(page.getByTestId('simulation-announcement')).toContainText('Peringatan K3');

    await page.getByLabel('Mode aman').check();
    await expect(page.getByTestId('simulation-hazard-overlay')).toHaveCount(0);
  });
  test('E-304: out-of-range deep-link values clamp and unknown keys are not found', async ({ page }) => {
    await studentPage(page);
    await page.goto('/siswa/simulasi/ohm-law?voltage=999&resistance=3');

    await expect(page.getByTestId('simulation-clamped')).toContainText(
      'Nilai dibatasi ke batas aman',
    );
    await expect(page).toHaveURL(/voltage=220/);
    await expect(page).toHaveURL(/resistance=10/);
    const voltage = page.getByLabel('Tegangan', { exact: true });
    await expect(voltage).toHaveAttribute('aria-valuetext', '220 V');
    await expect(page.getByTestId('simulation-formula-panel')).toContainText('22 A');

    await page.goto('/siswa/simulasi/not-a-simulation');
    await expect(page.getByRole('heading', { level: 1, name: 'Simulasi tidak ditemukan' })).toBeVisible();
  });
});