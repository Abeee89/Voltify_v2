// U-206: CMP-37 `MarkdownRenderer`, added by chapter C02-03. The frozen `M02 TEST-PLAN.md`
// section 1.1 stops at U-205, so this identifier is allocated here and recorded in
// `docs/13-reports/C02-03-MODULE-AUTHORING-REPORT.md`.
//
// The renderer is the only place where a section body becomes markup, and the editor previews with
// it on every keystroke, so the cases below are the two properties the component promises:
//   - what it renders (headings, paragraphs, lists, fences, inline formatting) and what it leaves as
//     source text (a table, an image, a raw HTML block);
//   - what it refuses: nothing of a body becomes executable markup, and a link keeps its `href` only
//     for a scheme that cannot run script. `sanitizeSectionBody` already strips tags on the way in
//     and `saveSectionSchema` refuses an unsafe destination on write, so this is the third layer of
//     `SEC-VAL-03` and the only one that also covers the text still being typed.

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MarkdownRenderer } from '@/components/learning/markdown-renderer';

function render(body: string): string {
  return renderToStaticMarkup(<MarkdownRenderer body={body} />);
}

describe('MarkdownRenderer (U-206)', () => {
  it('renders a heading one level below the page title, and deeper headings as themselves', () => {
    expect(render('# Hukum Ohm')).toContain('>Hukum Ohm</h2>');
    expect(render('### Rangkaian seri')).toContain('>Rangkaian seri</h4>');
    expect(render('###### Catatan kecil')).toContain('>Catatan kecil</h6>');
  });

  it('keeps a line the author typed as a line break inside its paragraph', () => {
    const html = render('Tegangan diukur dalam volt.\nArus diukur dalam ampere.');
    expect(html).toContain('<br/>');
    expect(html).toContain('Tegangan diukur dalam volt.');
    expect(html).toContain('Arus diukur dalam ampere.');
    expect(html.match(/<p /g)).toHaveLength(1);
  });

  it('renders unordered and ordered lists as lists', () => {
    const unordered = render('- baterai\n- resistor');
    expect(unordered).toContain('<ul');
    expect(unordered).toContain('<li>baterai</li>');
    expect(unordered).toContain('<li>resistor</li>');

    const ordered = render('1. ukur tegangan\n2. catat hasil');
    expect(ordered).toContain('<ol');
    expect(ordered).toContain('<li>ukur tegangan</li>');
  });

  it('renders a fenced block as code rather than as prose', () => {
    const html = render('Contoh:\n\n```\nV = I * R\n```');
    expect(html).toContain('<pre ');
    expect(html).toContain('V = I * R');
    expect(html).not.toContain('<p>V = I * R');
  });

  it('renders bold, italic and inline code', () => {
    const html = render('**tegangan** dan *arus* serta `V = I x R`');
    expect(html).toContain('<strong class="font-semibold">tegangan</strong>');
    expect(html).toContain('<em>arus</em>');
    expect(html).toContain('<code ');
  });

  it('keeps an http link and drops the destination of a script scheme', () => {
    expect(render('[Modul](https://example.test/modul)')).toContain(
      'href="https://example.test/modul"',
    );
    const unsafe = render('[Klik](javascript:alert(1))');
    expect(unsafe).not.toContain('href');
    expect(unsafe).toContain('Klik');
  });

  it('prints an HTML tag of a body as text and drops a comment entirely', () => {
    const tagged = render('Halo <script>alert(1)</script>');
    expect(tagged).not.toContain('<script');
    expect(tagged).toContain('Halo');

    const commented = render('<!-- draft -->Teks terbaca');
    expect(commented).not.toContain('draft');
    expect(commented).toContain('Teks terbaca');
  });

  it('escapes comparison signs instead of building markup from them', () => {
    const html = render('Tegangan R < 100 ohm dan R > 5 ohm');
    expect(html).toContain('R &lt; 100');
    expect(html).not.toContain('<100');
  });

  it('leaves a table as its source text: the subset is declared, not implied', () => {
    const html = render('| besaran | satuan |\n| tegangan | volt |');
    expect(html).not.toContain('<table');
    expect(html).toContain('| besaran | satuan |');
  });

  it('says an empty body is empty instead of rendering an empty article', () => {
    expect(render('')).toContain('Belum ada isi.');
    expect(render('   \n\n')).toContain('Belum ada isi.');
  });
});
describe('MarkdownRenderer math (U-207)', () => {
  it('renders an inline formula as KaTeX with MathML, not as dollar text', () => {
    const html = render('Tegangan $V = I \\times R$ pada resistor.');
    expect(html).toContain('class="katex"');
    expect(html).toContain('<math');
    expect(html).not.toContain('$V = I');
  });

  it('renders a display formula from a single line and from a fenced block', () => {
    expect(render('$$V = I \\times R$$')).toContain('katex-display');
    expect(render('$$\nV = I \\times R\n$$')).toContain('katex-display');
  });

  it('renders a formula that KaTeX cannot parse as its error text instead of throwing', () => {
    const html = render('$\\frac{1}{$');
    expect(html).toContain('frac');
    expect(html).toContain('katex-error');
    expect(html).toContain('ParseError');
  });

  it('does not trust a formula command that could navigate', () => {
    const html = render('$\\href{javascript:alert(1)}{klik}$');
    expect(html).not.toContain('href="javascript:');
  });
});
