import { resolveExportTool, type ExportTool } from './export/executaTool';

/**
 * Export Executa resolved from the bundled-handle map that `anna-app apps push`
 * writes into the bundle. `null` makes real-mode export fail loudly instead of
 * guessing an identifier (see docs/tool-registry.md for why no market tool is used).
 */
export const EXPORT_TOOL: ExportTool | null = resolveExportTool();

export const STORAGE_DRAFT_KEY = 'deckpilot:draft';
