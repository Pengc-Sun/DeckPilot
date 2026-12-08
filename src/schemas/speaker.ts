import type { Presentation } from './presentation';

export const MIN_SPEAKER_MINUTES = 1;
export const MAX_SPEAKER_MINUTES = 30;

export interface SpeakerEntry {
  slideId: string;
  text: string;
  seconds: number;
}

export interface SpeakerScript {
  schemaVersion: 1;
  totalSeconds: number;
  entries: SpeakerEntry[];
}

const MAX_TEXT_LENGTH = 800;
const MIN_ENTRY_SECONDS = 5;
const MAX_ENTRY_SECONDS = 900;

/**
 * Speaker scripts are generated per page so the model never has to rewrite the
 * deck. Validation pins ids/order to the current presentation and rejects
 * implausible timing instead of silently rescaling it.
 */
export function validateSpeakerScript(
  raw: unknown,
  presentation: Presentation,
  requestedSeconds: number,
): { script?: SpeakerScript; issues: string[]; warnings: string[] } {
  const issues: string[] = [];
  const warnings: string[] = [];

  const value = raw as { entries?: unknown } | null;
  if (!value || typeof value !== 'object' || !Array.isArray(value.entries)) {
    return { issues: ['讲稿格式错误：缺少 entries 数组'], warnings };
  }
  const entries = value.entries;
  if (entries.length !== presentation.slides.length) {
    issues.push(`讲稿页数不符：期望 ${presentation.slides.length} 页，实际 ${entries.length} 页`);
  }

  const parsed: SpeakerEntry[] = [];
  entries.forEach((entry, index) => {
    const expected = presentation.slides[index];
    if (!expected) return;
    if (!entry || typeof entry !== 'object') {
      issues.push(`第 ${index + 1} 页讲稿不是对象`);
      return;
    }
    const slideId = typeof (entry as { slideId?: unknown }).slideId === 'string' ? (entry as { slideId: string }).slideId : '';
    const body = typeof (entry as { text?: unknown }).text === 'string' ? (entry as { text: string }).text.trim() : '';
    const seconds = (entry as { seconds?: unknown }).seconds;

    if (slideId !== expected.id) issues.push(`第 ${index + 1} 页 id 不匹配`);
    if (!body) issues.push(`第 ${index + 1} 页讲稿为空`);
    else if (body.length > MAX_TEXT_LENGTH) warnings.push(`第 ${index + 1} 页讲稿偏长`);
    if (typeof seconds !== 'number' || !Number.isInteger(seconds)) {
      issues.push(`第 ${index + 1} 页时长必须是整数秒`);
    } else if (seconds < MIN_ENTRY_SECONDS || seconds > MAX_ENTRY_SECONDS) {
      issues.push(`第 ${index + 1} 页时长应在 ${MIN_ENTRY_SECONDS}–${MAX_ENTRY_SECONDS} 秒`);
    }

    parsed.push({ slideId: expected.id, text: body, seconds: typeof seconds === 'number' ? seconds : 0 });
  });

  if (issues.length > 0) return { issues, warnings };

  const total = parsed.reduce((sum, entry) => sum + entry.seconds, 0);
  if (total < requestedSeconds * 0.5 || total > requestedSeconds * 1.5) {
    warnings.push(`讲稿总时长约 ${Math.round(total / 60)} 分钟，与目标 ${Math.round(requestedSeconds / 60)} 分钟差异较大`);
  }

  return {
    script: { schemaVersion: 1, totalSeconds: total, entries: parsed },
    issues,
    warnings,
  };
}

export type SpeakerStyle = 'business' | 'academic' | 'casual' | 'pitch' | 'teaching';

export const SPEAKER_STYLES: { id: SpeakerStyle; label: string; hint: string }[] = [
  { id: 'business', label: '商务', hint: '稳重、结论先行' },
  { id: 'academic', label: '学术', hint: '严谨、术语准确' },
  { id: 'casual', label: '自然口语', hint: '像聊天一样自然' },
  { id: 'pitch', label: '产品推介', hint: '突出价值与行动' },
  { id: 'teaching', label: '教学讲解', hint: '循序渐进、便于理解' },
];
