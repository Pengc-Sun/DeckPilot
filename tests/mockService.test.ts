import { describe, expect, it } from 'vitest';
import { createMockService } from '../src/services/mockService';
import { mockOutline, mockSlides } from '../src/mocks/generator';
import { validateOutline, validatePresentation, type CreateRequest } from '../src/schemas/presentation';

const request: CreateRequest = {
  topic: '新能源汽车市场季度复盘',
  slideCount: 6,
  language: 'zh-CN',
  audience: '管理层',
  theme: 'business',
};

const english: CreateRequest = { ...request, topic: 'EV market review', language: 'en', slideCount: 4 };

describe('mock generator', () => {
  it('produces the requested page count with a cover and a summary', () => {
    for (const req of [request, english]) {
      const outline = mockOutline(req);
      expect(outline.length).toBe(req.slideCount);
      expect(validateOutline(outline, req.slideCount).ok).toBe(true);
      expect(outline[0].points).toEqual([]);

      const presentation = mockSlides(req, outline);
      expect(validatePresentation(presentation, req.slideCount).ok).toBe(true);
      expect(presentation.slides[0].layout).toBe('cover');
      expect(presentation.slides[presentation.slides.length - 1].layout).toBe('summary');
      expect(presentation.title).toBe(req.topic);
    }
  });

  it('gives every page unique ids and speaker notes', () => {
    const presentation = mockSlides(request, mockOutline(request));
    expect(new Set(presentation.slides.map((s) => s.id)).size).toBe(request.slideCount);
    expect(presentation.slides.every((s) => Boolean(s.notes))).toBe(true);
  });
});

describe('mock service', () => {
  const service = createMockService(null);

  it('declares itself as mock', () => {
    expect(service.mode).toBe('mock');
  });

  it('returns an outline that matches the request', async () => {
    const outline = await service.generateOutline(request);
    expect(outline.length).toBe(request.slideCount);
  });

  it('returns a presentation that passes validation', async () => {
    const outline = await service.generateOutline(request);
    const presentation = await service.generateSlides(request, outline);
    expect(validatePresentation(presentation, request.slideCount).ok).toBe(true);
  });

  it('regenerates a slide without changing its identity', async () => {
    const presentation = await service.generateSlides(request, await service.generateOutline(request));
    const next = await service.regenerateSlide(presentation, 's2', '更简洁');
    expect(next.id).toBe('s2');
    expect(next.bullets.every((b) => b.includes('更简洁'))).toBe(true);
  });

  it('throws when the slide id is unknown', async () => {
    const presentation = await service.generateSlides(request, await service.generateOutline(request));
    await expect(service.regenerateSlide(presentation, 'nope', 'x')).rejects.toThrow();
  });
});
