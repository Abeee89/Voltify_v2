// I-002 (M00 TEST-PLAN section 1): the two governance invariants of C00-02 that can be checked
// mechanically. `DOCUMENTATION-STANDARDS.md` section 6 fixes the footer of every delivered
// document, and section 7 plus `ENVIRONMENT-VARIABLES.md` section 2.3 require real environment
// files to be ignored while the committed template stays tracked. The prompt-file audit needs
// repository history rather than a test, so it is recorded in
// `docs/13-reports/C00-02-GOVERNANCE-AUDIT.md`.

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const docsDir = join(root, 'docs');
const FOOTER =
  /\n---\n\nStatus: (DRAFT|REVIEWED|APPROVED)\nOwner: \S[^\n]*\nLast Updated: \d{4}-\d{2}-\d{2}\n?$/;

function markdownFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...markdownFiles(path));
    else if (entry.name.endsWith('.md')) files.push(path);
  }
  return files;
}

/*
 * Scope: the six governance documents and every report. The milestone-plan files of M04..M15
 * and the four specification templates do not satisfy `DOCUMENTATION-STANDARDS.md` section 6
 * (a qualified status, and `<YYYY-MM-DD>` in a template); that deviation belongs to the
 * documents' own chapters and is recorded, with counts, in the C00-02 audit report.
 */
test('I-002: every governance document and report ends with the footer triple', () => {
  const files = [join(docsDir, '00-governance'), join(docsDir, '13-reports')].flatMap(markdownFiles);
  // Non-vacuity: the six governance documents must all be scanned.
  expect(files.length).toBeGreaterThanOrEqual(6);
  const findings = files.flatMap((file) => {
    const text = readFileSync(file, 'utf8');
    const problems: string[] = [];
    if (!text.startsWith('# ')) problems.push('no H1 title');
    if (!FOOTER.test(text.replace(/\r\n/g, '\n'))) problems.push('footer triple missing or malformed');
    return problems.map((problem) => `${relative(root, file).replace(/\\/g, '/')}: ${problem}`);
  });

  expect(findings).toEqual([]);
});

/** The exit status of a failed child process, or `undefined` when the error carries none. */
function exitStatus(error: unknown): number | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof error.status === 'number'
  ) {
    return error.status;
  }
  return undefined;
}

/** `git check-ignore` exits 1 for "not ignored"; a missing git is a failure, not a false. */
function isIgnored(path: string): boolean {
  try {
    execFileSync('git', ['check-ignore', '-q', '--no-index', path], { cwd: root });
    return true;
  } catch (error) {
    if (exitStatus(error) === 1) return false;
    throw error;
  }
}

function inGitWorkTree(): boolean {
  try {
    execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: root, stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

describe.skipIf(!inGitWorkTree())('I-002: environment files', () => {
  test('a real environment file is ignored in every spelling', () => {
    expect(isIgnored('.env')).toBe(true);
    expect(isIgnored('.env.local')).toBe(true);
    expect(isIgnored('.env.production')).toBe(true);
  });

  test('the committed template is not ignored', () => {
    expect(isIgnored('.env.example')).toBe(false);
  });
});