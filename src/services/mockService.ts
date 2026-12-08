import { mockOutline, mockSlides } from '../mocks/generator';
import { buildPptx, sanitizeFileName } from '../export/localPptx';
import { deliverBytes } from '../export/deliver';
import type { AnnaClient } from '../runtime/anna';
import type { CreateRequest, OutlineItem, Presentation, Slide } from '../schemas/presentation';
import type { ExportResult, PresentationService } from './types';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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

    async exportPptx(presentation: Presentation): Promise<ExportResult> {
      const bytes = await buildPptx(presentation);
      const fileName = sanitizeFileName(presentation.title);
      const url = await deliverBytes(client, bytes, fileName);
      return { fileName, url, source: 'local', bytes: bytes.byteLength };
    },
  };
}
