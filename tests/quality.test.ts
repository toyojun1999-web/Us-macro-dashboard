import { describe, expect, it } from 'vitest';
import { classifyQuality, crossCheck } from '../api/_lib/quality';
import type { SeriesData } from '../api/_lib/series';

function series(points: { date: string; value: number }[], frequency: SeriesData['frequency'] = 'daily'): SeriesData {
  return { symbol: 'X', label: 'X', unit: '', source: 'test', frequency, points };
}

describe('classifyQuality', () => {
  it('fresh daily series is VALID', () => {
    const pts = Array.from({ length: 40 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 10, 21 + i)).toISOString().slice(0, 10),
      value: 100 + i * 0.1 + (i % 3) * 0.05,
    }));
    expect(classifyQuality(series(pts), '2026-12-31').status).toBe('VALID');
  });
  it('old daily series is STALE', () => {
    expect(classifyQuality(series([{ date: '2026-12-01', value: 1 }]), '2026-12-31').status).toBe('STALE');
  });
  it('empty series is MISSING', () => {
    expect(classifyQuality(series([]), '2026-12-31').status).toBe('MISSING');
  });
  it('huge last jump is SUSPECT', () => {
    const pts = Array.from({ length: 40 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 10, 21 + i)).toISOString().slice(0, 10),
      value: 100 + (i % 3) * 0.05,
    }));
    pts[39] = { ...pts[39]!, value: 200 };
    expect(classifyQuality(series(pts), '2026-12-31').status).toBe('SUSPECT');
  });
});

describe('crossCheck', () => {
  it('close values are VERIFIED', () => {
    const a = series([{ date: '2026-12-30', value: 162.5 }]);
    const b = series([{ date: '2026-12-30', value: 162.4 }]);
    expect(crossCheck(a, b).status).toBe('VERIFIED');
  });
  it('divergent values are SUSPECT', () => {
    const a = series([{ date: '2026-12-30', value: 170 }]);
    const b = series([{ date: '2026-12-30', value: 162.4 }]);
    expect(crossCheck(a, b).status).toBe('SUSPECT');
  });
});
