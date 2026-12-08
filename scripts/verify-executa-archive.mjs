#!/usr/bin/env node
/**
 * End-to-end check of a built Executa archive: extract it, launch it through a
 * symlink the way the Agent's `~/.anna/executa/bin/<name>` shim does, and drive
 * the real stdio protocol (initialize → describe → health → invoke build_pptx).
 *
 *   node scripts/verify-executa-archive.mjs <archive.tar.gz> [--no-executa-home]
 */

import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
const archive = args.find((a) => !a.startsWith('--'));
if (!archive) throw new Error('usage: verify-executa-archive.mjs <archive.tar.gz> [--no-executa-home]');
const useExecutaHome = !args.includes('--no-executa-home');

const config = JSON.parse(readFileSync(join(root, 'executas/deckpilot-export/executa.json'), 'utf8'));
const entrypoint = `bin/${config.distribution.executable_name}`;

const work = mkdtempSync(join(tmpdir(), 'deckpilot-executa-'));
const home = join(work, 'current');
mkdirSync(home, { recursive: true });
execFileSync('tar', ['-xzf', resolve(archive), '-C', home]);

const shimDir = join(work, 'bin');
mkdirSync(shimDir, { recursive: true });
const shim = join(shimDir, config.distribution.executable_name);
symlinkSync(join(home, entrypoint), shim);

const PRESENTATION = {
  schemaVersion: 1,
  title: 'Archive smoke test',
  language: 'en',
  theme: 'business',
  slides: [
    { id: 's1', title: 'Archive smoke test', layout: 'cover', subtitle: 'launcher check', bullets: [] },
    { id: 's2', title: 'Body', layout: 'bullets', bullets: ['first point', 'second point'] },
    { id: 's3', title: 'Summary', layout: 'summary', bullets: ['done'] },
  ],
};

const child = spawn(shim, [], {
  env: useExecutaHome ? { ...process.env, EXECUTA_HOME: home } : { ...process.env, EXECUTA_HOME: '' },
  stdio: ['pipe', 'pipe', 'pipe'],
});

const responses = new Map();
let buffer = '';
child.stdout.setEncoding('utf8');
child.stdout.on('data', (chunk) => {
  buffer += chunk;
  let index = buffer.indexOf('\n');
  while (index >= 0) {
    const line = buffer.slice(0, index).trim();
    buffer = buffer.slice(index + 1);
    if (line) {
      const envelope = JSON.parse(line);
      responses.set(envelope.id, envelope);
    }
    index = buffer.indexOf('\n');
  }
});
let stderr = '';
child.stderr.setEncoding('utf8');
child.stderr.on('data', (chunk) => {
  stderr += chunk;
});

function request(id, method, params) {
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
}

function waitFor(id, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolvePromise, rejectPromise) => {
    const timer = setInterval(() => {
      if (responses.has(id)) {
        clearInterval(timer);
        resolvePromise(responses.get(id));
      } else if (Date.now() > deadline) {
        clearInterval(timer);
        rejectPromise(new Error(`timeout waiting for ${id}; stderr=${stderr}`));
      }
    }, 25);
  });
}

request('init', 'initialize', {});
request('describe', 'describe', {});
request('health', 'health', {});
request('invoke', 'invoke', { tool: 'build_pptx', arguments: { presentation: PRESENTATION } });
request('bad', 'invoke', { tool: 'nope', arguments: {} });

const init = await waitFor('init');
const describe = await waitFor('describe');
const health = await waitFor('health');
const invoked = await waitFor('invoke');
const bad = await waitFor('bad');
child.stdin.end();

const data = invoked.result?.data ?? {};
const bytes = data.pptx_b64 ? Buffer.from(data.pptx_b64, 'base64') : Buffer.alloc(0);
const zipMagic = bytes.subarray(0, 2).toString('utf8');

const report = {
  archive: resolve(archive).replace(`${root}/`, ''),
  launcher: useExecutaHome ? 'EXECUTA_HOME set' : 'symlink resolution only',
  initialize: init.result,
  describe_tools: describe.result?.tools?.map((t) => t.name),
  health: health.result,
  invoke_success: invoked.result?.success,
  file_name: data.file_name,
  slide_count: data.slide_count,
  byte_size: data.byte_size,
  decoded_bytes: bytes.byteLength,
  zip_magic: zipMagic,
  unknown_tool: bad.result,
  stderr: stderr.trim(),
};

console.log(JSON.stringify(report, null, 2));

const ok =
  init.result?.protocolVersion === '2.0' &&
  health.result?.status === 'ready' &&
  invoked.result?.success === true &&
  data.slide_count === 3 &&
  zipMagic === 'PK' &&
  bad.result?.success === false;

rmSync(work, { recursive: true, force: true });
if (!ok) {
  console.error('✗ archive verification failed');
  process.exit(1);
}
console.error('✓ archive verification passed');
