import { describe, expect, it } from 'vitest';
import { CANVAS, computeLayout } from '../src/templates/layouts';
import { SAMPLE_ZH_6 } from '../src/mocks/samples';
import type { Slide } from '../src/schemas/presentation';

const cover = SAMPLE_ZH_6.slides[0];
const twoColumn = SAMPLE_ZH_6.slides[2];
const bullets = SAMPLE_ZH_6.slides[1];

function withinCanvas(box: { x: number; y: number; w: number; h: number }): boolean {
  return box.x >= 0 && box.y >= 0 && box.x + box.w <= CANVAS.w + 1e-6 && box.y + box.h <= CANVAS.h + 1e-6;
}

describe('computeLayout', () => {
  it('keeps every box inside the 16:9 canvas', () => {
    for (const slide of SAMPLE_ZH_6.slides) {
      const spec = computeLayout(slide, 'business', 'zh-CN');
      const boxes = [spec.title.box, spec.subtitle?.box, spec.accentBar?.box, ...spec.body.map((b) => b.box)];
      expect(boxes.every((b) => !b || withinCanvas(b))).toBe(true);
    }
  });

  it('centres the cover title and does not overlap the subtitle', () => {
    const spec = computeLayout(cover, 'business', 'zh-CN');
    expect(spec.title.align).toBe('center');
    expect(spec.subtitle).not.toBeNull();
    expect(spec.title.box.y + spec.title.box.h).toBeLessThanOrEqual(spec.subtitle!.box.y);
  });

  it('splits a two-column page into two non-overlapping columns', () => {
    const spec = computeLayout(twoColumn, 'business', 'zh-CN');
    expect(spec.body.length).toBe(2);
    const [left, right] = spec.body;
    expect(left.lines.length + right.lines.length).toBe(twoColumn.bullets.length);
    expect(left.box.x + left.box.w).toBeLessThanOrEqual(right.box.x);
  });

  it('uses a single body block for a bullets page', () => {
    const spec = computeLayout(bullets, 'business', 'zh-CN');
    expect(spec.body.length).toBe(1);
    expect(spec.body[0].lines).toEqual(bullets.bullets);
  });

  it('pushes the body down when a subtitle is present', () => {
    const withoutSubtitle: Slide = { ...bullets, subtitle: undefined };
    const withSubtitle: Slide = { ...bullets, subtitle: '副标题' };
    expect(computeLayout(withSubtitle, 'business', 'zh-CN').body[0].box.y).toBeGreaterThan(
      computeLayout(withoutSubtitle, 'business', 'zh-CN').body[0].box.y,
    );
  });

  it('applies the theme colours and the language font', () => {
    const business = computeLayout(bullets, 'business', 'zh-CN');
    const minimal = computeLayout(bullets, 'minimal', 'en');
    expect(business.background).not.toBe(minimal.background);
    expect(business.title.font).not.toBe(minimal.title.font);
  });
});
