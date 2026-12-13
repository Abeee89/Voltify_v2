// I-001 (M00 TEST-PLAN section 1, risk R-004): `platform/**` imports neither `modules/**` nor
// `app/**` - the inward-only rule of SDD.md section 5. The scan is recursive, so the skeleton
// cannot set a precedent for a later milestone.

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(path));
    else if (/\.tsx?$/.test(entry.name)) files.push(path);
  }
  return files;
}

const forbidden = [/^@\/modules\//, /^@\/app\//, /^\.\.\/(\.\.\/)*modules\//, /^\.\.\/(\.\.\/)*app\//];

test('I-001: platform/** imports nothing from modules/** or app/**', () => {
  const files = sourceFiles(join(root, 'platform'));
  const scanned = files.map((file) => relative(root, file).replace(/\\/g, '/'));

  // The scan must not pass vacuously.
  expect(scanned).toContain('platform/config/env.ts');
  expect(scanned).toContain('platform/errors/app-error.ts');
  expect(scanned).toContain('platform/obs/logger.ts');

  const offenders = files.flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/from\s+['"]([^'"]+)['"]/g)]
      .map((match) => match[1] ?? '')
      .filter((specifier) => forbidden.some((pattern) => pattern.test(specifier)))
      .map((specifier) => `${relative(root, file)} -> ${specifier}`),
  );

  expect(offenders).toEqual([]);
});
