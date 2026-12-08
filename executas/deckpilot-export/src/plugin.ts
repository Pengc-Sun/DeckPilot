/**
 * DeckPilot export Executa — stdio JSON-RPC (protocol v2).
 *
 * One tool, `build_pptx`: it renders the final edited Presentation JSON with the
 * same layout code the in-app preview uses, so preview and export cannot drift.
 * It declares no host capabilities and never calls a model, so invoking it costs
 * no quota.
 */

import { createInterface } from 'node:readline';
import process from 'node:process';
import MANIFEST from '../manifest.json';
import { buildPptx, sanitizeFileName } from '../../../src/export/localPptx';
import { MAX_SLIDES, validatePresentation } from '../../../src/schemas/presentation';

const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

/** `tools.invoke` results travel over NATS (~4 MiB); stay well below that. */
const MAX_RESULT_B64_CHARS = 3 * 1024 * 1024;

interface Envelope {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: { tool?: unknown; arguments?: Record<string, unknown> };
}

function write(envelope: unknown): void {
  process.stdout.write(`${JSON.stringify(envelope)}\n`);
}

function fileNameFor(requested: unknown, title: string): string {
  const base = typeof requested === 'string' ? requested.trim().replace(/\.pptx$/i, '') : '';
  return sanitizeFileName(base || title);
}

async function buildPptxTool(args: Record<string, unknown>) {
  const raw = args.presentation as { slides?: unknown } | undefined;
  const slideCount = Array.isArray(raw?.slides) ? raw.slides.length : 0;
  if (slideCount < 1 || slideCount > MAX_SLIDES) {
    return { success: false, error: `presentation.slides 必须是 1–${MAX_SLIDES} 页的数组` };
  }

  const validated = validatePresentation(raw, slideCount);
  if (!validated.ok) {
    return { success: false, error: `presentation 校验失败：${validated.issues.join('；')}` };
  }

  const bytes = await buildPptx(validated.value);
  const pptxB64 = Buffer.from(bytes).toString('base64');
  if (pptxB64.length > MAX_RESULT_B64_CHARS) {
    return { success: false, error: `生成的 PPTX 过大（${bytes.byteLength} 字节），超出工具结果上限` };
  }

  return {
    success: true,
    data: {
      file_name: fileNameFor(args.file_name, validated.value.title),
      mime: PPTX_MIME,
      slide_count: validated.value.slides.length,
      byte_size: bytes.byteLength,
      pptx_b64: pptxB64,
    },
  };
}

async function invoke(tool: unknown, args: Record<string, unknown>) {
  if (tool !== 'build_pptx') return { success: false, error: `unknown tool: ${String(tool)}` };
  try {
    return await buildPptxTool(args);
  } catch (err) {
    return { success: false, error: `导出失败：${(err as Error).message}` };
  }
}

async function dispatch(envelope: Envelope): Promise<void> {
  const { method, id, params } = envelope;
  try {
    let result: unknown;
    if (method === 'initialize') {
      result = {
        protocolVersion: '2.0',
        server_info: { name: MANIFEST.display_name, version: MANIFEST.version },
        capabilities: {},
      };
    } else if (method === 'describe') {
      result = MANIFEST;
    } else if (method === 'health') {
      result = { status: 'ready' };
    } else if (method === 'invoke') {
      result = await invoke(params?.tool, params?.arguments ?? {});
    } else {
      throw Object.assign(new Error(`unknown rpc: ${String(method)}`), { code: -32601 });
    }
    write({ jsonrpc: '2.0', id, result });
  } catch (err) {
    const e = err as Error & { code?: number };
    write({ jsonrpc: '2.0', id, error: { code: e.code ?? -32000, message: e.message } });
  }
}

createInterface({ input: process.stdin }).on('line', (raw) => {
  const line = raw.trim();
  if (!line) return;
  let envelope: Envelope;
  try {
    envelope = JSON.parse(line) as Envelope;
  } catch (err) {
    process.stderr.write(`bad json: ${(err as Error).message}\n`);
    return;
  }
  if (envelope.method) void dispatch(envelope);
});
