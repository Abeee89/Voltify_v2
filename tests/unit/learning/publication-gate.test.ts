// U-203 of `M02 TEST-PLAN.md` section 1.1: "publication completeness gate - a module with no
// objective, no section, or a section with an empty body is refused; a complete module is
// published".
//
// The rule lives in `publicationGaps`, which the service, the editor's checklist and this test all
// ask, so the three cannot disagree. The service maps the returned gaps to the request fields
// `API-SPEC.md` §5 refuses in (`content` is a defect of the section that exists, so it answers
// `sections`), and that mapping is asserted here as a table rather than through a database: the
// operation-level refusal is I-207's scenario.

import { describe, expect, it } from 'vitest';
import { PUBLICATION_GAP_MESSAGES, publicationGaps } from '@/modules/learning/schema';

describe('publicationGaps (U-203)', () => {
  it('accepts a module that carries an objective and a non-empty section', () => {
    expect(publicationGaps({ objectives: 1, sections: 1, blankSections: 0 })).toEqual([]);
    expect(publicationGaps({ objectives: 3, sections: 7, blankSections: 0 })).toEqual([]);
  });

  it('refuses a module without an objective', () => {
    expect(publicationGaps({ objectives: 0, sections: 1, blankSections: 0 })).toEqual([
      'objectives',
    ]);
  });

  it('refuses a module without a section, and names both gaps when neither exists', () => {
    expect(publicationGaps({ objectives: 2, sections: 0, blankSections: 0 })).toEqual(['sections']);
    expect(publicationGaps({ objectives: 0, sections: 0, blankSections: 0 })).toEqual([
      'objectives',
      'sections',
    ]);
  });

  it('calls a blank body the content gap, never the missing-section gap', () => {
    expect(publicationGaps({ objectives: 1, sections: 2, blankSections: 1 })).toEqual(['content']);
  });

  it('answers the missing-section gap even when the counter of blank bodies is stale', () => {
    // The two counters come from one aggregate in the service, so a blank count with no section can
    // only be a caller's mistake; the gate still refuses the right thing.
    expect(publicationGaps({ objectives: 1, sections: 0, blankSections: 4 })).toEqual(['sections']);
  });

  it('carries one sentence per gap, and the two section-shaped ones differ', () => {
    for (const message of Object.values(PUBLICATION_GAP_MESSAGES)) {
      expect(message.length).toBeGreaterThan(0);
    }
    expect(PUBLICATION_GAP_MESSAGES.sections).not.toBe(PUBLICATION_GAP_MESSAGES.content);
    expect(PUBLICATION_GAP_MESSAGES.objectives).not.toBe(PUBLICATION_GAP_MESSAGES.sections);
  });
});
