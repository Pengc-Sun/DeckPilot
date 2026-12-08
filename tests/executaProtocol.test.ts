import { execFileSync, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SAMPLE_EN_4, SAMPLE_ZH_6 } from '../src/mocks/samples';
import type { Presentation } from '../src/schemas/presentation';
import executaManifest from '../executas/deckpilot-export/manifest.json';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const pluginPath = join(root, 'executas', 'deckpilot-export', 'dist', 'plugin.cjs');

interface Envelope {
  id?: string;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
}

let child: ChildProcessWithoutNullStreams;
const responses = new Map<string, Envelope>();
let pending = '';
let stderr = '';

function rpc(id: string, method: string, params?: unknown): Promise<Envelope> {
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  const deadline = Date.now() + 30_000;
  return new Promise((resolvePromise, rejectPromise) => {
    const timer = setInterval(() => {
      const envelope = responses.get(id);
      if (envelope) {
        clearInterval(timer);
        resolvePromise(envelope);
      } else if (Date.now() > deadline) {
        clearInterval(timer);
        rejectPromise(new Error(`timeout waiting for ${id}; stderr=${stderr}`));
      }
    }, 20);
  });
}

async function buildPptx(presentation: unknown, fileName?: string) {
  const envelope = await rpc('invoke', 'invoke', {
    tool: 'build_pptx',
    arguments: { presentation, ...(fileName ? { file_name: fileName } : {}) },
  });
  return envelope.result as {
    success: boolean;
    error?: string;
    data?: { file_name: string; slide_count: number; byte_size: number; pptx_b64: string; mime: string };
  };
}

async function slideXml(bytes: Uint8Array): Promise<string[]> {
  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort();
  return Promise.all(names.map((name) => zip.file(name)!.async('string')));
}

beforeAll(() => {
  execFileSync('node', ['scripts/build-executa.mjs', '--bundle-only'], { cwd: root, stdio: 'pipe' });
  child = spawn(process.execPath, [pluginPath], { stdio: ['pipe', 'pipe', 'pipe'] });
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk: string) => {
    pending += chunk;
    let index = pending.indexOf('\n');
    while (index >= 0) {
      const line = pending.slice(0, index).trim();
      pending = pending.slice(index + 1);
      if (line) {
        const envelope = JSON.parse(line) as Envelope;
        if (envelope.id != null) responses.set(String(envelope.id), envelope);
      }
      index = pending.indexOf('\n');
    }
  });
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk: string) => {
    stderr += chunk;
  });
});

afterAll(() => {
  child?.stdin.end();
  child?.kill();
});

describe('deckpilot-export executa protocol', () => {
  it('completes the v2 initialize handshake without declaring host capabilities', async () => {
    const { result } = await rpc('init', 'initialize', {});
    expect(result?.protocolVersion).toBe('2.0');
    expect(result?.server_info).toEqual({
      name: executaManifest.display_name,
      version: executaManifest.version,
    });
    expect(result?.capabilities).toEqual({});
  });

  it('describes exactly one tool with its parameters', async () => {
    const { result } = await rpc('describe', 'describe', {});
    expect(result?.display_name).toBe('deckpilot-export');
    expect(result?.host_capabilities).toEqual([]);
    const tools = result?.tools as { name: string; parameters: { name: string; required?: boolean }[] }[];
    expect(tools.map((t) => t.name)).toEqual(['build_pptx']);
    expect(tools[0].parameters.map((p) => p.name)).toEqual(['presentation', 'file_name']);
    expect(tools[0].parameters[0].required).toBe(true);
  });

  it('reports health as ready', async () => {
    const { result } = await rpc('health', 'health', {});
    expect(result).toEqual({ status: 'ready' });
  });

  it('builds an editable 6-slide PPTX from the Chinese sample', async () => {
    const result = await buildPptx(SAMPLE_ZH_6);
    expect(result.success).toBe(true);
    expect(result.data?.slide_count).toBe(6);
    expect(result.data?.mime).toBe(
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    );
    expect(result.data?.file_name).toBe('新能源汽车市场季度复盘.pptx');

    const bytes = Buffer.from(result.data!.pptx_b64, 'base64');
    expect(bytes.byteLength).toBe(result.data!.byte_size);

    const xml = await slideXml(bytes);
    expect(xml).toHaveLength(6);
    for (const page of xml) {
      expect(page).toContain('<p:sp>');
      expect(page).not.toContain('<p:pic>');
    }
    const all = xml.join('\n');
    for (const slide of SAMPLE_ZH_6.slides) {
      expect(all).toContain(slide.title);
      for (const bullet of slide.bullets) expect(all).toContain(bullet);
    }
  });

  it('exports the final edited content, not the original request', async () => {
    const edited: Presentation = {
      ...SAMPLE_EN_4,
      slides: SAMPLE_EN_4.slides.map((slide, index) =>
        index === 1 ? { ...slide, title: 'Edited by the user', bullets: ['user edit 1', 'user edit 2'] } : slide,
      ),
    };
    const result = await buildPptx(edited);
    expect(result.success).toBe(true);

    const xml = await slideXml(Buffer.from(result.data!.pptx_b64, 'base64'));
    const all = xml.join('\n');
    expect(all).toContain('Edited by the user');
    expect(all).toContain('user edit 1');
    expect(all).not.toContain('Sales mix shifted toward SUVs');
  });

  it('honours and sanitises the requested file name', async () => {
    const result = await buildPptx(SAMPLE_EN_4, '../../etc/passwd.pptx');
    expect(result.success).toBe(true);
    expect(result.data?.file_name).toBe('..-..-etc-passwd.pptx');
  });

  it('rejects a presentation without slides', async () => {
    const result = await buildPptx({ schemaVersion: 1, title: 'x', language: 'en', theme: 'business' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('slides');
  });

  it('rejects a presentation whose last page is not a summary', async () => {
    const broken: Presentation = {
      ...SAMPLE_EN_4,
      slides: SAMPLE_EN_4.slides.map((slide, index) =>
        index === SAMPLE_EN_4.slides.length - 1 ? { ...slide, layout: 'bullets' } : slide,
      ),
    };
    const result = await buildPptx(broken);
    expect(result.success).toBe(false);
    expect(result.error).toContain('summary');
  });

  it('rejects an unknown tool through the dispatch envelope', async () => {
    const { result } = await rpc('unknown-tool', 'invoke', { tool: 'nope', arguments: {} });
    expect(result).toEqual({ success: false, error: 'unknown tool: nope' });
  });

  it('answers an unknown rpc method with a JSON-RPC error', async () => {
    const envelope = await rpc('unknown-rpc', 'shutdown', {});
    expect(envelope.error?.code).toBe(-32601);
    expect(envelope.error?.message).toContain('unknown rpc');
  });
});
