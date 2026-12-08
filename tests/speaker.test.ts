import { describe, expect, it } from 'vitest';
import { validateSpeakerScript } from '../src/schemas/speaker';
import { createMockService } from '../src/services/mockService';
import { SAMPLE_ZH_6 } from '../src/mocks/samples';

function raw(seconds = 60) {
  return {
    entries: SAMPLE_ZH_6.slides.map((slide) => ({ slideId: slide.id, text: `${slide.title} 的讲稿`, seconds })),
  };
}

describe('validateSpeakerScript', () => {
  it('accepts a well-formed script', () => {
    const result = validateSpeakerScript(raw(40), SAMPLE_ZH_6, 240);
    expect(result.issues).toEqual([]);
    expect(result.script?.entries.map((entry) => entry.slideId)).toEqual(SAMPLE_ZH_6.slides.map((slide) => slide.id));
    expect(result.script?.totalSeconds).toBe(240);
  });

  it('rejects a page-count mismatch', () => {
    const value = raw();
    value.entries.pop();
    expect(validateSpeakerScript(value, SAMPLE_ZH_6, 300).issues.join()).toContain('页数不符');
  });

  it('rejects a mismatched slide id', () => {
    const value = raw();
    value.entries[1].slideId = 'nope';
    expect(validateSpeakerScript(value, SAMPLE_ZH_6, 300).issues.join()).toContain('id 不匹配');
  });

  it('rejects empty text and implausible timing', () => {
    const empty = raw();
    empty.entries[0].text = '  ';
    expect(validateSpeakerScript(empty, SAMPLE_ZH_6, 300).issues.join()).toContain('讲稿为空');

    const fast = raw();
    fast.entries[0].seconds = 1;
    expect(validateSpeakerScript(fast, SAMPLE_ZH_6, 300).issues.join()).toContain('时长');
  });

  it('warns when the total is far from the target', () => {
    const result = validateSpeakerScript(raw(10), SAMPLE_ZH_6, 600);
    expect(result.script).toBeDefined();
    expect(result.warnings.join()).toContain('差异较大');
  });
});

describe('mock speaker script', () => {
  it('covers every slide once with positive durations', async () => {
    const service = createMockService(null);
    const script = await service.generateSpeakerScript(SAMPLE_ZH_6, 5, 'casual');
    expect(script.entries.map((entry) => entry.slideId)).toEqual(SAMPLE_ZH_6.slides.map((slide) => slide.id));
    expect(script.entries.every((entry) => entry.seconds >= 5)).toBe(true);
    expect(script.entries.every((entry) => entry.text.length > 0)).toBe(true);
    expect(script.totalSeconds).toBe(script.entries.reduce((sum, entry) => sum + entry.seconds, 0));
  });
});
