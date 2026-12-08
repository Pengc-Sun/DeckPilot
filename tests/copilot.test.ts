import { describe, expect, it } from 'vitest';
import { buildProposal, diffSlide, validateCopilotSlide } from '../src/schemas/copilot';
import { createMockService } from '../src/services/mockService';
import { SAMPLE_EN_4, SAMPLE_ZH_6 } from '../src/mocks/samples';
import type { Slide } from '../src/schemas/presentation';

const slide = SAMPLE_ZH_6.slides[1];

describe('validateCopilotSlide', () => {
  it('accepts a text-only edit and pins id/layout', () => {
    const edited = { ...slide, title: '新标题', bullets: ['新要点一', '新要点二'] };
    const result = validateCopilotSlide(edited, slide);
    expect(result.issues).toEqual([]);
    expect(result.slide?.title).toBe('新标题');
    expect(result.slide?.id).toBe(slide.id);
    expect(result.slide?.layout).toBe(slide.layout);
  });

  it('rejects an id or layout change', () => {
    expect(validateCopilotSlide({ ...slide, id: 'hacked' }, slide).issues.length).toBeGreaterThan(0);
    expect(validateCopilotSlide({ ...slide, layout: 'summary' }, slide).issues.length).toBeGreaterThan(0);
  });

  it('rejects more bullets than the layout allows', () => {
    const tooMany = { ...slide, bullets: ['1', '2', '3', '4', '5', '6'] };
    expect(validateCopilotSlide(tooMany, slide).issues.join()).toContain('超过');
  });

  it('rejects an empty title', () => {
    expect(validateCopilotSlide({ ...slide, title: '  ' }, slide).issues.length).toBeGreaterThan(0);
  });
});

describe('diffSlide / buildProposal', () => {
  it('reports only changed fields', () => {
    const after: Slide = { ...slide, bullets: ['只有一条'] };
    const changes = diffSlide(slide, after);
    expect(changes.map((change) => change.field)).toEqual(['bullets']);
  });

  it('builds a proposal with a fallback summary', () => {
    const proposal = buildProposal(slide, { ...slide, title: '改过的' }, 'polish', '  ');
    expect(proposal.summary).toContain('润色');
    expect(proposal.changes[0].field).toBe('title');
  });
});

describe('mock copilot', () => {
  const service = createMockService(null);

  it.each(['regenerate', 'shorten', 'expand', 'polish', 'translate'] as const)(
    '%s produces a valid, non-empty proposal',
    async (action) => {
      const presentation = { ...SAMPLE_ZH_6, slides: SAMPLE_ZH_6.slides.map((s) => ({ ...s })) };
      const before = presentation.slides[1];
      const proposal = await service.copilot(presentation, {
        slideId: before.id,
        instruction: '更简洁',
        action,
      });
      expect(proposal.changes.length).toBeGreaterThan(0);
      expect(proposal.after.id).toBe(before.id);
      expect(proposal.after.layout).toBe(before.layout);
      expect(proposal.after.bullets.length).toBeLessThanOrEqual(5);
    },
  );

  it('handles a cover without bullets', async () => {
    const cover = SAMPLE_EN_4.slides[0];
    const proposal = await service.copilot(SAMPLE_EN_4, {
      slideId: cover.id,
      instruction: 'rewrite the subtitle',
      action: 'regenerate',
    });
    expect(proposal.changes.length).toBeGreaterThan(0);
  });

  it('throws for an unknown slide', async () => {
    await expect(
      service.copilot(SAMPLE_ZH_6, { slideId: 'missing', instruction: 'x', action: 'polish' }),
    ).rejects.toThrow();
  });
});
