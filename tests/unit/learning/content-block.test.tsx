// U-208 (allocated by chapter C02-04): CMP-34 `ContentBlock`. The component is the reading view's only
// decision about how a `content_type` becomes markup, so these cases pin the three branches:
// formula (KaTeX plus its source), diagram (the inline SVG and the rest as description) and the
// default markdown subset.

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ContentBlock } from '@/components/learning/content-block';

describe('ContentBlock (CMP-34)', () => {
  it('typesets a formula section and keeps the original TeX in the caption', () => {
    const html = renderToStaticMarkup(
      <ContentBlock
        section={{
          section_id: '00000000-0000-4000-8000-000000000001',
          heading: 'Hukum Ohm',
          content_markdown: '$$V = I \\times R$$',
          content_type: 'formula',
        }}
      />,
    );
    expect(html).toContain('class="katex-display"');
    expect(html).toContain('Sumber:');
    expect(html).toContain('V = I \\times R');
  });

  it('draws a series diagram and renders the remaining body as its description', () => {
    const html = renderToStaticMarkup(
      <ContentBlock
        section={{
          section_id: '00000000-0000-4000-8000-000000000002',
          heading: 'Rangkaian seri',
          content_markdown: '```diagram series\n```\nDua resistor disusun berurutan.',
          content_type: 'diagram',
        }}
      />,
    );
    expect(html).toContain('<svg');
    expect(html).toContain('rangkaian seri');
    expect(html).toContain('Dua resistor disusun berurutan.');
    expect(html).not.toContain('```diagram');
  });

  it('renders a text section through the markdown subset', () => {
    const html = renderToStaticMarkup(
      <ContentBlock
        section={{
          section_id: '00000000-0000-4000-8000-000000000003',
          heading: 'Tegangan',
          content_markdown: '## Mengukur tegangan\n\nGunakan **voltmeter**.',
          content_type: 'text',
        }}
      />,
    );
    expect(html).toContain('>Mengukur tegangan</h3>');
    expect(html).toContain('<strong class="font-semibold">voltmeter</strong>');
  });
});