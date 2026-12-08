import { mockOutline, mockSlides } from '../mocks/generator';
import { buildPptx, sanitizeFileName } from '../export/localPptx';
import { deliverBytes } from '../export/deliver';
import type { AnnaClient } from '../runtime/anna';
import type { CreateRequest, OutlineItem, Presentation, Slide } from '../schemas/presentation';
import { MAX_BULLETS_PER_SLIDE } from '../schemas/presentation';
import { buildProposal, type CopilotRequest } from '../schemas/copilot';
import { runLocalReview } from '../schemas/review';
import type { SpeakerScript, SpeakerStyle } from '../schemas/speaker';
import { SPEAKER_STYLES } from '../schemas/speaker';
import type { ExportResult, PresentationService } from './types';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function polishLine(line: string, language: Presentation['language']): string {
  if (language === 'zh-CN') {
    const replaced = line
      .replace(/我们/g, '团队')
      .replace(/问题/g, '挑战')
      .replace(/提升/g, '提高')
      .replace(/优化/g, '改进');
    return /[。；;]$/.test(replaced) ? replaced : `${replaced}。`;
  }
  const capitalized = line.charAt(0).toUpperCase() + line.slice(1);
  return /[.;]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

function mockEditedSlide(presentation: Presentation, before: Slide, request: CopilotRequest): Slide {
  const instruction = request.instruction.trim();
  const bullets = before.bullets;
  switch (request.action) {
    case 'shorten': {
      const trimmed = bullets.slice(0, Math.max(1, Math.min(3, bullets.length))).map((bullet) =>
        bullet.length > 20 ? `${bullet.slice(0, 18)}…` : /[。.]$/.test(bullet) ? bullet : `${bullet}。`,
      );
      return { ...before, bullets: trimmed.length ? trimmed : [`${before.title}：核心要点`] };
    }
    case 'expand': {
      const extra = presentation.language === 'zh-CN' ? `补充：${instruction || '关键细节'}` : `Detail: ${instruction || 'key detail'}`;
      return { ...before, bullets: [...bullets, extra].slice(0, MAX_BULLETS_PER_SLIDE) };
    }
    case 'polish':
      return {
        ...before,
        bullets: bullets.map((bullet) => polishLine(bullet, presentation.language)),
        ...(before.subtitle ? { subtitle: polishLine(before.subtitle, presentation.language) } : {}),
      };
    case 'translate': {
      const target = request.targetLanguage ?? (presentation.language === 'zh-CN' ? 'en' : 'zh-CN');
      const prefix = target === 'en' ? '[EN] ' : '[中文] ';
      return {
        ...before,
        title: `${prefix}${before.title}`,
        bullets: bullets.map((bullet) => `${prefix}${bullet}`),
        ...(before.subtitle ? { subtitle: `${prefix}${before.subtitle}` } : {}),
        ...(before.notes ? { notes: `${prefix}${before.notes}` } : {}),
      };
    }
    case 'regenerate':
    default: {
      const marker = presentation.language === 'zh-CN' ? `（已按「${instruction || '重新生成'}」优化）` : ` (refined: ${instruction || 'regenerate'})`;
      if (bullets.length > 0) return { ...before, bullets: bullets.map((bullet) => `${bullet}${marker}`) };
      return { ...before, subtitle: `${before.subtitle ?? before.title}${marker}` };
    }
  }
}

/**
 * Offline implementation of the same business contract as the real service.
 * It never calls Anna; the UI labels every result produced here as Mock.
 */
export function createMockService(client: AnnaClient | null): PresentationService {
  return {
    mode: 'mock',

    async generateOutline(request: CreateRequest): Promise<OutlineItem[]> {
      await delay(250);
      return mockOutline(request);
    },

    async generateSlides(request: CreateRequest, outline: OutlineItem[]): Promise<Presentation> {
      await delay(250);
      return mockSlides(request, outline);
    },

    async regenerateSlide(presentation: Presentation, slideId: string, instruction: string): Promise<Slide> {
      await delay(250);
      const index = presentation.slides.findIndex((s) => s.id === slideId);
      const current = presentation.slides[index];
      if (!current) throw new Error(`未找到页面 ${slideId}`);
      const marker = presentation.language === 'zh-CN' ? `（已按「${instruction}」优化）` : ` (refined: ${instruction})`;
      return {
        ...current,
        bullets: current.bullets.map((b) => `${b}${marker}`),
      };
    },

    async copilot(presentation: Presentation, request: CopilotRequest) {
      await delay(300);
      const index = presentation.slides.findIndex((slide) => slide.id === request.slideId);
      const before = presentation.slides[index];
      if (!before) throw new Error(`未找到页面 ${request.slideId}`);
      const after = mockEditedSlide(presentation, before, request);
      const label: Record<CopilotRequest['action'], string> = {
        regenerate: '重新生成',
        shorten: '精简',
        expand: '扩写',
        polish: '润色',
        translate: '翻译',
      };
      return buildProposal(before, after, request.action, `Mock：已${label[request.action]}第 ${index + 1} 页`);
    },

    async generateSpeakerScript(
      presentation: Presentation,
      durationMinutes: number,
      style: SpeakerStyle = 'business',
    ): Promise<SpeakerScript> {
      await delay(300);
      const total = Math.round(durationMinutes * 60);
      const count = Math.max(1, presentation.slides.length);
      const base = Math.max(5, Math.floor(total / count));
      const styleTag = SPEAKER_STYLES.find((item) => item.id === style)?.label ?? '商务';
      const entries = presentation.slides.map((slide, index) => ({
        slideId: slide.id,
        text:
          presentation.language === 'zh-CN'
            ? `（${styleTag}风格）第 ${index + 1} 页，${slide.title}。${slide.bullets.length ? `${slide.bullets.join('；')}。` : ''}接下来展开这一页的关键信息。`
            : `(${styleTag} style) Slide ${index + 1}, ${slide.title}. ${slide.bullets.length ? `${slide.bullets.join('; ')}.` : ''}Here is the key takeaway.`,
        seconds: base,
      }));
      return { schemaVersion: 1, totalSeconds: base * count, entries };
    },

    async reviewWithAi(presentation: Presentation) {
      await delay(300);
      return runLocalReview(presentation)
        .slice(0, 3)
        .map((issue, index) => ({
          ...issue,
          id: `ai-${index + 1}`,
          source: 'ai' as const,
          message: `深度审查：${issue.message}`,
        }));
    },

    async exportPptx(presentation: Presentation): Promise<ExportResult> {
      const bytes = await buildPptx(presentation);
      const fileName = sanitizeFileName(presentation.title);
      const url = await deliverBytes(client, bytes, fileName);
      return { fileName, url, source: 'local', bytes: bytes.byteLength };
    },
  };
}
