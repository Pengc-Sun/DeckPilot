import { parseModelJson } from '../schemas/aiOutput';
import {
  validateOutline,
  validatePresentation,
  validateSlide,
  type CreateRequest,
  type OutlineItem,
  type Presentation,
  type Slide,
} from '../schemas/presentation';
import { buildProposal, validateCopilotSlide, type CopilotRequest } from '../schemas/copilot';
import { validateSpeakerScript } from '../schemas/speaker';
import type { SpeakerStyle } from '../schemas/speaker';
import { validateAiIssues } from '../schemas/review';
import type { AnnaClient, LlmReply } from '../runtime/anna';
import {
  buildToolArgs,
  parseToolResult,
  requireExportTool,
  type ExportTool,
} from '../export/executaTool';
import { deliverBytes } from '../export/deliver';
import { sanitizeFileName } from '../export/localPptx';
import { AppError, toAppError } from './errors';
import { copilotPrompt, outlinePrompt, reviewPrompt, singleSlidePrompt, slidesPrompt, speakerPrompt } from './prompts';
import type { ExportResult, PresentationService } from './types';

export interface AnnaServiceConfig {
  exportTool: ExportTool | null;
  /** Called after every model call so the caller can log quota consumption. */
  onModelCall?: (purpose: string, reply: LlmReply) => void;
}

const OUTLINE_MAX_TOKENS = 2048;
const SLIDES_MAX_TOKENS = 4096;
const SINGLE_SLIDE_MAX_TOKENS = 1024;
const COPILOT_MAX_TOKENS = 1200;
const SPEAKER_MAX_TOKENS = 4096;
const REVIEW_MAX_TOKENS = 1600;

export function createAnnaService(client: AnnaClient, config: AnnaServiceConfig): PresentationService {
  async function complete(purpose: string, prompt: string, maxTokens: number): Promise<LlmReply> {
    let reply: LlmReply;
    try {
      reply = await client.llmComplete({
        messages: [{ role: 'user', content: { type: 'text', text: prompt } }],
        maxTokens,
      });
    } catch (err) {
      throw toAppError(err, 'AI_UNAVAILABLE', 'AI 调用失败');
    }
    config.onModelCall?.(purpose, reply);
    if (reply.stopReason === 'maxTokens') {
      throw new AppError('INVALID_OUTPUT', '模型输出被截断，请重试或减少页数');
    }
    return reply;
  }

  return {
    mode: 'real',

    async generateOutline(request: CreateRequest): Promise<OutlineItem[]> {
      const reply = await complete('outline', outlinePrompt(request), OUTLINE_MAX_TOKENS);
      const parsed = parseModelJson(reply.text) as { outline?: unknown };
      const result = validateOutline(parsed?.outline ?? parsed, request.slideCount);
      if (!result.ok) {
        throw new AppError('INVALID_OUTPUT', `大纲校验失败：${result.issues.join('；')}`);
      }
      return result.value;
    },

    async generateSlides(request: CreateRequest, outline: OutlineItem[]): Promise<Presentation> {
      const reply = await complete('slides', slidesPrompt(request, outline), SLIDES_MAX_TOKENS);
      const parsed = parseModelJson(reply.text) as { title?: unknown; slides?: unknown };
      const candidate = {
        title: typeof parsed?.title === 'string' ? parsed.title : request.topic,
        language: request.language,
        theme: request.theme,
        slides: parsed?.slides,
      };
      const result = validatePresentation(candidate, outline.length);
      if (!result.ok) {
        throw new AppError('INVALID_OUTPUT', `正文校验失败：${result.issues.join('；')}`);
      }
      return result.value;
    },

    async regenerateSlide(presentation: Presentation, slideId: string, instruction: string): Promise<Slide> {
      const index = presentation.slides.findIndex((s) => s.id === slideId);
      const current = presentation.slides[index];
      if (!current) throw new AppError('INVALID_INPUT', `未找到页面 ${slideId}`);

      const reply = await complete(
        'regenerate-slide',
        singleSlidePrompt(current, instruction, presentation.language),
        SINGLE_SLIDE_MAX_TOKENS,
      );
      const parsed = parseModelJson(reply.text) as { slide?: unknown };
      const result = validateSlide(parsed?.slide ?? parsed, index);
      if (!result.slide) {
        throw new AppError('INVALID_OUTPUT', `单页校验失败：${result.issues.join('；')}`);
      }
      return { ...result.slide, id: current.id, layout: current.layout };
    },

    async copilot(presentation: Presentation, request: CopilotRequest) {
      const before = presentation.slides.find((slide) => slide.id === request.slideId);
      if (!before) throw new AppError('INVALID_INPUT', `未找到页面 ${request.slideId}`);

      const reply = await complete('copilot', copilotPrompt(presentation, before, request), COPILOT_MAX_TOKENS);
      const parsed = parseModelJson(reply.text) as { slide?: unknown; summary?: unknown };
      const result = validateCopilotSlide(parsed?.slide ?? parsed, before);
      if (!result.slide) {
        throw new AppError('INVALID_OUTPUT', `AI 修改校验失败：${result.issues.join('；')}`);
      }
      const proposal = buildProposal(
        before,
        result.slide,
        request.action,
        typeof parsed?.summary === 'string' ? parsed.summary : '',
      );
      if (proposal.changes.length === 0) {
        throw new AppError('INVALID_OUTPUT', 'AI 未产生任何修改，请换个说法再试');
      }
      return proposal;
    },

    async generateSpeakerScript(presentation: Presentation, durationMinutes: number, style: SpeakerStyle = 'business') {
      const totalSeconds = Math.round(durationMinutes * 60);
      const reply = await complete('speaker', speakerPrompt(presentation, totalSeconds, style), SPEAKER_MAX_TOKENS);
      const parsed = parseModelJson(reply.text) as { entries?: unknown };
      const result = validateSpeakerScript(parsed, presentation, totalSeconds);
      if (!result.script) {
        throw new AppError('INVALID_OUTPUT', `讲稿校验失败：${result.issues.join('；')}`);
      }
      return result.script;
    },

    async reviewWithAi(presentation: Presentation) {
      const reply = await complete('review', reviewPrompt(presentation), REVIEW_MAX_TOKENS);
      const parsed = parseModelJson(reply.text) as unknown;
      const result = validateAiIssues(parsed, presentation);
      if (result.issues.length === 0 && result.dropped > 0) {
        throw new AppError('INVALID_OUTPUT', 'AI 审查结果无法解析，请重试');
      }
      return result.issues;
    },

    async exportPptx(presentation: Presentation): Promise<ExportResult> {
      const tool = requireExportTool(config.exportTool);
      let raw: unknown;
      try {
        raw = await client.toolsInvoke({
          tool_id: tool.toolId,
          method: tool.method,
          args: buildToolArgs(presentation),
          timeoutMs: 90_000,
        });
      } catch (err) {
        throw toAppError(err, 'EXPORT_FAILED', '导出工具调用失败');
      }
      const parsed = parseToolResult(raw);
      const fileName = parsed.fileName || sanitizeFileName(presentation.title);
      const url = await deliverBytes(client, parsed.bytes, fileName);
      return {
        fileName,
        url,
        source: 'executa',
        toolId: tool.toolId,
        bytes: parsed.bytes.byteLength,
      };
    },
  };
}
