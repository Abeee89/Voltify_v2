// T03-017 / FR-SIM-001: engine/** imports only its own files.
// No React, no DB, no AI, no fetch (MODULE-MAP.md §4 rule 6, ADR-0007);
// engine files may import only sibling engine files.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENGINE_DIR = fileURLToPath(new URL('../../../modules/simulation/engine/', import.meta.url));

// `from '…'` appears on its own line inside multi-line import blocks, so scan
// the whole source; in these plain module files every `from` is an import/export.
const importSpecifiers = (source: string): string[] => {
  const specs: string[] = [];
  const re = /from\s+['"]([^'"]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) specs.push(m[1]);
  return specs;
};

test('T03-017: engine/** imports only sibling engine files', () => {
  const files = readdirSync(ENGINE_DIR).filter((f) => f.endsWith('.ts'));
  assert.ok(files.length >= 10, `engine dir has ${files.length} files`);
  for (const f of files) {
    const source = readFileSync(join(ENGINE_DIR, f), 'utf8');
    for (const spec of importSpecifiers(source)) {
      // Relative specifiers must resolve inside engine/; bare packages forbidden.
      assert.ok(spec.startsWith('./') || spec.startsWith('../'), `${f}: bare import "${spec}"`);
      const resolved = spec.replace('.ts', '').split('/').filter(Boolean);
      const target = resolved[resolved.length - 1] + '.ts';
      assert.ok(
        files.includes(target),
        `${f}: import "${spec}" escapes engine/** (own files only)`,
      );
    }
  }
});

test('T03-017: harness and index import engine, never the reverse', () => {
  const harnessClamp = readFileSync(
    fileURLToPath(new URL('../../../modules/simulation/harness/clamp.ts', import.meta.url)), 'utf8',
  );
  assert.ok(importSpecifiers(harnessClamp).some((s) => s.includes('engine/')), 'clamp imports engine tables/types');
  const snapshot = readFileSync(
    fileURLToPath(new URL('../../../modules/simulation/harness/snapshot.ts', import.meta.url)), 'utf8',
  );
  assert.ok(importSpecifiers(snapshot).some((s) => s.includes('engine/')), 'snapshot imports engine types');
  const index = readFileSync(
    fileURLToPath(new URL('../../../modules/simulation/index.ts', import.meta.url)), 'utf8',
  );
  const specs = importSpecifiers(index);
  assert.ok(specs.every((s) => s.includes('./engine/') || s.includes('./harness/')), 'index imports only its own folder');
  // No engine file may import react/ai/db/fetch or the harness.
  for (const f of readdirSync(ENGINE_DIR).filter((f) => f.endsWith('.ts'))) {
    const source = readFileSync(join(ENGINE_DIR, f), 'utf8');
    assert.doesNotMatch(source, /from\s+['"](react|.*ai-core.*|.*drizzle.*|.*better-auth.*|.*pg.*)['"]/);
    assert.doesNotMatch(source, /(?<!no )fetch\s*\(/, f); // "no fetch (...)" prose allowed
  }
});