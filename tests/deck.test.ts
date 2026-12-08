import { describe, expect, it } from 'vitest';
import { initialState, moveItem, reducer, selectedSlide, type DeckState } from '../src/state/deck';
import { SAMPLE_ZH_6 } from '../src/mocks/samples';

const request = {
  topic: '新能源汽车市场季度复盘',
  slideCount: 6,
  language: 'zh-CN' as const,
  audience: '管理层',
  theme: 'business' as const,
};

const outline = SAMPLE_ZH_6.slides.map((s) => ({ id: s.id, title: s.title, points: s.bullets }));

function editorState(): DeckState {
  return reducer(
    reducer(
      reducer(reducer(initialState, { type: 'startOutline', request }), {
        type: 'outlineReady',
        outline,
        warnings: [],
      }),
      { type: 'startSlides' },
    ),
    { type: 'slidesReady', presentation: SAMPLE_ZH_6, warnings: [] },
  );
}

describe('moveItem', () => {
  it('moves an item within bounds', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
  });

  it('is a no-op at the edges and for unknown indexes', () => {
    const items = ['a', 'b', 'c'];
    expect(moveItem(items, 0, -1)).toBe(items);
    expect(moveItem(items, 2, 1)).toBe(items);
    expect(moveItem(items, -1, 1)).toBe(items);
  });
});

describe('reducer', () => {
  it('walks create → outline → editor', () => {
    const started = reducer(initialState, { type: 'startOutline', request });
    expect(started.busy).toBe('outline');
    const outlined = reducer(started, { type: 'outlineReady', outline, warnings: ['w'] });
    expect(outlined.step).toBe('outline');
    expect(outlined.busy).toBeNull();
    expect(outlined.warnings).toEqual(['w']);
    const editor = editorState();
    expect(editor.step).toBe('editor');
    expect(editor.selectedSlideId).toBe('s1');
  });

  it('blocks a second submit while a job is running', () => {
    const busy = reducer(initialState, { type: 'startOutline', request });
    expect(reducer(busy, { type: 'startOutline', request })).toBe(busy);
    expect(reducer(busy, { type: 'startSlides' })).toBe(busy);
    expect(reducer(busy, { type: 'startExport' })).toBe(busy);
    expect(reducer(busy, { type: 'startRegenerate' })).toBe(busy);
    expect(reducer(busy, { type: 'backToCreate' })).toBe(busy);
  });

  it('clears busy and records the message on failure', () => {
    const busy = reducer(initialState, { type: 'startOutline', request });
    const failed = reducer(busy, { type: 'fail', message: '模型不可用' });
    expect(failed.busy).toBeNull();
    expect(failed.error).toBe('模型不可用');
    expect(reducer(failed, { type: 'clearError' }).error).toBeNull();
  });

  it('edits and reorders outline items without touching the others', () => {
    const outlined = reducer(reducer(initialState, { type: 'startOutline', request }), {
      type: 'outlineReady',
      outline,
      warnings: [],
    });
    const edited = reducer(outlined, { type: 'updateOutlineItem', id: 's2', patch: { title: '新标题' } });
    expect(edited.outline.find((i) => i.id === 's2')?.title).toBe('新标题');
    expect(edited.outline.length).toBe(outline.length);

    const moved = reducer(edited, { type: 'moveOutlineItem', id: 's2', direction: 1 });
    expect(moved.outline.map((i) => i.id)).toEqual(['s1', 's3', 's2', 's4', 's5', 's6']);
  });

  it('removes an outline item but never below the minimum page count', () => {
    const outlined = reducer(reducer(initialState, { type: 'startOutline', request }), {
      type: 'outlineReady',
      outline,
      warnings: [],
    });
    const removed = reducer(outlined, { type: 'removeOutlineItem', id: 's3' });
    expect(removed.outline.map((i) => i.id)).toEqual(['s1', 's2', 's4', 's5', 's6']);

    const four = { ...outlined, outline: outlined.outline.slice(0, 4) };
    expect(reducer(four, { type: 'removeOutlineItem', id: 's1' })).toBe(four);
  });

  it('updates a single slide and swaps the theme', () => {
    const editor = editorState();
    const updated = reducer(editor, { type: 'updateSlide', id: 's2', patch: { title: '改过的标题' } });
    expect(updated.presentation?.slides.find((s) => s.id === 's2')?.title).toBe('改过的标题');
    expect(updated.presentation?.slides.find((s) => s.id === 's3')?.title).toBe('核心问题');
    expect(reducer(updated, { type: 'setTheme', theme: 'minimal' }).presentation?.theme).toBe('minimal');
  });

  it('replaces a regenerated slide and keeps the page count', () => {
    const editor = editorState();
    const busy = reducer(editor, { type: 'startRegenerate' });
    expect(busy.busy).toBe('regenerate');
    const done = reducer(busy, {
      type: 'slideRegenerated',
      slide: { ...SAMPLE_ZH_6.slides[1], bullets: ['重写后的要点'] },
    });
    expect(done.busy).toBeNull();
    expect(done.presentation?.slides.length).toBe(6);
    expect(done.presentation?.slides[1].bullets).toEqual(['重写后的要点']);
  });

  it('records the export result and resets it on the next export', () => {
    const editor = editorState();
    const busy = reducer(editor, { type: 'startExport' });
    const done = reducer(busy, {
      type: 'exportDone',
      result: { fileName: 'a.pptx', url: 'blob:x', source: 'local' },
    });
    expect(done.busy).toBeNull();
    expect(done.exportResult?.source).toBe('local');
    expect(reducer(done, { type: 'startExport' }).exportResult).toBeNull();
  });
});

describe('selectedSlide', () => {
  it('returns the selected slide or null', () => {
    const editor = editorState();
    expect(selectedSlide(editor)?.id).toBe('s1');
    expect(selectedSlide({ ...editor, selectedSlideId: 's5' })?.title).toBe('实施路径');
    expect(selectedSlide({ ...editor, selectedSlideId: 'missing' })).toBeNull();
    expect(selectedSlide(initialState)).toBeNull();
  });
});
