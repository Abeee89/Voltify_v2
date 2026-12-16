// U-202 (`M02 TEST-PLAN` §1.1): the set-equality guard of OP-LEARN-03 (`API-SPEC.md` §5, "order
// contains exactly the module's section ids", `VALIDATION_FAILED` when the set differs).
//
// The guard is a pure function, so the rule is pinned without a database. Applying the accepted
// permutation is one `db.transaction` in `modules/learning/service.ts`, which lifts the rows of the
// module above the highest current position before it writes the new ones, because
// `module_sections_order_key` is a plain unique index and a direct write would collide on the first
// swap; the chapter report records that atomicity as PARTIAL, verified by reading the transaction
// rather than by a database-backed row in this milestone.

import { afterAll, describe, expect, it, vi } from 'vitest';
import { SECTION_ORDER_MESSAGE, sectionOrderProblem } from '@/modules/learning';

const previousEnvironment = vi.hoisted(() => {
  const saved = {
    DATABASE_URL: process.env.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
  };
  process.env.DATABASE_URL = 'postgresql://probe:probe@127.0.0.1:1/probe';
  process.env.AUTH_SECRET = 'probe-secret-probe-secret-probe-secret';
  return saved;
});

afterAll(() => {
  for (const [key, value] of Object.entries(previousEnvironment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

const FIRST = '6f1f1d1a-3f1e-4a6f-9a2f-1b2c3d4e5f60';
const SECOND = '2b2b2b2b-4c4c-4d4d-8e8e-5f5f5f5f5f5f';
const THIRD = '3c3c3c3c-5d5d-4e4e-9f9f-6a6a6a6a6a6a';

describe('OP-LEARN-03: the submitted order against the module sections', () => {
  it('accepts the module order unchanged', () => {
    expect(sectionOrderProblem([FIRST, SECOND, THIRD], [FIRST, SECOND, THIRD])).toBeUndefined();
  });

  it('accepts a permutation, which is what a drag-and-drop sends', () => {
    expect(sectionOrderProblem([THIRD, FIRST, SECOND], [FIRST, SECOND, THIRD])).toBeUndefined();
  });

  it('accepts an empty order for a module without sections', () => {
    expect(sectionOrderProblem([], [])).toBeUndefined();
  });

  it('refuses an order that misses a section of the module', () => {
    expect(sectionOrderProblem([FIRST, SECOND], [FIRST, SECOND, THIRD])).toBe(SECTION_ORDER_MESSAGE);
  });

  it('refuses an order that carries a section of another module', () => {
    expect(
      sectionOrderProblem([FIRST, SECOND, '4d4d4d4d-6e6e-4f4f-8a8a-7b7b7b7b7b7b'], [
        FIRST,
        SECOND,
        THIRD,
      ]),
    ).toBe(SECTION_ORDER_MESSAGE);
  });

  it('refuses a repeated section', () => {
    expect(sectionOrderProblem([FIRST, FIRST], [FIRST, SECOND])).toBe(SECTION_ORDER_MESSAGE);
  });

  it('refuses a shorter and a longer order', () => {
    expect(sectionOrderProblem([FIRST], [FIRST, SECOND])).toBe(SECTION_ORDER_MESSAGE);
    expect(sectionOrderProblem([FIRST, SECOND, THIRD], [FIRST, SECOND])).toBe(
      SECTION_ORDER_MESSAGE,
    );
  });
});
