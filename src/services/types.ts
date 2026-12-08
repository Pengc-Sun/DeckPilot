import type { CreateRequest, OutlineItem, Presentation, Slide } from '../schemas/presentation';
import type { CopilotProposal, CopilotRequest } from '../schemas/copilot';
import type { ReviewIssue } from '../schemas/review';
import type { SpeakerScript, SpeakerStyle } from '../schemas/speaker';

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
  /** One-page AI edit; returns a proposal the user must confirm. */
  copilot(presentation: Presentation, request: CopilotRequest): Promise<CopilotProposal>;
  generateSpeakerScript(presentation: Presentation, durationMinutes: number, style?: SpeakerStyle): Promise<SpeakerScript>;
  reviewWithAi(presentation: Presentation): Promise<ReviewIssue[]>;
  exportPptx(presentation: Presentation): Promise<ExportResult>;
}
