// U-204 (M02 TEST-PLAN §1.1): a fixture section yields the expected chunk count with the correct
// `heading_path`, `topic_tag` and non-zero `token_count`. Pure: no database, no provider.

import { describe, expect, it } from 'vitest';
import {
  buildSectionChunks,
  CHUNK_MAX_TOKENS,
  topicTagForCpCode,
  UNASSIGNED_TOPIC_TAG,
} from '@/platform/content/chunking';

const SECTION = {
  moduleId: 'module-fixture',
  sectionId: 'section-fixture',
  heading: 'Hukum Ohm',
  topicTag: 'hukum-ohm',
} as const;

describe('U-204: section chunking', () => {
  it('keeps a short section in one chunk with its heading and topic', () => {
    const chunks = buildSectionChunks({
      ...SECTION,
      body: 'Tegangan mendorong arus melalui penghantar.\n\nHambatan membatasi arus tersebut.',
    });

    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({
      module_id: SECTION.moduleId,
      section_id: SECTION.sectionId,
      chunk_index: 0,
      heading_path: SECTION.heading,
      topic_tag: SECTION.topicTag,
    });
    expect(chunks[0]?.token_count).toBeGreaterThan(0);
  });

  it('packs a long section into ordered chunks that respect the 300-token cap', () => {
    const paragraph = 'Arus listrik mengalir dari potensial tinggi ke potensial rendah. '.repeat(8);
    const chunks = buildSectionChunks({
      ...SECTION,
      body: [paragraph, paragraph, paragraph, paragraph].join('\n\n'),
    });

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.map((chunk) => chunk.chunk_index)).toEqual(
      chunks.map((_, index) => index),
    );
    for (const chunk of chunks) {
      expect(chunk.token_count).toBeGreaterThan(0);
      expect(chunk.token_count).toBeLessThanOrEqual(CHUNK_MAX_TOKENS);
      expect(chunk.heading_path).toBe(SECTION.heading);
      expect(chunk.topic_tag).toBe(SECTION.topicTag);
    }
    expect(chunks.map((chunk) => chunk.content).join('\n\n')).toContain('Arus listrik');
  });

  it('emits no row for a blank body and falls back to the unassigned topic', () => {
    expect(buildSectionChunks({ ...SECTION, body: '   \n\n ' })).toEqual([]);
    expect(topicTagForCpCode('CP-DDTK-01')).toBe('proteksi');
    expect(topicTagForCpCode(null)).toBe(UNASSIGNED_TOPIC_TAG);
    expect(topicTagForCpCode('CP-DDTK-99')).toBe(UNASSIGNED_TOPIC_TAG);
  });
});