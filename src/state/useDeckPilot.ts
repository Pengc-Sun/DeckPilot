import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { validateCreateRequest, type CreateRequest } from '../schemas/presentation';
import type { AnnaClient } from '../runtime/anna';
import { errorMessage } from '../services/errors';
import type { PresentationService } from '../services/types';
import type { ProjectStore } from '../workspace/store';
import type { SpeakerScript } from '../schemas/speaker';
import { initialState, reducer, selectedSlide, type DeckState } from './deck';

const DRAFT_KEY = 'deckpilot:draft';
const DRAFT_DEBOUNCE_MS = 800;

/** Draft persistence status, surfaced in the editor toolbar. */
export type SaveState = 'off' | 'idle' | 'saving' | 'saved' | 'error';

interface Draft {
  request: CreateRequest | null;
  outline: DeckState['outline'];
  presentation: DeckState['presentation'];
  step: DeckState['step'];
  selectedSlideId: string | null;
  speaker?: SpeakerScript | null;
  projectId?: string | null;
}

export function useDeckPilot(service: PresentationService, client: AnnaClient | null, store: ProjectStore) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const restored = useRef(false);

  useEffect(() => {
    if (!client || restored.current) return;
    restored.current = true;
    void (async () => {
      try {
        const draft = (await client.storageGet(DRAFT_KEY)) as Draft | null;
        if (!draft?.presentation && !draft?.outline?.length) return;
        dispatch({ type: 'outlineReady', outline: draft.outline ?? [], warnings: [] });
        if (draft.presentation) {
          dispatch({ type: 'slidesReady', presentation: draft.presentation, warnings: [] });
          if (draft.selectedSlideId) dispatch({ type: 'selectSlide', id: draft.selectedSlideId });
          if (draft.speaker) dispatch({ type: 'setSpeaker', speaker: draft.speaker });
          if (draft.projectId) dispatch({ type: 'setProjectId', projectId: draft.projectId });
        }
        setSaveState('saved');
      } catch {
        // A missing or unreadable draft must never block a fresh session.
      }
    })();
  }, [client]);

  const persistable = useMemo<Draft>(
    () => ({
      request: state.request,
      outline: state.outline,
      presentation: state.presentation,
      step: state.step,
      selectedSlideId: state.selectedSlideId,
      speaker: state.speaker,
      projectId: state.projectId,
    }),
    [state.request, state.outline, state.presentation, state.step, state.selectedSlideId, state.speaker, state.projectId],
  );

  useEffect(() => {
    if (!persistable.presentation) return;
    setSaveState('saving');
    const timer = setTimeout(() => {
      const projectId =
        persistable.projectId ?? `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const saves: Promise<unknown>[] = [
        store.save({
          id: projectId,
          presentation: persistable.presentation!,
          request: persistable.request,
          outline: persistable.outline,
          speaker: persistable.speaker ?? null,
        }),
      ];
      if (client && restored.current) saves.push(client.storageSet(DRAFT_KEY, { ...persistable, projectId }));
      void Promise.all(saves)
        .then(() => {
          if (!persistable.projectId) dispatch({ type: 'setProjectId', projectId });
          setSaveState('saved');
        })
        .catch(() => setSaveState('error'));
    }, DRAFT_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [client, persistable, store]);

  const submitCreate = useCallback(
    async (input: unknown) => {
      const validated = validateCreateRequest(input);
      if (!validated.ok) {
        dispatch({ type: 'fail', message: validated.issues.join('；') });
        return;
      }
      if (state.busy !== null) return;
      dispatch({ type: 'startOutline', request: validated.value });
      try {
        const outline = await service.generateOutline(validated.value);
        dispatch({ type: 'outlineReady', outline, warnings: [] });
      } catch (err) {
        dispatch({ type: 'fail', message: errorMessage(err) });
      }
    },
    [service, state.busy],
  );

  const confirmOutline = useCallback(async () => {
    if (!state.request || state.busy !== null) return;
    dispatch({ type: 'startSlides' });
    try {
      // The outline is editable (reorder / remove), so its length is the source
      // of truth for the page count handed to the model and the export validator.
      const outline = state.outline.map((item) => ({
        ...item,
        points: item.points.filter((point) => point.trim().length > 0),
      }));
      const request: CreateRequest = { ...state.request, slideCount: outline.length };
      const presentation = await service.generateSlides(request, outline);
      dispatch({ type: 'slidesReady', presentation, warnings: [] });
      if (client) void client.setTitle(presentation.title).catch(() => {});
    } catch (err) {
      dispatch({ type: 'fail', message: errorMessage(err) });
    }
  }, [service, state.request, state.outline, state.busy, client]);

  const regenerate = useCallback(
    async (instruction: string) => {
      const slide = selectedSlide(state);
      if (!state.presentation || !slide || state.busy !== null) return;
      dispatch({ type: 'startRegenerate' });
      try {
        const next = await service.regenerateSlide(state.presentation, slide.id, instruction);
        dispatch({ type: 'slideRegenerated', slide: next });
      } catch (err) {
        dispatch({ type: 'fail', message: errorMessage(err) });
      }
    },
    [service, state],
  );

  const exportPptx = useCallback(async () => {
    if (!state.presentation || state.busy !== null) return;
    dispatch({ type: 'startExport' });
    try {
      const result = await service.exportPptx(state.presentation);
      dispatch({ type: 'exportDone', result });
    } catch (err) {
      dispatch({ type: 'fail', message: errorMessage(err) });
    }
  }, [service, state.presentation, state.busy]);

  return { state, dispatch, submitCreate, confirmOutline, regenerate, exportPptx, saveState };
}
