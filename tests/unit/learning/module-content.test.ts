// C02-05 seed contract: the six proof files must parse, carry the fixed metadata, and cover all
// eight simulation keys exactly once across the set. The seed inserts these rows; this test is the
// no-database proof that its input is complete and internally consistent.

import { describe, expect, it } from 'vitest';
import { readModuleContentFiles } from '@/platform/db/seed/module-content';

const modules = readModuleContentFiles();

describe('C02-05 module proof content', () => {
  it('parses six modules in order 1..6 with provisional CP markers', () => {
    expect(modules.map((mod) => mod.module_id)).toEqual([
      'MOD-01',
      'MOD-02',
      'MOD-03',
      'MOD-04',
      'MOD-05',
      'MOD-06',
    ]);
    expect(modules.map((mod) => mod.metadata.order_index)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const mod of modules) {
      expect(mod.metadata.validation_status).toBe('provisional');
      expect(mod.metadata.cp_code).toMatch(/^CP-DDTK-\d{2}$/);
      expect(mod.metadata.cp_element).toContain('REQUIRING SCHOOL VALIDATION');
      expect(mod.metadata.cp_statement).toContain('REQUIRING SCHOOL VALIDATION');
      expect(mod.metadata.authoring_source).toContain('REQUIRING SCHOOL VALIDATION');
      expect(mod.objectives).toHaveLength(1);
      expect(mod.sections.length).toBeGreaterThan(0);
      for (const section of mod.sections) {
        expect(section.content_markdown.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('declares each of the eight simulation keys exactly once', () => {
    const keys = modules.flatMap((mod) =>
      mod.simulation_links.map((link) => link.simulation_key),
    );
    expect(keys).toHaveLength(8);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toEqual(
      expect.arrayContaining([
        'cable-sizing',
        'meter-reading',
        'ohm-law',
        'power-energy',
        'protection-device',
        'resistor-color-code',
        'series-parallel',
        'wiring-installation',
      ]),
    );
  });
});