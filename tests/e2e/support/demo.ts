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
} as const;

/** The staff sign-in of `USER-FLOW.md` UF-01 (`/masuk`, OP-AUTH-02). */
export async function signInAsStaff(page: Page, email: string, secret: string): Promise<void> {
  await page.goto('/masuk');
  await page.fill('#email', email);
  await page.fill('#secret', secret);
  await page.click('form button[type="submit"]');
}

/** The student sign-in of `USER-FLOW.md` UF-01 (`/siswa/masuk`, OP-AUTH-01). */
export async function signInAsStudent(page: Page, identifier: string, pin: string): Promise<void> {
  await page.goto('/siswa/masuk');
  await page.fill('#identifier', identifier);
  await page.fill('#secret', pin);
  await page.click('form button[type="submit"]');
}

/** `Keluar` on any member home (OP-AUTH-03), from the button the shells render. */
export async function signOut(page: Page): Promise<void> {
  await page.click('text/Keluar');
  await expect(page.locator('h1')).toHaveText('Masuk');
}

/** The cookie the page currently holds, so a journey can prove it went inert. */
export async function sessionCookie(page: Page): Promise<string> {
  const cookies = await page.context().cookies();
  return cookies
    .filter((cookie) => cookie.name.includes('session'))
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join('; ');
}
