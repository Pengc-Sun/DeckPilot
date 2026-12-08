import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { buildPptx, sanitizeFileName } from '../src/export/localPptx';
import { SAMPLE_EN_4, SAMPLE_ZH_6 } from '../src/mocks/samples';

async function readSlides(bytes: Uint8Array): Promise<string[]> {
  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const xmls = await Promise.all(names.map((n) => zip.files[n].async('string')));
  return xmls;
}

function textRuns(xml: string): string[] {
  return [...xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) => m[1]);
}

describe('buildPptx', () => {
  it('writes one slide per page with native editable text', async () => {
    const bytes = await buildPptx(SAMPLE_ZH_6);
    const xmls = await readSlides(bytes);
    expect(xmls.length).toBe(SAMPLE_ZH_6.slides.length);

    const allText = xmls.flatMap(textRuns);
    for (const slide of SAMPLE_ZH_6.slides) {
      expect(allText).toContain(slide.title);
      for (const bullet of slide.bullets) expect(allText).toContain(bullet);
    }
    // Native text boxes, not rasterised pictures.
    expect(xmls.every((xml) => xml.includes('<p:sp>'))).toBe(true);
    expect(xmls.every((xml) => !xml.includes('<p:pic>'))).toBe(true);
  });

  it('keeps speaker notes in the notes parts', async () => {
    const zip = await JSZip.loadAsync(await buildPptx(SAMPLE_EN_4));
    const notes = Object.keys(zip.files).filter((n) => /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(n));
    expect(notes.length).toBe(SAMPLE_EN_4.slides.length);
  });

  it('uses the 16:9 canvas', async () => {
    const zip = await JSZip.loadAsync(await buildPptx(SAMPLE_ZH_6));
    const presentation = await zip.file('ppt/presentation.xml')!.async('string');
    const size = /<p:sldSz cx="(\d+)" cy="(\d+)"\/>/.exec(presentation);
    expect(size).not.toBeNull();
    const cx = Number(size![1]);
    const cy = Number(size![2]);
    expect(cy).toBe(6858000);
    // 13.333in wide: EMU is 914400 per inch, so allow the rounding pptxgenjs does.
    expect(Math.abs(cx - 13.333 * 914400)).toBeLessThan(1000);
    expect(cx / cy).toBeCloseTo(16 / 9, 3);
  });

  it('produces a file large enough to be a real deck', async () => {
    const bytes = await buildPptx(SAMPLE_ZH_6);
    expect(bytes.byteLength).toBeGreaterThan(10_000);
  });
});

describe('sanitizeFileName', () => {
  it('strips path separators and keeps the extension', () => {
    expect(sanitizeFileName('a/b:c*d?e')).toBe('a-b-c-d-e.pptx');
  });

  it('falls back to a default name', () => {
    expect(sanitizeFileName('   ')).toBe('deckpilot.pptx');
  });

  it('caps the length', () => {
    expect(sanitizeFileName('x'.repeat(200)).length).toBeLessThanOrEqual(85);
  });
});
