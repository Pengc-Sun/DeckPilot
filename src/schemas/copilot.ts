import {
  MAX_BULLETS_PER_SLIDE,
  validateSlide,
  type Language,
  type Slide,
} from './presentation';

export type CopilotAction = 'regenerate' | 'shorten' | 'expand' | 'polish' | 'translate';

export interface CopilotRequest {
  slideId: string;
  instruction: string;
  action: CopilotAction;
  /** Target language for `translate`; defaults to the deck's language. */
  targetLanguage?: Language;
}

export interface CopilotChange {
  field: 'title' | 'subtitle' | 'bullets' | 'notes';
  before: string;
  after: string;
}

export interface CopilotProposal {
  slideId: string;
  action: CopilotAction;
  before: Slide;
  after: Slide;
  summary: string;
  changes: CopilotChange[];
}

export const COPILOT_ACTIONS: { id: CopilotAction; label: string; hint: string }[] = [
  { id: 'regenerate', label: '重新生成', hint: '按指令重写当前页' },
  { id: 'shorten', label: '精简', hint: '压缩到更短的要点' },
  { id: 'expand', label: '扩写', hint: '补充细节，最多 5 条' },
  { id: 'polish', label: '润色', hint: '优化措辞不改含义' },
  { id: 'translate', label: '翻译', hint: '译为另一种语言' },
];

const ACTION_LABEL: Record<CopilotAction, string> = {
  regenerate: '重新生成',
  shorten: '精简',
  expand: '扩写',
  polish: '润色',
  translate: '翻译',
};

function text(value: string | undefined): string {
  return value ?? '';
}

/** Field-level diff used by the confirm preview. */
export function diffSlide(before: Slide, after: Slide): CopilotChange[] {
  const changes: CopilotChange[] = [];
  if (before.title !== after.title) {
    changes.push({ field: 'title', before: before.title, after: after.title });
  }
  if (text(before.subtitle) !== text(after.subtitle)) {
    changes.push({ field: 'subtitle', before: text(before.subtitle), after: text(after.subtitle) });
  }
  const beforeBullets = before.bullets.join('\n');
  const afterBullets = after.bullets.join('\n');
  if (beforeBullets !== afterBullets) {
    changes.push({ field: 'bullets', before: beforeBullets, after: afterBullets });
  }
  if (text(before.notes) !== text(after.notes)) {
    changes.push({ field: 'notes', before: text(before.notes), after: text(after.notes) });
  }
  return changes;
}

/**
 * Structural validation for one AI-edited slide. The model may only change
 * text: id and layout are pinned to the current slide, and bullet count is
 * capped so the layout cannot silently overflow.
 */
export function validateCopilotSlide(
  raw: unknown,
  before: Slide,
): { slide?: Slide; issues: string[] } {
  const result = validateSlide(raw, 0);
  const issues = [...result.issues];
  if (result.slide) {
    if (result.slide.id !== before.id) issues.push('AI 修改了页面 id');
    if (result.slide.layout !== before.layout) issues.push('AI 修改了页面布局');
    if (result.slide.bullets.length > MAX_BULLETS_PER_SLIDE) {
      issues.push(`正文超过 ${MAX_BULLETS_PER_SLIDE} 条`);
    }
  }
  if (issues.length > 0 || !result.slide) return { issues };
  return {
    slide: { ...result.slide, id: before.id, layout: before.layout },
    issues: [],
  };
}

export function buildProposal(
  before: Slide,
  after: Slide,
  action: CopilotAction,
  summary: string,
): CopilotProposal {
  return {
    slideId: before.id,
    action,
    before,
    after,
    summary: summary.trim() || `已${ACTION_LABEL[action]}当前页`,
    changes: diffSlide(before, after),
  };
}
