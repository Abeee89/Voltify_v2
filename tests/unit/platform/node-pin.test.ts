// U-001 (M00 TEST-PLAN section 1): the Node LTS major is pinned in `.nvmrc` and in the
// `engines` range of package.json (TECH-STACK.md section 2.2), so a shell, CI and the later
// Vercel project setting cannot drift apart.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const manifest = JSON.parse(readFileSync(`${root}package.json`, 'utf8')) as {
  engines?: Record<string, string>;
};

test('U-001: .nvmrc and engines.node pin the same Node major', () => {
  const pinned = readFileSync(`${root}.nvmrc`, 'utf8').trim();
  expect(pinned).toMatch(/^\d+$/);

  const range = manifest.engines?.node ?? '';
  expect(range).toContain(`>=${pinned}.`);
  expect(range).toContain(`<${Number(pinned) + 1}`);
});
