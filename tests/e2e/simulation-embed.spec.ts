import { expect, test } from '@playwright/test';
import { DEMO, signInAsStudent } from './support/demo';

/*
 * E-203 of `M02 TEST-PLAN.md` section 1.3:
 *
 * "simulation embed: a module with a declared simulation exposes one inline harness whose parameter
 * state survives the deep-link transition | inline harness present; state carried to
 * `/siswa/simulasi/<simId>`; the M03 harness honors the declared contract (snapshot ≤ 8 KB)"
 *
 * BLOCKED by `F-138`: the `simulations` catalog and the harness are M03 (C03-05), and no M02
 * surface creates a `module_simulation_links` row. The reading view's mount contract - one
 * `data-testid="simulation-embed"` per link, the simulation identifier, the order and the stable
 * `/siswa/simulasi/<id>` destination - is unit-tested in
 * `tests/unit/learning/simulation-embed.test.tsx`. This journey is kept as the integration point
 * for M03's seed and is skipped until that catalog exists.
 */

test.describe('E-203: simulation embed and deep link', () => {
  test.skip(true, 'BLOCKED by F-138: the simulations catalog and harness are M03 (C03-05)');

  test('the inline embed keeps its parameter state across the deep-link transition', async ({
    page,
  }) => {
    await signInAsStudent(page, DEMO.student.identifier, DEMO.student.pin, /\/siswa$/);
    await page.goto('/siswa/modul');
    await page.locator('main ul > li a').first().click();

    const embed = page.locator('[data-testid="simulation-embed"]').first();
    await expect(embed).toBeVisible();
    const simulationId = await embed.getAttribute('data-simulation-id');
    expect(simulationId).toMatch(/^[0-9a-f-]{36}$/);
    await expect(embed).toHaveAttribute('data-order-index', /\d+/);

    await embed.getByRole('link', { name: 'Buka penuh' }).click();
    await expect(page).toHaveURL(new RegExp(`/siswa/simulasi/${simulationId}$`));
    await page.goBack();
    await expect(embed).toBeVisible();
  });
});