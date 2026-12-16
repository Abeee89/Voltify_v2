import { expect, type Page } from '@playwright/test';

/*
 * The demo dataset of `platform/db/seed/demo.ts`, which `M01 TEST-PLAN.md` section 2 requires the
 * e2e journeys to run against: fixed identifiers, one class, one live code and two students in
 * different states.
 *
 * The identifiers are the seed's, not free choices: `siswa01` is enrolled in `X TITL 1`, `siswa02`
 * is deliberately not, so the join journey has a student who can still join.
 */
export const DEMO = {
  teacher: { email: 'guru1@example.test', secret: 'guru1pass' },
  admin: { email: 'admin@example.test', secret: 'AdminDemo2026x!' },
  student: { identifier: 'siswa01', pin: '123456' },
  joiner: { identifier: 'siswa02', pin: '123456' },
  className: 'X TITL 1',
  teacherName: 'Guru Satu',
  classCode: 'DEMO01',
  /** The one reference subject of the seed (`platform/db/seed/reference.ts`). */
  subjectCode: 'DDTK',
} as const;

/**
 * Waits for a server action's redirect.
 *
 * A submitted action keeps running after `click` resolves, so a journey that navigates immediately
 * afterwards races the redirect and lands on a page as the anonymous visitor it still is in that
 * request. `landing` is the path the credential should reach; a journey that expects a *refusal*
 * passes `undefined` and waits on the caption instead.
 */
async function settled(page: Page, landing: RegExp | undefined): Promise<void> {
  if (landing !== undefined) await expect(page).toHaveURL(landing);
}

/** The staff sign-in of `USER-FLOW.md` UF-01 (`/masuk`, OP-AUTH-02). */
export async function signInAsStaff(
  page: Page,
  email: string,
  secret: string,
  landing?: RegExp,
): Promise<void> {
  await page.goto('/masuk');
  await page.fill('#email', email);
  await page.fill('#secret', secret);
  await page.click('form button[type="submit"]');
  await settled(page, landing);
}

/** The student sign-in of `USER-FLOW.md` UF-01 (`/siswa/masuk`, OP-AUTH-01). */
export async function signInAsStudent(
  page: Page,
  identifier: string,
  pin: string,
  landing?: RegExp,
): Promise<void> {
  await page.goto('/siswa/masuk');
  await page.fill('#identifier', identifier);
  await page.fill('#secret', pin);
  await page.click('form button[type="submit"]');
  await settled(page, landing);
}

/** `Keluar` on any member home (OP-AUTH-03), from the button the shells render. */
export async function signOut(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Keluar' }).click();
  await expect(page.locator('h1')).toHaveText('Masuk');
}