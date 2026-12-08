import type { CreateRequest, Language, OutlineItem, Presentation, Slide } from '../schemas/presentation';

const SECTION_TITLES: Record<Language, string[]> = {
  'zh-CN': ['背景与现状', '核心问题', '解决方案', '实施路径', '关键指标', '风险与应对', '资源需求', '下一步计划'],
  en: ['Background', 'Core Problem', 'Solution', 'Implementation', 'Key Metrics', 'Risks & Mitigation', 'Resources', 'Next Steps'],
};

const POINT_TEMPLATES: Record<Language, (title: string, topic: string) => string[]> = {
  'zh-CN': (title, topic) => [
    `${title}：围绕「${topic}」的关键事实`,
    `${title}：对目标受众的实际影响`,
    `${title}：需要做出的判断或行动`,
  ],
  en: (title, topic) => [
    `${title}: what matters about "${topic}"`,
    `${title}: impact on the audience`,
    `${title}: the decision or action required`,
  ],
};

const SUMMARY_TITLES: Record<Language, string> = { 'zh-CN': '总结与下一步', en: 'Summary & Next Steps' };
const SUMMARY_POINTS: Record<Language, string[]> = {
  'zh-CN': ['回顾核心结论', '明确下一步行动', '需要补充的信息'],
  en: ['Recap the key takeaways', 'Confirm the next actions', 'Open questions to resolve'],
};

/** Deterministic stand-in content. Only used when the app runs in Mock mode. */
export function mockOutline(request: CreateRequest): OutlineItem[] {
  const sections = SECTION_TITLES[request.language];
  const items: OutlineItem[] = [];

  for (let i = 0; i < request.slideCount; i += 1) {
    const id = `s${i + 1}`;
    if (i === 0) {
      items.push({ id, title: request.topic, points: [] });
      continue;
    }
    if (i === request.slideCount - 1) {
      items.push({ id, title: SUMMARY_TITLES[request.language], points: [...SUMMARY_POINTS[request.language]] });
      continue;
    }
    const title = sections[(i - 1) % sections.length];
    items.push({ id, title, points: POINT_TEMPLATES[request.language](title, request.topic) });
  }
  return items;
}

export function mockSlides(request: CreateRequest, outline: OutlineItem[]): Presentation {
  const slides: Slide[] = outline.map((item, index) => {
    const isFirst = index === 0;
    const isLast = index === outline.length - 1;
    const layout = isFirst ? 'cover' : isLast ? 'summary' : index % 3 === 0 ? 'two-column' : 'bullets';
    const bullets = isFirst ? [] : item.points.length ? item.points : POINT_TEMPLATES[request.language](item.title, request.topic);

    return {
      id: item.id,
      title: item.title,
      layout,
      bullets,
      ...(isFirst
        ? {
            subtitle:
              request.language === 'zh-CN'
                ? `${request.audience || '通用受众'} · ${request.slideCount} 页`
                : `${request.audience || 'General audience'} · ${request.slideCount} slides`,
          }
        : {}),
      notes:
        request.language === 'zh-CN'
          ? `第 ${index + 1} 页讲稿：围绕「${item.title}」展开。`
          : `Speaker notes for slide ${index + 1}: ${item.title}.`,
    };
  });

  return {
    schemaVersion: 1,
    title: request.topic,
    language: request.language,
    theme: request.theme,
    slides,
  };
}
