import { AppError } from '../services/errors';

/**
 * Extract a JSON value from model output. Handles ```json fences and leading or
 * trailing prose. Never evaluates the payload — it is only ever parsed as JSON.
 */
export function extractJsonText(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const text = fenced ? fenced[1].trim() : trimmed;

  const start = findValueStart(text);
  if (start === -1) return null;
  const end = findValueEnd(text, start);
  if (end === -1) return null;
  return text.slice(start, end + 1);
}

function findValueStart(text: string): number {
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '{' || text[i] === '[') return i;
  }
  return -1;
}

function findValueEnd(text: string, start: number): number {
  const stack: string[] = [];
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];

    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{' || ch === '[') {
      stack.push(ch === '{' ? '}' : ']');
      continue;
    }
    if (ch === '}' || ch === ']') {
      if (stack.pop() !== ch) return -1;
      if (stack.length === 0) return i;
    }
  }
  return -1;
}

export function parseModelJson(raw: string): unknown {
  const jsonText = extractJsonText(raw);
  if (!jsonText) {
    throw new AppError('INVALID_OUTPUT', '模型未返回可解析的 JSON');
  }
  try {
    return JSON.parse(jsonText);
  } catch (err) {
    throw new AppError('INVALID_OUTPUT', '模型返回的 JSON 无法解析', err);
  }
}
