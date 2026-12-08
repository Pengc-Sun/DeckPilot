import type { CreateRequest, OutlineItem, Presentation, Slide } from '../schemas/presentation';

export type ServiceMode = 'mock' | 'real';

/**
 * `market-tool` — the file came from a bound Anna market Executa.
 * `local`      — generated in the browser by the bundled fallback generator.
 * The UI must show which one produced the file; a local file is never
 * presented as a market-tool result.
 */
export type ExportSource = 'market-tool' | 'local';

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
