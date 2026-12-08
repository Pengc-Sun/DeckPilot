export type Language = 'zh-CN' | 'en';
export type Theme =
  | 'business'
  | 'minimal'
  | 'tech'
  | 'executive'
  | 'dark'
  | 'academic'
  | 'education'
  | 'nature'
  | 'magazine'
  | 'gradient'
  | 'warm'
  | 'data';
export type Layout = 'cover' | 'bullets' | 'two-column' | 'summary';

export interface CreateRequest {
  topic: string;
  slideCount: number;
  language: Language;
  audience: string;
  theme: Theme;
}

export interface OutlineItem {
  id: string;
  title: string;
  points: string[];
}

export interface Slide {
  id: string;
  title: string;
  layout: Layout;
  bullets: string[];
  subtitle?: string;
  notes?: string;
}

export interface Presentation {
  schemaVersion: 1;
  title: string;
  language: Language;
  theme: Theme;
  slides: Slide[];
}

export const LANGUAGES: Language[] = ['zh-CN', 'en'];
export const THEMES: Theme[] = [
  'business',
  'minimal',
  'tech',
  'executive',
  'dark',
  'academic',
  'education',
  'nature',
  'magazine',
  'gradient',
  'warm',
  'data',
];
export const LAYOUTS: Layout[] = ['cover', 'bullets', 'two-column', 'summary'];

export const MIN_SLIDES = 4;
export const MAX_SLIDES = 10;
export const MAX_TOPIC_LENGTH = 500;
export const MAX_AUDIENCE_LENGTH = 200;
export const MAX_BULLETS_PER_SLIDE = 5;
export const MAX_TITLE_LENGTH = 120;

export type ValidationResult<T> =
  | { ok: true; value: T; warnings: string[] }
  | { ok: false; issues: string[] };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateCreateRequest(input: unknown): ValidationResult<CreateRequest> {
  const issues: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, issues: ['请求格式错误'] };
  }

  const topic = typeof input.topic === 'string' ? input.topic.trim() : '';
  if (topic.length < 1) issues.push('主题不能为空');
  else if (topic.length > MAX_TOPIC_LENGTH) issues.push(`主题不能超过 ${MAX_TOPIC_LENGTH} 个字符`);

  const slideCount = input.slideCount;
  if (typeof slideCount !== 'number' || !Number.isInteger(slideCount)) {
    issues.push('页数必须是整数');
  } else if (slideCount < MIN_SLIDES || slideCount > MAX_SLIDES) {
    issues.push(`页数必须在 ${MIN_SLIDES}–${MAX_SLIDES} 之间`);
  }

  const language = input.language as Language;
  if (!LANGUAGES.includes(language)) issues.push('语言不受支持');

  const audience = typeof input.audience === 'string' ? input.audience.trim() : '';
  if (audience.length > MAX_AUDIENCE_LENGTH) issues.push(`受众描述不能超过 ${MAX_AUDIENCE_LENGTH} 个字符`);

  const theme = input.theme as Theme;
  if (!THEMES.includes(theme)) issues.push('风格不受支持');

  if (issues.length > 0) return { ok: false, issues };

  return {
    ok: true,
    value: { topic, slideCount: slideCount as number, language, audience, theme },
    warnings: [],
  };
}

export function validateOutline(input: unknown, expectedCount: number): ValidationResult<OutlineItem[]> {
  const issues: string[] = [];
  const warnings: string[] = [];

  if (!Array.isArray(input)) return { ok: false, issues: ['大纲格式错误：需要数组'] };
  if (input.length !== expectedCount) {
    issues.push(`大纲页数不符：期望 ${expectedCount} 页，实际 ${input.length} 页`);
  }

  const seen = new Set<string>();
  const items: OutlineItem[] = [];

  input.forEach((raw, index) => {
    if (!isPlainObject(raw)) {
      issues.push(`第 ${index + 1} 项不是对象`);
      return;
    }
    const id = typeof raw.id === 'string' ? raw.id.trim() : '';
    const title = typeof raw.title === 'string' ? raw.title.trim() : '';
    if (!id) issues.push(`第 ${index + 1} 项缺少 id`);
    else if (seen.has(id)) issues.push(`id 重复：${id}`);
    else seen.add(id);

    if (!title) issues.push(`第 ${index + 1} 项标题为空`);
    else if (title.length > MAX_TITLE_LENGTH) warnings.push(`第 ${index + 1} 页标题偏长，建议缩短`);

    const points = Array.isArray(raw.points) ? raw.points.filter((p): p is string => typeof p === 'string') : [];
    if (!Array.isArray(raw.points)) issues.push(`第 ${index + 1} 项 points 必须是数组`);
    if (points.length > MAX_BULLETS_PER_SLIDE) {
      warnings.push(`第 ${index + 1} 页要点超过 ${MAX_BULLETS_PER_SLIDE} 条，建议精简`);
    }
    points.forEach((p) => {
      if (!p.trim()) issues.push(`第 ${index + 1} 页存在空要点`);
    });

    items.push({ id, title, points: points.map((p) => p.trim()) });
  });

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, value: items, warnings };
}

export function validateSlide(raw: unknown, index: number): { slide?: Slide; issues: string[]; warnings: string[] } {
  const issues: string[] = [];
  const warnings: string[] = [];
  if (!isPlainObject(raw)) return { issues: [`第 ${index + 1} 页不是对象`], warnings };

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const layout = raw.layout as Layout;
  const subtitle = typeof raw.subtitle === 'string' ? raw.subtitle.trim() : undefined;
  const notes = typeof raw.notes === 'string' ? raw.notes.trim() : undefined;

  if (!id) issues.push(`第 ${index + 1} 页缺少 id`);
  if (!title) issues.push(`第 ${index + 1} 页标题为空`);
  else if (title.length > MAX_TITLE_LENGTH) warnings.push(`第 ${index + 1} 页标题偏长，可能溢出`);
  if (!LAYOUTS.includes(layout)) issues.push(`第 ${index + 1} 页布局不受支持`);

  const bullets = Array.isArray(raw.bullets) ? raw.bullets.filter((b): b is string => typeof b === 'string') : [];
  if (!Array.isArray(raw.bullets)) issues.push(`第 ${index + 1} 页 bullets 必须是数组`);
  if (bullets.length > MAX_BULLETS_PER_SLIDE) {
    warnings.push(`第 ${index + 1} 页正文超过 ${MAX_BULLETS_PER_SLIDE} 条`);
  }
  bullets.forEach((b) => {
    if (!b.trim()) issues.push(`第 ${index + 1} 页存在空正文`);
  });

  if (issues.length > 0) return { issues, warnings };
  return {
    slide: {
      id,
      title,
      layout,
      bullets: bullets.map((b) => b.trim()),
      ...(subtitle ? { subtitle } : {}),
      ...(notes ? { notes } : {}),
    },
    issues,
    warnings,
  };
}

export function validatePresentation(input: unknown, expectedCount: number): ValidationResult<Presentation> {
  const issues: string[] = [];
  const warnings: string[] = [];
  if (!isPlainObject(input)) return { ok: false, issues: ['文稿格式错误：需要对象'] };

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title) issues.push('文稿缺少标题');

  const language = input.language as Language;
  if (!LANGUAGES.includes(language)) issues.push('文稿语言不受支持');

  const theme = input.theme as Theme;
  if (!THEMES.includes(theme)) issues.push('文稿风格不受支持');

  if (!Array.isArray(input.slides)) return { ok: false, issues: [...issues, '文稿缺少 slides 数组'] };
  if (input.slides.length !== expectedCount) {
    issues.push(`页数不符：期望 ${expectedCount} 页，实际 ${input.slides.length} 页`);
  }

  const slides: Slide[] = [];
  const seen = new Set<string>();
  input.slides.forEach((raw, index) => {
    const result = validateSlide(raw, index);
    issues.push(...result.issues);
    warnings.push(...result.warnings);
    if (result.slide) {
      if (seen.has(result.slide.id)) issues.push(`id 重复：${result.slide.id}`);
      seen.add(result.slide.id);
      slides.push(result.slide);
    }
  });

  if (slides.length > 0) {
    if (slides[0].layout !== 'cover') issues.push('首页必须使用 cover 布局');
    if (slides[slides.length - 1].layout !== 'summary') issues.push('末页必须使用 summary 布局');
  }

  if (issues.length > 0) return { ok: false, issues };
  return {
    ok: true,
    value: { schemaVersion: 1, title, language, theme, slides },
    warnings,
  };
}

/** Advisory length check — never truncates user content. */
export function bulletLengthWarning(bullet: string, language: Language): string | null {
  if (language === 'zh-CN') {
    return bullet.length > 40 ? `「${bullet.slice(0, 12)}…」超过建议的 40 字` : null;
  }
  const words = bullet.trim().split(/\s+/).filter(Boolean).length;
  return words > 25 ? `「${bullet.slice(0, 12)}…」超过建议的 25 词` : null;
}

export function slideWarnings(slide: Slide, language: Language): string[] {
  const warnings: string[] = [];
  if (slide.bullets.length > MAX_BULLETS_PER_SLIDE) {
    warnings.push(`正文 ${slide.bullets.length} 条，超过建议的 ${MAX_BULLETS_PER_SLIDE} 条`);
  }
  slide.bullets.forEach((b) => {
    const w = bulletLengthWarning(b, language);
    if (w) warnings.push(w);
  });
  if (slide.title.length > MAX_TITLE_LENGTH) warnings.push('标题偏长，可能溢出');
  return warnings;
}
