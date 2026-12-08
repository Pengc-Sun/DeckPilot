import { describe, expect, it } from 'vitest';
import { runLocalReview, validateAiIssues } from '../src/schemas/review';
import type { Presentation } from '../src/schemas/presentation';
import { SAMPLE_EN_4, SAMPLE_ZH_6 } from '../src/mocks/samples';

describe('runLocalReview', () => {
  it('finds no issues in the curated samples', () => {
    expect(runLocalReview(SAMPLE_ZH_6)).toEqual([]);
    expect(runLocalReview(SAMPLE_EN_4)).toEqual([]);
  });

  it('flags structural, content and language problems', () => {
    const broken: Presentation = {
      schemaVersion: 1,
      title: 'Broken deck',
      language: 'en',
      theme: 'business',
      slides: [
        { id: 's1', title: 'Same', layout: 'cover', bullets: [] },
        { id: 's2', title: 'Same', layout: 'bullets', bullets: [] },
        {
          id: 's3',
          title: '中文标题',
          layout: 'bullets',
          bullets: ['a', 'a', 'b', 'c', 'd', 'e'],
        },
      ],
    };
    const issues = runLocalReview(broken);
    const byField = (field: string) => issues.filter((issue) => issue.field === field);
    expect(issues.some((issue) => issue.severity === 'high')).toBe(true);
    expect(byField('title').some((issue) => issue.message.includes('重复'))).toBe(true);
    expect(byField('bullets').some((issue) => issue.message.includes('超过'))).toBe(true);
    expect(byField('bullets').some((issue) => issue.message.includes('重复'))).toBe(true);
    expect(issues.some((issue) => issue.message.includes('末页'))).toBe(true);
    expect(issues.some((issue) => issue.message.includes('中文'))).toBe(true);
    expect(issues.some((issue) => issue.message.includes('演讲备注'))).toBe(true);
    expect(issues.every((issue) => issue.source === 'local' && issue.id.startsWith('local-'))).toBe(true);
  });
});

describe('validateAiIssues', () => {
  it('keeps valid issues and drops unknown slides, fields and severities', () => {
    const raw = {
      issues: [
        { severity: 'high', slideId: 's2', field: 'bullets', message: '要点空泛', suggestion: '补充证据' },
        { severity: 'urgent', slideId: 's2', field: 'bullets', message: 'bad severity' },
        { severity: 'low', slideId: 'ghost', field: 'title', message: 'unknown slide' },
        { severity: 'low', slideId: null, field: 'deck', message: '整体逻辑可以更紧凑' },
        { severity: 'medium', slideId: 's3', field: 'nope', message: 'bad field' },
      ],
    };
    const result = validateAiIssues(raw, SAMPLE_ZH_6);
    expect(result.issues).toHaveLength(2);
    expect(result.issues[0]).toMatchObject({ slideId: 's2', source: 'ai', id: 'ai-1' });
    expect(result.issues[1].slideId).toBeNull();
    expect(result.dropped).toBe(3);
  });

  it('returns nothing for malformed payloads', () => {
    expect(validateAiIssues(null, SAMPLE_ZH_6).issues).toEqual([]);
    expect(validateAiIssues({ issues: 'nope' }, SAMPLE_ZH_6).issues).toEqual([]);
  });

  it('caps the AI issue list', () => {
    const many = {
      issues: Array.from({ length: 40 }, (_, index) => ({
        severity: 'low',
        slideId: 's1',
        field: 'deck',
        message: `issue ${index}`,
      })),
    };
    expect(validateAiIssues(many, SAMPLE_ZH_6).issues.length).toBeLessThanOrEqual(20);
  });
});

describe('computeReviewScore', () => {
  it('starts at 100 and subtracts deterministic penalties', async () => {
    const { computeReviewScore } = await import('../src/schemas/review');
    const clean = computeReviewScore([]);
    expect(clean.score).toBe(100);
    expect(clean.dimensions.every((dimension) => dimension.score === 100)).toBe(true);

    const scored = computeReviewScore([
      { id: 'a', severity: 'high', slideId: 's2', field: 'bullets', message: '正文 6 条', source: 'local' },
      { id: 'b', severity: 'low', slideId: null, field: 'notes', message: '缺少演讲备注', source: 'local' },
    ]);
    expect(scored.score).toBe(89);
    expect(scored.dimensions.find((dimension) => dimension.id === 'content')?.score).toBe(90);
    expect(scored.dimensions.find((dimension) => dimension.id === 'completeness')?.score).toBe(99);
  });

  it('never goes below zero', async () => {
    const { computeReviewScore } = await import('../src/schemas/review');
    const issues = Array.from({ length: 30 }, (_, index) => ({
      id: `x${index}`,
      severity: 'high' as const,
      slideId: null,
      field: 'deck' as const,
      message: '问题',
      source: 'local' as const,
    }));
    expect(computeReviewScore(issues).score).toBe(0);
  });
});
