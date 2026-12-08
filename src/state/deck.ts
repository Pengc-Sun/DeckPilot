import type {
  CreateRequest,
  OutlineItem,
  Presentation,
  Slide,
  Theme,
} from '../schemas/presentation';
import { MAX_SLIDES, MIN_SLIDES } from '../schemas/presentation';
import type { ExportResult } from '../services/types';
import type { SpeakerScript } from '../schemas/speaker';

export type Step = 'create' | 'outline' | 'editor';
export type Busy = null | 'outline' | 'slides' | 'regenerate' | 'export';

export interface SlideEdit {
  slideId: string;
  before: Slide;
  after: Slide;
}

export interface DeckState {
  step: Step;
  request: CreateRequest | null;
  outline: OutlineItem[];
  presentation: Presentation | null;
  selectedSlideId: string | null;
  busy: Busy;
  error: string | null;
  warnings: string[];
  exportResult: ExportResult | null;
  /** Last AI-applied slide edit, used by the one-step undo in the editor. */
  lastEdit: SlideEdit | null;
  lastTheme: Theme | null;
  projectId: string | null;
  speaker: SpeakerScript | null;
}

export const initialState: DeckState = {
  step: 'create',
  request: null,
  outline: [],
  presentation: null,
  selectedSlideId: null,
  busy: null,
  error: null,
  warnings: [],
  exportResult: null,
  lastEdit: null,
  lastTheme: null,
  projectId: null,
  speaker: null,
};

export type DeckAction =
  | { type: 'startOutline'; request: CreateRequest }
  | { type: 'outlineReady'; outline: OutlineItem[]; warnings: string[] }
  | { type: 'updateOutlineItem'; id: string; patch: Partial<OutlineItem> }
  | { type: 'moveOutlineItem'; id: string; direction: -1 | 1 }
  | { type: 'removeOutlineItem'; id: string }
  | { type: 'backToCreate' }
  | { type: 'startSlides' }
  | { type: 'slidesReady'; presentation: Presentation; warnings: string[] }
  | { type: 'selectSlide'; id: string }
  | { type: 'updateSlide'; id: string; patch: Partial<Slide> }
  | { type: 'setTheme'; theme: Theme }
  | { type: 'undoTheme' }
  | { type: 'addSlide'; slide: Slide; afterId: string }
  | { type: 'removeSlide'; id: string }
  | { type: 'moveSlide'; id: string; direction: -1 | 1 }
  | { type: 'applyNotes'; notes: { id: string; text: string }[] }
  | { type: 'startRegenerate' }
  | { type: 'slideRegenerated'; slide: Slide }
  | { type: 'startExport' }
  | { type: 'exportDone'; result: ExportResult }
  | { type: 'applySlideEdit'; slide: Slide }
  | { type: 'undoSlideEdit' }
  | { type: 'loadPresentation'; presentation: Presentation; projectId?: string; speaker?: SpeakerScript | null }
  | { type: 'setSpeaker'; speaker: SpeakerScript | null }
  | { type: 'setProjectId'; projectId: string }
  | { type: 'newSession' }
  | { type: 'fail'; message: string }
  | { type: 'clearError' };

export function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || target < 0 || target >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

/** True when a new generation may start — this is what blocks double submits. */
export function canStart(state: DeckState, action: Busy): boolean {
  return state.busy === null && action !== null;
}

export function reducer(state: DeckState, action: DeckAction): DeckState {
  switch (action.type) {
    case 'startOutline':
      if (!canStart(state, 'outline')) return state;
      return {
        ...state,
        step: 'create',
        request: action.request,
        busy: 'outline',
        error: null,
        warnings: [],
        exportResult: null,
      };

    case 'outlineReady':
      return {
        ...state,
        step: 'outline',
        outline: action.outline,
        busy: null,
        error: null,
        warnings: action.warnings,
      };

    case 'updateOutlineItem':
      return {
        ...state,
        outline: state.outline.map((item) =>
          item.id === action.id ? { ...item, ...action.patch } : item,
        ),
      };

    case 'moveOutlineItem': {
      const index = state.outline.findIndex((item) => item.id === action.id);
      return { ...state, outline: moveItem(state.outline, index, action.direction) };
    }

    case 'removeOutlineItem': {
      if (state.outline.length <= MIN_SLIDES) return state;
      return { ...state, outline: state.outline.filter((item) => item.id !== action.id) };
    }

    case 'backToCreate':
      if (state.busy !== null) return state;
      return { ...state, step: 'create', error: null };

    case 'startSlides':
      if (!canStart(state, 'slides')) return state;
      return { ...state, busy: 'slides', error: null, warnings: [], lastEdit: null };

    case 'slidesReady':
      return {
        ...state,
        step: 'editor',
        presentation: action.presentation,
        selectedSlideId: action.presentation.slides[0]?.id ?? null,
        busy: null,
        error: null,
        warnings: action.warnings,
        lastEdit: null,
        lastTheme: null,
        projectId: null,
        speaker: null,
      };

    case 'selectSlide':
      return { ...state, selectedSlideId: action.id };

    case 'updateSlide':
      if (!state.presentation) return state;
      return {
        ...state,
        lastEdit: null,
        presentation: {
          ...state.presentation,
          slides: state.presentation.slides.map((slide) =>
            slide.id === action.id ? { ...slide, ...action.patch } : slide,
          ),
        },
      };

    case 'setTheme':
      if (!state.presentation || state.presentation.theme === action.theme) return state;
      return {
        ...state,
        lastTheme: state.presentation.theme,
        presentation: { ...state.presentation, theme: action.theme },
      };

    case 'undoTheme':
      if (!state.presentation || !state.lastTheme) return state;
      return {
        ...state,
        lastTheme: null,
        presentation: { ...state.presentation, theme: state.lastTheme },
      };

    case 'addSlide': {
      if (!state.presentation || state.presentation.slides.length >= MAX_SLIDES) return state;
      const slides = [...state.presentation.slides];
      const index = slides.findIndex((slide) => slide.id === action.afterId);
      const insertAt = index < 0 ? slides.length - 1 : Math.min(index + 1, slides.length - 1);
      slides.splice(insertAt, 0, action.slide);
      return {
        ...state,
        selectedSlideId: action.slide.id,
        presentation: { ...state.presentation, slides },
      };
    }

    case 'removeSlide': {
      if (!state.presentation || state.presentation.slides.length <= MIN_SLIDES) return state;
      const index = state.presentation.slides.findIndex((slide) => slide.id === action.id);
      if (index <= 0 || index >= state.presentation.slides.length - 1) return state;
      const slides = state.presentation.slides.filter((slide) => slide.id !== action.id);
      return {
        ...state,
        selectedSlideId:
          state.selectedSlideId === action.id ? slides[Math.max(0, index - 1)]?.id ?? null : state.selectedSlideId,
        presentation: { ...state.presentation, slides },
      };
    }

    case 'moveSlide': {
      if (!state.presentation) return state;
      const slides = state.presentation.slides;
      const index = slides.findIndex((slide) => slide.id === action.id);
      const target = index + action.direction;
      if (index <= 0 || index >= slides.length - 1) return state;
      if (target <= 0 || target >= slides.length - 1) return state;
      const next = [...slides];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...state, lastEdit: null, presentation: { ...state.presentation, slides: next } };
    }

    case 'applyNotes':
      if (!state.presentation) return state;
      return {
        ...state,
        lastEdit: null,
        presentation: {
          ...state.presentation,
          slides: state.presentation.slides.map((slide) => {
            const note = action.notes.find((item) => item.id === slide.id);
            return note ? { ...slide, notes: note.text } : slide;
          }),
        },
      };

    case 'startRegenerate':
      if (!canStart(state, 'regenerate')) return state;
      return { ...state, busy: 'regenerate', error: null };

    case 'slideRegenerated':
      if (!state.presentation) return { ...state, busy: null };
      {
        const before = state.presentation.slides.find((slide) => slide.id === action.slide.id);
        return {
          ...state,
          busy: null,
          lastEdit: before ? { slideId: before.id, before, after: action.slide } : null,
          presentation: {
            ...state.presentation,
            slides: state.presentation.slides.map((slide) =>
              slide.id === action.slide.id ? action.slide : slide,
            ),
          },
        };
      }

    case 'applySlideEdit': {
      if (!state.presentation) return state;
      const before = state.presentation.slides.find((slide) => slide.id === action.slide.id);
      if (!before) return state;
      return {
        ...state,
        lastEdit: { slideId: before.id, before, after: action.slide },
        presentation: {
          ...state.presentation,
          slides: state.presentation.slides.map((slide) =>
            slide.id === action.slide.id ? action.slide : slide,
          ),
        },
      };
    }

    case 'undoSlideEdit': {
      if (!state.presentation || !state.lastEdit) return state;
      const { slideId, before } = state.lastEdit;
      return {
        ...state,
        lastEdit: null,
        presentation: {
          ...state.presentation,
          slides: state.presentation.slides.map((slide) => (slide.id === slideId ? before : slide)),
        },
      };
    }

    case 'loadPresentation':
      return {
        ...initialState,
        step: 'editor',
        presentation: action.presentation,
        selectedSlideId: action.presentation.slides[0]?.id ?? null,
        projectId: action.projectId ?? null,
        speaker: action.speaker ?? null,
      };

    case 'setSpeaker':
      return { ...state, speaker: action.speaker };

    case 'setProjectId':
      return { ...state, projectId: action.projectId };

    case 'newSession':
      return initialState;

    case 'startExport':
      if (!canStart(state, 'export')) return state;
      return { ...state, busy: 'export', error: null, exportResult: null };

    case 'exportDone':
      return { ...state, busy: null, exportResult: action.result };

    case 'fail':
      return { ...state, busy: null, error: action.message };

    case 'clearError':
      return { ...state, error: null };

    default:
      return state;
  }
}

export function selectedSlide(state: DeckState): Slide | null {
  if (!state.presentation || !state.selectedSlideId) return null;
  return state.presentation.slides.find((s) => s.id === state.selectedSlideId) ?? null;
}
