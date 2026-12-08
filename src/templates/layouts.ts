import type { Language, Slide } from '../schemas/presentation';
import { THEMES, fontFor, type ThemeSpec } from './themes';

/** 16:9 widescreen canvas in inches (PowerPoint 13.333 x 7.5). */
export const CANVAS = { w: 13.333, h: 7.5 } as const;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TextSpec {
  box: Box;
  align: 'left' | 'center';
  sizePt: number;
  bold: boolean;
  color: string;
  font: string;
  lines: string[];
  lineSpacingPt: number;
}

export interface LayoutSpec {
  canvas: { w: number; h: number };
  background: string;
  surface: string;
  accentBar: { box: Box; color: string } | null;
  title: TextSpec;
  subtitle: TextSpec | null;
  body: TextSpec[];
  notes: string | null;
}

function text(
  box: Box,
  lines: string[],
  opts: { align?: 'left' | 'center'; sizePt: number; bold?: boolean; color: string; font: string; lineSpacingPt?: number },
): TextSpec {
  return {
    box,
    align: opts.align ?? 'left',
    sizePt: opts.sizePt,
    bold: opts.bold ?? false,
    color: opts.color,
    font: opts.font,
    lines,
    lineSpacingPt: opts.lineSpacingPt ?? Math.round(opts.sizePt * 1.5),
  };
}

function splitColumns(bullets: string[]): [string[], string[]] {
  const half = Math.ceil(bullets.length / 2);
  return [bullets.slice(0, half), bullets.slice(half)];
}

/**
 * Single source of truth for slide geometry. The preview and the PPTX exporter
 * both render from this spec, so what the user sees is what gets exported.
 */
export function computeLayout(slide: Slide, themeId: ThemeSpec['id'], language: Language): LayoutSpec {
  const theme = THEMES[themeId];
  const titleFont = theme.titleFont ?? fontFor(language);
  const bodyFont = theme.bodyFont ?? titleFont;
  const m = theme.marginIn;
  const contentW = CANVAS.w - m * 2;
  const shape = theme.accentShape ?? 'short';

  if (slide.layout === 'cover') {
    const align = theme.coverAlign ?? 'center';
    const titleBox: Box = { x: m, y: 2.3, w: contentW, h: 1.7 };
    const subtitleBox: Box = { x: m, y: 4.1, w: contentW, h: 0.8 };
    const bodyBox: Box = { x: m, y: 5.0, w: contentW, h: 1.4 };
    return {
      canvas: CANVAS,
      background: theme.background,
      surface: theme.surface,
      accentBar:
        shape === 'none'
          ? null
          : shape === 'wide'
            ? { box: { x: m, y: 3.98, w: contentW * 0.6, h: 0.05 }, color: theme.accent }
            : { box: { x: CANVAS.w / 2 - 0.8, y: 4.0, w: 1.6, h: 0.06 }, color: theme.accent },
      title: text(titleBox, [slide.title], {
        align,
        sizePt: theme.coverTitleSizePt,
        bold: true,
        color: theme.titleColor,
        font: titleFont,
      }),
      subtitle: slide.subtitle
        ? text(subtitleBox, [slide.subtitle], {
            align,
            sizePt: theme.subtitleSizePt,
            color: theme.muted,
            font: bodyFont,
          })
        : null,
      body: slide.bullets.length
        ? [
            text(bodyBox, slide.bullets, {
              align,
              sizePt: theme.bodySizePt,
              color: theme.bodyColor,
              font: bodyFont,
            }),
          ]
        : [],
      notes: slide.notes ?? null,
    };
  }

  const titleBox: Box = { x: m, y: 0.6, w: contentW, h: 1.0 };
  const bodyTop = slide.subtitle ? 2.5 : 2.0;
  const bodyH = CANVAS.h - bodyTop - m;

  const body: TextSpec[] = [];
  if (slide.layout === 'two-column' && slide.bullets.length > 1) {
    const [left, right] = splitColumns(slide.bullets);
    const gap = 0.5;
    const colW = (contentW - gap) / 2;
    body.push(
      text({ x: m, y: bodyTop, w: colW, h: bodyH }, left, {
        sizePt: theme.bodySizePt,
        color: theme.bodyColor,
        font: bodyFont,
      }),
      text({ x: m + colW + gap, y: bodyTop, w: colW, h: bodyH }, right, {
        sizePt: theme.bodySizePt,
        color: theme.bodyColor,
        font: bodyFont,
      }),
    );
  } else {
    body.push(
      text({ x: m, y: bodyTop, w: contentW, h: bodyH }, slide.bullets, {
        sizePt: theme.bodySizePt,
        color: theme.bodyColor,
        font: bodyFont,
      }),
    );
  }

  return {
    canvas: CANVAS,
    background: theme.background,
    surface: theme.surface,
    accentBar:
      shape === 'none'
        ? null
        : shape === 'wide'
          ? { box: { x: m, y: 1.68, w: contentW * 0.5, h: 0.05 }, color: theme.accent }
          : { box: { x: m, y: 1.68, w: 1.4, h: 0.07 }, color: theme.accent },
    title: text(titleBox, [slide.title], {
      sizePt: theme.titleSizePt,
      bold: true,
      color: theme.titleColor,
      font: titleFont,
    }),
    subtitle: slide.subtitle
      ? text({ x: m, y: 1.78, w: contentW, h: 0.5 }, [slide.subtitle], {
          sizePt: theme.subtitleSizePt,
          color: theme.muted,
          font: bodyFont,
        })
      : null,
    body,
    notes: slide.notes ?? null,
  };
}
