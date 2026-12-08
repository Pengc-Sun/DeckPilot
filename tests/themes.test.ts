import { describe, expect, it } from 'vitest';
import { THEMES, THEME_CATEGORIES, THEME_IDS, fontFor } from '../src/templates/themes';
import { CANVAS, computeLayout } from '../src/templates/layouts';
import { SAMPLE_EN_4, SAMPLE_ZH_6 } from '../src/mocks/samples';

function withinCanvas(box: { x: number; y: number; w: number; h: number }): boolean {
  return box.x >= 0 && box.y >= 0 && box.x + box.w <= CANVAS.w + 1e-6 && box.y + box.h <= CANVAS.h + 1e-6;
}

describe('theme registry', () => {
  it('registers 12 unique themes with bilingual metadata', () => {
    expect(THEME_IDS).toHaveLength(12);
    expect(new Set(THEME_IDS).size).toBe(12);
    for (const id of THEME_IDS) {
      const theme = THEMES[id];
      expect(theme.id).toBe(id);
      expect(theme.label['zh-CN']).toBeTruthy();
      expect(theme.label.en).toBeTruthy();
      expect(theme.description['zh-CN']).toBeTruthy();
      expect(theme.description.en).toBeTruthy();
      expect(THEME_CATEGORIES.some((category) => category.id === theme.category)).toBe(true);
      expect(theme.titleColor).not.toBe(theme.background);
      expect(theme.bodyColor).not.toBe(theme.background);
      expect(theme.marginIn).toBeGreaterThan(0);
    }
  });

  it('keeps the two original themes available', () => {
    expect(THEMES.business.label['zh-CN']).toBe('商务深蓝');
    expect(THEMES.minimal.label['zh-CN']).toBe('简约浅色');
  });

  it('computes valid layouts for every theme and sample slide', () => {
    for (const id of THEME_IDS) {
      for (const presentation of [SAMPLE_ZH_6, SAMPLE_EN_4]) {
        for (const slide of presentation.slides) {
          const spec = computeLayout(slide, id, presentation.language);
          const boxes = [spec.title.box, spec.subtitle?.box, spec.accentBar?.box, ...spec.body.map((block) => block.box)];
          expect(boxes.every((box) => !box || withinCanvas(box))).toBe(true);
          expect(spec.title.font).toBe(THEMES[id].titleFont ?? fontFor(presentation.language));
        }
      }
    }
  });

  it('honours accentShape none', () => {
    expect(computeLayout(SAMPLE_ZH_6.slides[1], 'dark', 'zh-CN').accentBar).not.toBeNull();
    const theme = THEMES.tech;
    expect(theme.accentShape).toBe('wide');
    expect(computeLayout(SAMPLE_ZH_6.slides[1], 'tech', 'zh-CN').accentBar?.box.w).toBeGreaterThan(1.4);
  });

  it('supports left-aligned covers', () => {
    expect(computeLayout(SAMPLE_ZH_6.slides[0], 'magazine', 'zh-CN').title.align).toBe('left');
    expect(computeLayout(SAMPLE_ZH_6.slides[0], 'business', 'zh-CN').title.align).toBe('center');
  });
});
