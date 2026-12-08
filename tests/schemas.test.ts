import { describe, expect, it } from 'vitest';
import {
  bulletLengthWarning,
  validateCreateRequest,
  validateOutline,
  validatePresentation,
  validateSlide,
} from '../src/schemas/presentation';
import { SAMPLE_EN_4, SAMPLE_ZH_6 } from '../src/mocks/samples';

const baseRequest = {
  topic: '新能源汽车市场季度复盘',
  slideCount: 6,
  language: 'zh-CN' as const,
  audience: '管理层',
  theme: 'business' as const,
};

describe('validateCreateRequest', () => {
  it('accepts a valid request and trims the topic', () => {
    const result = validateCreateRequest({ ...baseRequest, topic: '  主题  ' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.topic).toBe('主题');
  });

  it('rejects an empty or whitespace-only topic', () => {
    expect(validateCreateRequest({ ...baseRequest, topic: '   ' }).ok).toBe(false);
  });

  it('rejects a topic longer than 500 characters', () => {
    expect(validateCreateRequest({ ...baseRequest, topic: 'a'.repeat(501) }).ok).toBe(false);
  });

  it('rejects slide counts outside 4–10 and non-integers', () => {
    expect(validateCreateRequest({ ...baseRequest, slideCount: 3 }).ok).toBe(false);
    expect(validateCreateRequest({ ...baseRequest, slideCount: 11 }).ok).toBe(false);
    expect(validateCreateRequest({ ...baseRequest, slideCount: 6.5 }).ok).toBe(false);
    expect(validateCreateRequest({ ...baseRequest, slideCount: 4 }).ok).toBe(true);
    expect(validateCreateRequest({ ...baseRequest, slideCount: 10 }).ok).toBe(true);
  });

  it('rejects unsupported language and theme', () => {
    expect(validateCreateRequest({ ...baseRequest, language: 'fr' }).ok).toBe(false);
    expect(validateCreateRequest({ ...baseRequest, theme: 'neon' }).ok).toBe(false);
  });
});

describe('validateOutline', () => {
  const outline = [
    { id: 's1', title: '封面', points: [] },
    { id: 's2', title: '背景', points: ['a', 'b'] },
  ];

  it('accepts an outline with the expected page count', () => {
    expect(validateOutline(outline, 2).ok).toBe(true);
  });

  it('rejects a page-count mismatch', () => {
    expect(validateOutline(outline, 3).ok).toBe(false);
  });

  it('rejects duplicate ids and empty titles', () => {
    expect(
      validateOutline(
        [
          { id: 's1', title: 'a', points: [] },
          { id: 's1', title: 'b', points: [] },
        ],
        2,
      ).ok,
    ).toBe(false);
    expect(validateOutline([{ id: 's1', title: '  ', points: [] }], 1).ok).toBe(false);
  });

  it('warns instead of failing when a page has too many points', () => {
    const result = validateOutline([{ id: 's1', title: 't', points: ['1', '2', '3', '4', '5', '6'] }], 1);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.warnings.length).toBeGreaterThan(0);
  });
});

describe('validatePresentation', () => {
  it('accepts the bundled samples', () => {
    expect(validatePresentation(SAMPLE_ZH_6, 6).ok).toBe(true);
    expect(validatePresentation(SAMPLE_EN_4, 4).ok).toBe(true);
  });

  it('requires a cover first page and a summary last page', () => {
    const broken = {
      ...SAMPLE_ZH_6,
      slides: SAMPLE_ZH_6.slides.map((s, i) => (i === 0 ? { ...s, layout: 'bullets' as const } : s)),
    };
    expect(validatePresentation(broken, 6).ok).toBe(false);
  });

  it('rejects a page-count mismatch', () => {
    expect(validatePresentation(SAMPLE_ZH_6, 5).ok).toBe(false);
  });
});

describe('validateSlide', () => {
  it('rejects an unsupported layout', () => {
    const result = validateSlide({ id: 's1', title: 't', layout: 'freeform', bullets: [] }, 0);
    expect(result.slide).toBeUndefined();
    expect(result.issues.length).toBeGreaterThan(0);
  });
});

describe('bulletLengthWarning', () => {
  it('warns on long Chinese bullets and long English bullets', () => {
    expect(bulletLengthWarning('短句', 'zh-CN')).toBeNull();
    expect(bulletLengthWarning('字'.repeat(41), 'zh-CN')).not.toBeNull();
    expect(bulletLengthWarning('word '.repeat(26).trim(), 'en')).not.toBeNull();
  });
});
