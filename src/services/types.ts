import type { CreateRequest, OutlineItem, Presentation, Slide } from '../schemas/presentation';

export type ServiceMode = 'mock' | 'real';

/**
 * `executa` — the file came from the bound export Executa running on the Agent.
 * `local`   — generated in the browser by the bundled fallback generator.
 * The UI must show which one produced the file; a local file is never presented
 * as an Executa result, and neither is presented as a market-tool result.
 */
export type ExportSource = 'executa' | 'local';

export interface ExportResult {
  fileName: string;
  url: string;
  source: ExportSource;
  toolId?: string;
  bytes?: number;
}

export interface PresentationService {
  readonly mode: ServiceMode;
  generateOutline(request: CreateRequest): Promise<OutlineItem[]>;
  generateSlides(request: CreateRequest, outline: OutlineItem[]): Promise<Presentation>;
  regenerateSlide(presentation: Presentation, slideId: string, instruction: string): Promise<Slide>;
  exportPptx(presentation: Presentation): Promise<ExportResult>;
}
