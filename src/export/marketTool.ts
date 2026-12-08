import type { Presentation } from '../schemas/presentation';
import { AppError } from '../services/errors';

/**
 * Adapter for the bound market PPT Executa.
 *
 * The request/response mapping is intentionally NOT implemented yet: the real
 * tool_id, method and input schema have not been verified on staging (see
 * docs/tool-registry.md). Until that verification lands, real-mode export
 * fails loudly instead of guessing a schema or silently falling back.
 */
export interface MarketExportTool {
  toolId: string;
  method?: string;
}

export function requireMarketTool(tool: MarketExportTool | null): MarketExportTool {
  if (!tool?.toolId) {
    throw new AppError('TOOL_UNAVAILABLE', '尚未绑定导出工具，无法导出 PPTX');
  }
  return tool;
}

export function buildToolArgs(_presentation: Presentation): Record<string, unknown> {
  throw new AppError('TOOL_UNAVAILABLE', '导出工具的输入 schema 尚未验证，无法构造请求');
}

export function parseToolResult(_raw: unknown): { url: string; fileName?: string } {
  throw new AppError('TOOL_UNAVAILABLE', '导出工具的返回 schema 尚未验证，无法解析结果');
}
