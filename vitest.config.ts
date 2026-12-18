import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('./', import.meta.url));

/*
 * One runner for the whole tree (`PROJECT-STRUCTURE.md` section 6). Engine, schema and service
 * tests run in the node environment; a component test opts into jsdom with the docblock
 * `// @vitest-environment jsdom` at the top of the file.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    // U-311 spawns ten fresh Node processes; under a full parallel run the 5 s default is
    // occasionally exceeded on a loaded machine, without any divergence in the compared bytes.
    testTimeout: 15_000,
  },
  resolve: {
    alias: [
      { find: /^@\//, replacement: root },
      {
        // `server-only` is the marker of `SEC-SECR-01` and throws outside a React Server
        // Component graph. A test process has no such graph, so it resolves to a stub.
        find: /^server-only$/,
        replacement: fileURLToPath(new URL('./tests/stubs/server-only.ts', import.meta.url)),
      },
      {
        // The M03 engine suite (C03-01..C03-02) is written against the built-in `node:test`
        // API. One runner executes the whole tree; migrating those files to the Vitest API is
        // recorded as a C00-01 finding in `docs/10-tasks/IMPLEMENTATION-LOG.md`.
        find: /^node:test$/,
        replacement: 'vitest',
      },
    ],
  },
});
