import type {
  CreateRequest,
  OutlineItem,
  Presentation,
  Slide,
  Theme,
} from '../schemas/presentation';
import { MIN_SLIDES } from '../schemas/presentation';
import type { ExportResult } from '../services/types';

export type Step = 'create' | 'outline' | 'editor';
export type Busy = null | 'outline' | 'slides' | 'regenerate' | 'export';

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
  | { type: 'startRegenerate' }
  | { type: 'slideRegenerated'; slide: Slide }
  | { type: 'startExport' }
  | { type: 'exportDone'; result: ExportResult }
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
      return { ...state, busy: 'slides', error: null, warnings: [] };

    case 'slidesReady':
      return {
        ...state,
        step: 'editor',
        presentation: action.presentation,
        selectedSlideId: action.presentation.slides[0]?.id ?? null,
        busy: null,
        error: null,
        warnings: action.warnings,
      };

    case 'selectSlide':
      return { ...state, selectedSlideId: action.id };

    case 'updateSlide':
      if (!state.presentation) return state;
      return {
        ...state,
        presentation: {
          ...state.presentation,
          slides: state.presentation.slides.map((slide) =>
            slide.id === action.id ? { ...slide, ...action.patch } : slide,
          ),
        },
      };

    case 'setTheme':
      if (!state.presentation) return state;
      return { ...state, presentation: { ...state.presentation, theme: action.theme } };

    case 'startRegenerate':
      if (!canStart(state, 'regenerate')) return state;
      return { ...state, busy: 'regenerate', error: null };

    case 'slideRegenerated':
      if (!state.presentation) return { ...state, busy: null };
      return {
        ...state,
        busy: null,
        presentation: {
          ...state.presentation,
          slides: state.presentation.slides.map((slide) =>
            slide.id === action.slide.id ? action.slide : slide,
          ),
        },
      };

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
