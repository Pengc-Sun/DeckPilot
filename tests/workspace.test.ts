import { describe, expect, it } from 'vitest';
import { createProjectStore, memoryBackend, type SaveProjectInput } from '../src/workspace/store';
import { SAMPLE_ZH_6, SAMPLE_EN_4 } from '../src/mocks/samples';

function input(id: string, presentation = SAMPLE_ZH_6): SaveProjectInput {
  return {
    id,
    presentation,
    request: {
      topic: presentation.title,
      slideCount: presentation.slides.length,
      language: presentation.language,
      audience: '管理层',
      theme: presentation.theme,
    },
    outline: presentation.slides.map((slide) => ({ id: slide.id, title: slide.title, points: slide.bullets })),
    speaker: null,
  };
}

describe('project store', () => {
  it('saves, lists and loads a project', async () => {
    let clock = 1000;
    const store = createProjectStore(memoryBackend(), () => clock);
    await store.save(input('p1'));
    const list = await store.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 'p1', title: SAMPLE_ZH_6.title, slideCount: 6, theme: 'business' });

    clock = 2000;
    const loaded = await store.load('p1');
    expect(loaded?.presentation.slides).toHaveLength(6);
    expect(loaded?.createdAt).toBe(1000);
    expect(loaded?.updatedAt).toBe(1000);
    expect(loaded?.speaker).toBeNull();
  });

  it('orders by updatedAt and updates the same project in place', async () => {
    let clock = 1000;
    const store = createProjectStore(memoryBackend(), () => clock);
    await store.save(input('a'));
    clock = 2000;
    await store.save(input('b', SAMPLE_EN_4));
    clock = 3000;
    await store.save(input('a'));

    const list = await store.list();
    expect(list.map((item) => item.id)).toEqual(['a', 'b']);
    expect(list[0].createdAt).toBe(1000);
    expect(list[0].updatedAt).toBe(3000);
  });

  it('renames, duplicates and removes projects', async () => {
    let clock = 5000;
    const store = createProjectStore(memoryBackend(), () => clock);
    await store.save(input('p1'));

    await store.rename('p1', '  季度汇报  ');
    expect((await store.list())[0].title).toBe('季度汇报');

    const copy = await store.duplicate('p1');
    expect(copy?.title).toContain('副本');
    expect((await store.list())).toHaveLength(2);

    await store.remove('p1');
    const list = await store.list();
    expect(list).toHaveLength(1);
    expect(await store.load('p1')).toBeNull();
  });

  it('caps history at 20 projects', async () => {
    let clock = 0;
    const store = createProjectStore(memoryBackend(), () => (clock += 1));
    for (let index = 0; index < 25; index += 1) await store.save(input(`p${index}`));
    expect(await store.list()).toHaveLength(20);
  });

  it('tolerates legacy index entries', async () => {
    const backend = memoryBackend(
      new Map<string, unknown>([
        ['deckpilot:projects', [{ id: 'legacy' }, { title: 'no id' }, null]],
      ]),
    );
    const store = createProjectStore(backend, () => 1);
    const list = await store.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 'legacy', title: '未命名项目', slideCount: 0 });
  });

  it('returns null for a missing project', async () => {
    const store = createProjectStore(memoryBackend());
    expect(await store.load('missing')).toBeNull();
  });
});
