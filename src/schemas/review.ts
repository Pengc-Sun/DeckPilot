import {
  MAX_BULLETS_PER_SLIDE,
  MAX_TITLE_LENGTH,
  bulletLengthWarning,
  type Presentation,
} from './presentation';

export type ReviewSeverity = 'high' | 'medium' | 'low';
export type ReviewField = 'title' | 'subtitle' | 'bullets' | 'notes' | 'layout' | 'deck';

export interface ReviewIssue {
  id: string;
  severity: ReviewSeverity;
  slideId: string | null;
  field: ReviewField;
  message: string;
  suggestion?: string;
  source: 'local' | 'ai';
}

const MAX_LOCAL_ISSUES = 60;
const MAX_AI_ISSUES = 20;
const SEVERITIES: ReviewSeverity[] = ['high', 'medium', 'low'];
const FIELDS: ReviewField[] = ['title', 'subtitle', 'bullets', 'notes', 'layout', 'deck'];
const CJK = /[\u4e00-\u9fff]/;

/** Deterministic, offline checks. Runs on every review open, costs nothing. */
export function runLocalReview(presentation: Presentation): ReviewIssue[] {
  const issues: Omit<ReviewIssue, 'id' | 'source'>[] = [];
  const slides = presentation.slides;
  const push = (issue: Omit<ReviewIssue, 'id' | 'source'>) => {
    if (issues.length < MAX_LOCAL_ISSUES) issues.push(issue);
  };

  if (!presentation.title.trim()) {
    push({ severity: 'high', slideId: null, field: 'deck', message: '文稿缺少标题', suggestion: '在导出前补充演示标题' });
  }
  if (slides.length > 0 && slides[0].layout !== 'cover') {
    push({ severity: 'high', slideId: slides[0].id, field: 'layout', message: '首页不是封面布局', suggestion: '把第 1 页改为封面布局' });
  }
  if (slides.length > 0 && slides[slides.length - 1].layout !== 'summary') {
    push({
      severity: 'high',
      slideId: slides[slides.length - 1].id,
      field: 'layout',
      message: '末页不是总结布局',
      suggestion: '把最后一页改为总结布局',
    });
  }

  const titleCount = new Map<string, number>();
  slides.forEach((slide) => {
    const key = slide.title.trim();
    if (key) titleCount.set(key, (titleCount.get(key) ?? 0) + 1);
  });
  titleCount.forEach((count, title) => {
    if (count > 1) {
      push({ severity: 'medium', slideId: null, field: 'title', message: `标题重复：「${title}」出现 ${count} 次`, suggestion: '为重复页面换一个更具体的标题' });
    }
  });

  slides.forEach((slide) => {
    if (!slide.title.trim()) {
      push({ severity: 'high', slideId: slide.id, field: 'title', message: '页面标题为空', suggestion: '补充一句概括本页观点的标题' });
    } else if (slide.title.length > MAX_TITLE_LENGTH) {
      push({ severity: 'medium', slideId: slide.id, field: 'title', message: '标题偏长，可能溢出', suggestion: '压缩到一句话以内' });
    }

    if (slide.layout !== 'cover' && slide.bullets.length === 0) {
      push({ severity: 'medium', slideId: slide.id, field: 'bullets', message: '正文页没有要点', suggestion: '至少补充 1 条要点' });
    }
    if (slide.bullets.length > MAX_BULLETS_PER_SLIDE) {
      push({
        severity: 'high',
        slideId: slide.id,
        field: 'bullets',
        message: `正文 ${slide.bullets.length} 条，超过 ${MAX_BULLETS_PER_SLIDE} 条上限`,
        suggestion: '合并相近要点或拆分为两页',
      });
    }

    const seen = new Set<string>();
    slide.bullets.forEach((bullet) => {
      const key = bullet.trim();
      if (!key) {
        push({ severity: 'high', slideId: slide.id, field: 'bullets', message: '存在空白要点', suggestion: '删除或补全空白要点' });
        return;
      }
      if (seen.has(key)) {
        push({ severity: 'medium', slideId: slide.id, field: 'bullets', message: `要点重复：「${key.slice(0, 18)}」`, suggestion: '合并重复要点' });
      }
      seen.add(key);
      const lengthWarning = bulletLengthWarning(key, presentation.language);
      if (lengthWarning) {
        push({ severity: 'low', slideId: slide.id, field: 'bullets', message: lengthWarning, suggestion: '精简措辞，保留关键信息' });
      }
      if (presentation.language === 'en' && CJK.test(key)) {
        push({ severity: 'medium', slideId: slide.id, field: 'bullets', message: '英文文稿的要点包含中文', suggestion: '统一为英文或改用中文文稿' });
      }
    });

    if (!slide.notes?.trim()) {
      push({ severity: 'low', slideId: slide.id, field: 'notes', message: '缺少演讲备注', suggestion: '可在「讲稿」面板生成逐页讲稿' });
    }
    if (presentation.language === 'en' && CJK.test(slide.title)) {
      push({ severity: 'medium', slideId: slide.id, field: 'title', message: '英文文稿的标题包含中文', suggestion: '统一为英文或改用中文文稿' });
    }
  });

  return issues.map((issue, index) => ({ ...issue, id: `local-${index + 1}`, source: 'local' as const }));
}

/** Validates the AI review payload; unknown slides/fields are dropped, not trusted. */
export function validateAiIssues(
  raw: unknown,
  presentation: Presentation,
): { issues: ReviewIssue[]; dropped: number } {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as { issues?: unknown }).issues)
      ? ((raw as { issues: unknown[] }).issues)
      : null;
  if (!list) return { issues: [], dropped: 0 };

  const slideIds = new Set(presentation.slides.map((slide) => slide.id));
  const issues: ReviewIssue[] = [];
  let dropped = 0;

  for (const item of list) {
    if (issues.length >= MAX_AI_ISSUES) break;
    if (!item || typeof item !== 'object') {
      dropped += 1;
      continue;
    }
    const value = item as Record<string, unknown>;
    const severity = value.severity as ReviewSeverity;
    const field = (value.field as ReviewField) ?? 'deck';
    const message = typeof value.message === 'string' ? value.message.trim() : '';
    const rawSlideId = typeof value.slideId === 'string' && value.slideId.trim() ? value.slideId.trim() : null;
    const suggestion = typeof value.suggestion === 'string' ? value.suggestion.trim() : undefined;

    if (!SEVERITIES.includes(severity) || !FIELDS.includes(field) || !message) {
      dropped += 1;
      continue;
    }
    if (rawSlideId && !slideIds.has(rawSlideId)) {
      dropped += 1;
      continue;
    }

    issues.push({
      id: `ai-${issues.length + 1}`,
      severity,
      slideId: rawSlideId,
      field,
      message,
      ...(suggestion ? { suggestion } : {}),
      source: 'ai',
    });
  }

  return { issues, dropped };
}

export type ReviewDimensionId = 'structure' | 'content' | 'language' | 'completeness';

export interface ReviewScore {
  score: number;
  dimensions: { id: ReviewDimensionId; label: string; score: number }[];
}

const PENALTY: Record<ReviewSeverity, number> = { high: 10, medium: 5, low: 1 };

/**
 * Deterministic score: every issue subtracts a fixed penalty from the total and
 * from one dimension. No randomness, no hidden model judgement.
 */
export function computeReviewScore(issues: ReviewIssue[]): ReviewScore {
  const dimensions: Record<ReviewDimensionId, number> = {
    structure: 100,
    content: 100,
    language: 100,
    completeness: 100,
  };
  let total = 100;

  for (const issue of issues) {
    const penalty = PENALTY[issue.severity];
    total -= penalty;
    const bucket: ReviewDimensionId =
      issue.field === 'layout'
        ? 'structure'
        : issue.field === 'notes'
          ? 'completeness'
          : issue.message.includes('中文') || issue.message.includes('英文')
            ? 'language'
            : issue.message.includes('重复')
              ? 'structure'
              : 'content';
    dimensions[bucket] -= penalty;
  }

  const clamp = (value: number) => Math.max(0, Math.min(100, value));
  return {
    score: clamp(total),
    dimensions: [
      { id: 'structure', label: '结构', score: clamp(dimensions.structure) },
      { id: 'content', label: '内容', score: clamp(dimensions.content) },
      { id: 'language', label: '语言', score: clamp(dimensions.language) },
      { id: 'completeness', label: '完整度', score: clamp(dimensions.completeness) },
    ],
  };
}
