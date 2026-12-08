import { describe, expect, it } from 'vitest';
import { extractJsonText, parseModelJson } from '../src/schemas/aiOutput';
import { AppError } from '../src/services/errors';

describe('extractJsonText', () => {
  it('returns plain JSON unchanged', () => {
    expect(extractJsonText('{"a":1}')).toBe('{"a":1}');
  });

  it('strips a ```json fence', () => {
    expect(extractJsonText('```json\n{"a":1}\n```')).toBe('{"a":1}');
  });

  it('ignores prose around the JSON value', () => {
    expect(extractJsonText('好的，结果如下：\n{"a":[1,2]}\n希望有帮助')).toBe('{"a":[1,2]}');
  });

  it('handles braces inside strings', () => {
    const text = '{"title":"a } b","points":["x"]}';
    expect(extractJsonText(text)).toBe(text);
  });

  it('returns null when there is no JSON value', () => {
    expect(extractJsonText('没有 JSON')).toBeNull();
    expect(extractJsonText('')).toBeNull();
  });
});

describe('parseModelJson', () => {
  it('parses a fenced payload', () => {
    expect(parseModelJson('```\n[{"id":"s1"}]\n```')).toEqual([{ id: 's1' }]);
  });

  it('throws INVALID_OUTPUT on malformed JSON', () => {
    try {
      parseModelJson('{"a": }');
      throw new Error('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe('INVALID_OUTPUT');
    }
  });

  it('throws INVALID_OUTPUT when no JSON is present', () => {
    expect(() => parseModelJson('抱歉，我无法完成')).toThrow(AppError);
  });
});
