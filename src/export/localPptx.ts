import PptxGenJS from 'pptxgenjs';
import type { Presentation } from '../schemas/presentation';
import { CANVAS, computeLayout, type TextSpec } from '../templates/layouts';

const LAYOUT_NAME = 'DECKPILOT_16X9';

function hex(color: string): string {
  return color.replace('#', '');
}

function addTextBlock(slide: PptxGenJS.Slide, spec: TextSpec, asBullets: boolean): void {
  const runs = spec.lines.map((line, index) => ({
    text: line,
    options: {
      bullet: asBullets,
      breakLine: index < spec.lines.length - 1,
    },
  }));

  slide.addText(runs, {
    x: spec.box.x,
    y: spec.box.y,
    w: spec.box.w,
    h: spec.box.h,
    fontFace: spec.font,
    fontSize: spec.sizePt,
    bold: spec.bold,
    color: hex(spec.color),
    align: spec.align,
    valign: 'top',
    lineSpacing: spec.lineSpacingPt,
  });
}

/**
 * Local PPTX generator, shared by the browser fallback (Mock mode) and the
 * `deckpilot-export` Executa so preview and export cannot drift. Every text
 * element is a native PowerPoint text box, so the result stays editable.
 */
export async function buildPptx(presentation: Presentation): Promise<Uint8Array> {
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: LAYOUT_NAME, width: CANVAS.w, height: CANVAS.h });
  pptx.layout = LAYOUT_NAME;
  pptx.author = 'DeckPilot AI';
  pptx.title = presentation.title;

  for (const item of presentation.slides) {
    const spec = computeLayout(item, presentation.theme, presentation.language);
    const slide = pptx.addSlide();
    slide.background = { color: hex(spec.background) };

    if (spec.accentBar) {
      slide.addShape(pptx.ShapeType.rect, {
        x: spec.accentBar.box.x,
        y: spec.accentBar.box.y,
        w: spec.accentBar.box.w,
        h: spec.accentBar.box.h,
        fill: { color: hex(spec.accentBar.color) },
        line: { color: hex(spec.accentBar.color), width: 0 },
      });
    }

    addTextBlock(slide, spec.title, false);
    if (spec.subtitle) addTextBlock(slide, spec.subtitle, false);
    for (const block of spec.body) addTextBlock(slide, block, true);

    if (spec.notes) slide.addNotes(spec.notes);
  }

  const out = await pptx.write({ outputType: 'uint8array' });
  return out as Uint8Array;
}

export function toBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

export function sanitizeFileName(title: string): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return `${cleaned || 'deckpilot'}.pptx`;
}
