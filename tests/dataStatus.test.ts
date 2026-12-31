import { describe, expect, it } from 'vitest';
import { freshnessOf } from '../src/utils/dataStatus';
import { formatJst } from '../src/utils/time';

const NOW = new Date('2026-12-31T12:00:00Z');

describe('freshnessOf', () => {
  it('日次データは4日以内なら fresh、超えたら stale', () => {
    expect(freshnessOf('2026-12-30T00:00:00Z', 'daily', NOW)).toBe('fresh');
    expect(freshnessOf('2026-12-20T00:00:00Z', 'daily', NOW)).toBe('stale');
  });

  it('月次データは日次と同じ基準で古い扱いにしない', () => {
    expect(freshnessOf('2026-11-01T00:00:00Z', 'monthly', NOW)).toBe('fresh');
    expect(freshnessOf('2026-10-01T00:00:00Z', 'monthly', NOW)).toBe('stale');
  });

  it('解釈できない日時は unknown', () => {
    expect(freshnessOf('not-a-date', 'daily', NOW)).toBe('unknown');
  });
});

describe('formatJst', () => {
  it('UTCを日本時間（+9時間）で表示する', () => {
    expect(formatJst('2026-12-31T00:00:00Z')).toContain('09:00:00');
    expect(formatJst('2026-12-31T00:00:00Z')).toContain('JST');
  });

  it('解釈できない値はそのまま返す', () => {
    expect(formatJst('unknown')).toBe('unknown');
  });
});
