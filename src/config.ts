import type { MarketExportTool } from './export/marketTool';

/**
 * Verified market Executa used for PPTX export in real mode.
 * Must be filled with the tool_id confirmed on staging (docs/tool-registry.md).
 * `null` makes real-mode export fail loudly instead of guessing.
 */
export const EXPORT_TOOL: MarketExportTool | null = null;

export const STORAGE_DRAFT_KEY = 'deckpilot:draft';
