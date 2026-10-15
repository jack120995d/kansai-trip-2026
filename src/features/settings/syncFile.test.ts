import { describe, expect, it } from 'vitest';
import { exportFilename, parseImportText } from './syncFile';

describe('exportFilename', () => {
  it('formats owner and local time as kansai-trip-<owner>-<YYYYMMDD-HHmm>.json', () => {
    expect(exportFilename('me', new Date(2026, 11, 8, 9, 5))).toBe('kansai-trip-me-20261208-0905.json');
    expect(exportFilename('wife', new Date(2026, 0, 2, 23, 59))).toBe('kansai-trip-wife-20260102-2359.json');
  });
});

describe('parseImportText', () => {
  it('parses plain JSON', () => {
    expect(parseImportText('{"a":1}')).toEqual({ ok: true, value: { a: 1 } });
  });

  it('tolerates a BOM and surrounding whitespace', () => {
    expect(parseImportText('﻿  {"a":1}\n')).toEqual({ ok: true, value: { a: 1 } });
  });

  it('extracts the JSON when chat apps add text around it', () => {
    const r = parseImportText('這是我的資料：\n{"app":"x","n":2}\n謝謝');
    expect(r).toEqual({ ok: true, value: { app: 'x', n: 2 } });
  });

  it('reports an error for empty input and for broken JSON', () => {
    const empty = parseImportText('   ');
    expect(empty.ok).toBe(false);
    const broken = parseImportText('{"a":');
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.error).toContain('不是有效的資料檔');
    expect(parseImportText('hello').ok).toBe(false);
  });
});
