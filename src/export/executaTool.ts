import type { Presentation } from '../schemas/presentation';
import { AppError } from '../services/errors';
import { sanitizeFileName } from './localPptx';

export interface ExportTool {
  toolId: string;
  method: string;
}

/** Handle declared in `app.json` → `bundled_executas`. */
export const EXPORT_TOOL_HANDLE = 'deckpilot-export';
/** Tool method declared by the plugin's `describe` manifest. */
export const EXPORT_TOOL_METHOD = 'build_pptx';

declare global {
  interface Window {
    __ANNA_TOOL_IDS__?: Record<string, string>;
  }
}

/**
 * `apps push` writes `bundle/anna-tool-ids.js` (handle → server-minted tool_id)
 * before uploading. Without it real-mode export fails loudly instead of calling
 * a guessed tool_id.
 */
export function resolveExportTool(): ExportTool | null {
  const ids = typeof window === 'undefined' ? undefined : window.__ANNA_TOOL_IDS__;
  const toolId = ids?.[EXPORT_TOOL_HANDLE];
  return toolId ? { toolId, method: EXPORT_TOOL_METHOD } : null;
}

export function requireExportTool(tool: ExportTool | null): ExportTool {
  if (!tool?.toolId) {
    throw new AppError('TOOL_UNAVAILABLE', '导出 Executa 尚未部署，无法导出 PPTX');
  }
  return tool;
}

export function buildToolArgs(presentation: Presentation): Record<string, unknown> {
  return { presentation, file_name: sanitizeFileName(presentation.title) };
}

export interface ToolPptx {
  bytes: Uint8Array;
  fileName: string;
  slideCount: number;
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * The plugin answers with the dispatch envelope `{ success, data }`; anything
 * else (or a non-zip payload) is an export failure, never a silent fallback.
 */
export function parseToolResult(raw: unknown): ToolPptx {
  const envelope = raw as { success?: boolean; error?: unknown; data?: unknown } | null;
  if (!envelope || typeof envelope !== 'object') {
    throw new AppError('EXPORT_FAILED', '导出工具返回结构异常');
  }
  if (envelope.success === false) {
    throw new AppError('EXPORT_FAILED', `导出工具失败：${String(envelope.error ?? '未知错误')}`);
  }

  const data = (envelope.data ?? envelope) as {
    pptx_b64?: unknown;
    file_name?: unknown;
    slide_count?: unknown;
  };
  if (typeof data.pptx_b64 !== 'string' || data.pptx_b64.length === 0) {
    throw new AppError('EXPORT_FAILED', '导出工具未返回 PPTX 内容');
  }

  const bytes = decodeBase64(data.pptx_b64);
  if (bytes.byteLength < 2 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new AppError('EXPORT_FAILED', '导出工具返回的不是有效的 PPTX 文件');
  }

  return {
    bytes,
    fileName: typeof data.file_name === 'string' && data.file_name ? data.file_name : 'deckpilot.pptx',
    slideCount: typeof data.slide_count === 'number' ? data.slide_count : 0,
  };
}
