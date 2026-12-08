import type { AnnaClient } from '../runtime/anna';
import type { CreateRequest, Language, OutlineItem, Presentation, Theme } from '../schemas/presentation';
import type { SpeakerScript } from '../schemas/speaker';

export interface ProjectRecord {
  schemaVersion: 1;
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  request: CreateRequest | null;
  outline: OutlineItem[];
  presentation: Presentation;
  speaker: SpeakerScript | null;
}

export interface ProjectSummary {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  slideCount: number;
  theme: Theme;
  language: Language;
  hasSpeaker: boolean;
}

export interface StorageBackend {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

export interface SaveProjectInput {
  id: string;
  presentation: Presentation;
  request: CreateRequest | null;
  outline: OutlineItem[];
  speaker: SpeakerScript | null;
}

export interface ProjectStore {
  list(): Promise<ProjectSummary[]>;
  load(id: string): Promise<ProjectRecord | null>;
  save(input: SaveProjectInput): Promise<ProjectSummary>;
  remove(id: string): Promise<void>;
  rename(id: string, title: string): Promise<void>;
  duplicate(id: string): Promise<ProjectSummary | null>;
}

const INDEX_KEY = 'deckpilot:projects';
const PROJECT_PREFIX = 'deckpilot:project:';
const MAX_PROJECTS = 20;

export function memoryBackend(initial?: Map<string, unknown>): StorageBackend & { map: Map<string, unknown> } {
  const map = initial ?? new Map<string, unknown>();
  return {
    map,
    async get(key) {
      return map.get(key) ?? null;
    },
    async set(key, value) {
      map.set(key, value);
    },
  };
}

export function browserBackend(): StorageBackend {
  return {
    async get(key) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    async set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Quota or privacy mode: surface via the caller's save state.
        throw new Error('本地存储不可用');
      }
    },
  };
}

export function annaBackend(client: AnnaClient): StorageBackend {
  return {
    get: (key) => client.storageGet(key),
    set: (key, value) => client.storageSet(key, value),
  };
}

function summaryOf(record: ProjectRecord): ProjectSummary {
  return {
    id: record.id,
    title: record.title || record.presentation.title,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    slideCount: record.presentation.slides.length,
    theme: record.presentation.theme,
    language: record.presentation.language,
    hasSpeaker: Boolean(record.speaker?.entries.length),
  };
}

/** Legacy or partial index entries are normalised instead of crashing the list. */
function normalizeSummary(raw: unknown): ProjectSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.id !== 'string' || !value.id) return null;
  const title = typeof value.title === 'string' && value.title ? value.title : '未命名项目';
  const updatedAt = typeof value.updatedAt === 'number' ? value.updatedAt : Date.now();
  return {
    id: value.id,
    title,
    createdAt: typeof value.createdAt === 'number' ? value.createdAt : updatedAt,
    updatedAt,
    slideCount: typeof value.slideCount === 'number' ? value.slideCount : 0,
    theme: (value.theme as Theme) ?? 'business',
    language: (value.language as Language) ?? 'zh-CN',
    hasSpeaker: Boolean(value.hasSpeaker),
  };
}

export function createProjectStore(backend: StorageBackend, now: () => number = Date.now): ProjectStore {
  async function readIndex(): Promise<ProjectSummary[]> {
    const raw = await backend.get(INDEX_KEY);
    if (!Array.isArray(raw)) return [];
    return raw
      .map(normalizeSummary)
      .filter((item): item is ProjectSummary => Boolean(item))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async function writeIndex(items: ProjectSummary[]): Promise<void> {
    await backend.set(INDEX_KEY, items.slice(0, MAX_PROJECTS));
  }

  return {
    async list() {
      return readIndex();
    },

    async load(id) {
      const raw = await backend.get(PROJECT_PREFIX + id);
      if (!raw || typeof raw !== 'object') return null;
      const value = raw as Partial<ProjectRecord>;
      if (!value.presentation || !Array.isArray(value.presentation.slides)) return null;
      return {
        schemaVersion: 1,
        id,
        title: typeof value.title === 'string' && value.title ? value.title : value.presentation.title,
        createdAt: typeof value.createdAt === 'number' ? value.createdAt : now(),
        updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : now(),
        request: value.request ?? null,
        outline: Array.isArray(value.outline) ? value.outline : [],
        presentation: value.presentation,
        speaker: value.speaker ?? null,
      };
    },

    async save(input) {
      const index = await readIndex();
      const previous = index.find((item) => item.id === input.id);
      const timestamp = now();
      const record: ProjectRecord = {
        schemaVersion: 1,
        id: input.id,
        title: input.presentation.title,
        createdAt: previous?.createdAt ?? timestamp,
        updatedAt: timestamp,
        request: input.request,
        outline: input.outline,
        presentation: input.presentation,
        speaker: input.speaker,
      };
      await backend.set(PROJECT_PREFIX + input.id, record);
      const next = [summaryOf(record), ...index.filter((item) => item.id !== input.id)];
      await writeIndex(next);
      return summaryOf(record);
    },

    async remove(id) {
      const index = await readIndex();
      await writeIndex(index.filter((item) => item.id !== id));
      await backend.set(PROJECT_PREFIX + id, null);
    },

    async rename(id, title) {
      const clean = title.trim();
      if (!clean) return;
      const record = await this.load(id);
      if (!record) return;
      await backend.set(PROJECT_PREFIX + id, { ...record, title: clean, updatedAt: now() });
      const index = await readIndex();
      await writeIndex(
        index.map((item) => (item.id === id ? { ...item, title: clean, updatedAt: now() } : item)),
      );
    },

    async duplicate(id) {
      const record = await this.load(id);
      if (!record) return null;
      const timestamp = now();
      const copy: SaveProjectInput = {
        id: `p-${timestamp.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        presentation: {
          ...record.presentation,
          title: `${record.presentation.title} (副本)`,
        },
        request: record.request,
        outline: record.outline,
        speaker: record.speaker,
      };
      return this.save(copy);
    },
  };
}
