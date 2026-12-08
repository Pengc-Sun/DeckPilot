import { AppError } from '../services/errors';

const SDK_URL = '/static/anna-apps/_sdk/latest/index.js';

export interface LlmReply {
  text: string;
  stopReason: string;
  model?: string;
  usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
  quotaConsumed?: number;
}

export interface ToolInfo {
  tool_id: string;
  plugin_name?: string;
  tool_name?: string;
  description?: string;
  input_schema?: unknown;
}

export interface AnnaClient {
  readonly appInfo: { id: number; slug?: string; name?: string } | null;
  readonly viewMeta: { name: string; title: string } | null;
  llmComplete(args: { messages: unknown[]; maxTokens?: number }): Promise<LlmReply>;
  toolsList(): Promise<ToolInfo[]>;
  toolsInvoke(args: { tool_id: string; method?: string; args: Record<string, unknown>; timeoutMs?: number }): Promise<unknown>;
  uploadInline(args: { bytes_b64: string; mime: string; filename?: string }): Promise<{ file_ref: string; url: string }>;
  storageGet(key: string): Promise<unknown>;
  storageSet(key: string, value: unknown): Promise<void>;
  setTitle(title: string): Promise<void>;
  on(event: string, handler: (payload: unknown) => void): () => void;
}

interface RpcEnvelope {
  ok?: boolean;
  result?: unknown;
  error?: { code?: string; message?: string; details?: unknown };
}

function unwrap(raw: unknown): unknown {
  const env = raw as RpcEnvelope | null;
  if (env && typeof env === 'object' && 'ok' in env) {
    if (env.ok === false) {
      throw Object.assign(new Error(env.error?.message ?? 'RPC 调用失败'), {
        code: env.error?.code ?? 'internal_error',
        details: env.error?.details,
      });
    }
    return env.result;
  }
  return raw;
}

/** `tools.invoke` may return `{ result }` from the dispatcher wrapping the plugin payload. */
function unwrapToolResult(raw: unknown): unknown {
  const value = unwrap(raw);
  if (value && typeof value === 'object' && 'result' in (value as Record<string, unknown>)) {
    const inner = (value as { result: unknown }).result;
    if (inner && typeof inner === 'object') return inner;
  }
  return value;
}

function toLlmReply(raw: unknown): LlmReply {
  const value = unwrap(raw) as {
    content?: { text?: string } | string;
    text?: string;
    stopReason?: string;
    model?: string;
    usage?: LlmReply['usage'];
    _meta?: { quotaConsumed?: number };
  } | null;

  if (!value || typeof value !== 'object') {
    throw new AppError('AI_UNAVAILABLE', '模型返回结构异常');
  }

  const text =
    typeof value.content === 'string'
      ? value.content
      : typeof value.content?.text === 'string'
        ? value.content.text
        : typeof value.text === 'string'
          ? value.text
          : '';

  if (!text) throw new AppError('INVALID_OUTPUT', '模型未返回文本内容');

  return {
    text,
    stopReason: value.stopReason ?? 'endTurn',
    model: value.model,
    usage: value.usage,
    quotaConsumed: value._meta?.quotaConsumed,
  };
}

export interface UploadInlineArgs {
  bytes_b64: string;
  mime: string;
  filename?: string;
}

/**
 * Host-level `upload.inline` payload. The host expects snake_case field names and
 * only whitelists `user_artifact` for app-produced files — both verified against
 * the live dispatcher (`UPLOAD_PURPOSE_REJECTED` for `export`).
 */
export function uploadInlinePayload(args: UploadInlineArgs) {
  return {
    filename: args.filename ?? 'deckpilot.pptx',
    mime_type: args.mime,
    content_b64: args.bytes_b64,
    purpose: 'user_artifact',
  };
}

export async function connectAnna(): Promise<AnnaClient | null> {
  let mod: { AnnaAppRuntime?: { connect: () => Promise<Record<string, unknown>> } };
  try {
    mod = await import(/* @vite-ignore */ SDK_URL);
  } catch {
    return null;
  }
  if (!mod?.AnnaAppRuntime?.connect) return null;

  let anna: Record<string, unknown>;
  try {
    anna = await mod.AnnaAppRuntime.connect();
  } catch {
    return null;
  }

  const ns = (name: string) => anna[name] as Record<string, (...args: unknown[]) => Promise<unknown>> | undefined;

  return {
    appInfo: (anna.app as AnnaClient['appInfo']) ?? null,
    viewMeta: (anna.viewMeta as AnnaClient['viewMeta']) ?? null,

    async llmComplete(args) {
      const llm = ns('llm');
      if (!llm?.complete) throw new AppError('AI_UNAVAILABLE', '当前宿主不支持 llm.complete');
      return toLlmReply(await llm.complete(args));
    },

    async toolsList() {
      const tools = ns('tools');
      if (!tools?.list) return [];
      const value = unwrap(await tools.list()) as { tools?: ToolInfo[] };
      return Array.isArray(value?.tools) ? value.tools : [];
    },

    async toolsInvoke(args) {
      const tools = ns('tools');
      if (!tools?.invoke) throw new AppError('TOOL_UNAVAILABLE', '当前宿主不支持 tools.invoke');
      return unwrapToolResult(await tools.invoke(args));
    },

    async uploadInline(args) {
      const upload = ns('upload');
      if (!upload?.inline) throw new AppError('EXPORT_FAILED', '当前宿主不支持 upload.inline');
      // Host-level contract is {filename, mime_type, content_b64, purpose}; only
      // `user_artifact` is whitelisted for app-produced files (docs/tools/executa-host-upload).
      return unwrap(await upload.inline(uploadInlinePayload(args))) as { file_ref: string; url: string };
    },

    async storageGet(key) {
      const storage = ns('storage');
      if (!storage?.get) return undefined;
      const value = unwrap(await storage.get({ key })) as { value?: unknown };
      return value?.value;
    },

    async storageSet(key, value) {
      const storage = ns('storage');
      if (!storage?.set) return;
      await storage.set({ key, value });
    },

    async setTitle(title) {
      const win = ns('window');
      if (!win?.set_title) return;
      await win.set_title({ title });
    },

    on(event, handler) {
      const subscribe = anna.on as ((e: string, h: (p: unknown) => void) => () => void) | undefined;
      if (!subscribe) return () => {};
      return subscribe.call(anna, event, handler);
    },
  };
}
