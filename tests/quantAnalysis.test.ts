import { describe, expect, it } from 'vitest';
import { buildAnalysis } from '../api/_lib/analysis';
import { convertGold, invertPoints, parseCoinbaseCandles } from '../api/_lib/assets';
import { pickLatestAnnual } from '../api/_lib/equity';
import type { SeriesBundle } from '../api/_lib/series';
import {
  annualizedVol,
  correlation,
  dcfValue,
  historicalVarCvar,
  maxDrawdown,
  rsi,
  sma,
} from '../src/utils/quant';

const pts = (values: number[]) =>
  values.map((v, i) => ({ date: `2026-01-${String(i + 1).padStart(2, '0')}`, value: v }));

describe('quant', () => {
  it('SMAとRSI', () => {
    expect(sma(pts([1, 2, 3, 4]), 2)).toBe(3.5);
    const rising = pts(Array.from({ length: 20 }, (_, i) => 100 + i));
    expect(rsi(rising)).toBe(100);
  });

  it('最大ドローダウンとVaR', () => {
    expect(maxDrawdown(pts([100, 120, 60, 90]))).toBeCloseTo(-0.5);
    const flat = pts(Array.from({ length: 100 }, (_, i) => 100 + (i % 2 === 0 ? 1 : -1)));
    const v = historicalVarCvar(flat, 0.95);
    expect(v).not.toBeNull();
    expect(v!.var).toBeGreaterThan(0);
    expect(annualizedVol(flat)).not.toBeNull();
  });

  it('相関は同一系列で1', () => {
    const a = pts(Array.from({ length: 60 }, (_, i) => 100 + Math.sin(i) * 10));
    expect(correlation(a, a)).toBeCloseTo(1);
  });

  it('DCFは割引率<=ターミナル成長率で計算不可', () => {
    expect(
      dcfValue({ fcf: 100, growthRate: 0.05, discountRate: 0.02, terminalGrowth: 0.03, years: 5, shares: 10 }),
    ).toBeNull();
    const v = dcfValue({ fcf: 100, growthRate: 0.05, discountRate: 0.09, terminalGrowth: 0.02, years: 5, shares: 10 });
    expect(v).not.toBeNull();
    expect(v!).toBeGreaterThan(0);
  });
});

describe('assets変換', () => {
  it('EURUSD反転とCoinbase解析とGOLD換算', () => {
    expect(invertPoints([{ date: '2026-12-30', value: 0.85 }])[0]!.value).toBeCloseTo(1.176, 2);
    const candles = parseCoinbaseCandles([[1767225600, 1, 2, 1.5, 51000, 10]]);
    expect(candles[0]!.value).toBe(51000);
    const gold = convertGold(
      [{ date: '2026-12-30', value: 482.21 }],
      [{ date: '2026-12-30', value: 4.2 }],
    );
    expect(gold[0]!.value).toBeCloseTo((482.21 / 4.2) * 31.1035, 1);
  });
});

describe('equity財務選択', () => {
  it('10-K FYの最新を選ぶ', () => {
    const picked = pickLatestAnnual([
      { end: '2025-01-26', val: 100, form: '10-K', fp: 'FY' },
      { end: '2026-01-25', val: 120, form: '10-K', fp: 'FY' },
      { end: '2026-10-25', val: 40, form: '10-Q', fp: 'Q3' },
    ]);
    expect(picked?.val).toBe(120);
  });
});

describe('ルールベース分析', () => {
  const bundle = (entries: [string, number][]): SeriesBundle => ({
    series: entries.map(([symbol, value]) => ({
      symbol,
      label: symbol,
      unit: '%',
      source: 'test',
      frequency: 'daily' as const,
      points: Array.from({ length: 30 }, (_, i) => ({
        date: `2026-12-${String(i + 1).padStart(2, '0')}`,
        value,
      })),
    })),
    failures: [],
  });

  it('高VIXでRisk-offとアラート、確率を含まない', () => {
    const result = buildAnalysis(
      bundle([['VIXCLS', 35], ['BAMLH0A0HYM2', 6]]),
      bundle([['DFII10', 2], ['T10Y3M', -0.2]]),
      {
        series: [
          {
            symbol: 'PCEPILFE', label: 'core', unit: '%', source: 't', frequency: 'monthly',
            points: [{ date: '2026-11-01', value: 3.4 }],
          },
          {
            symbol: 'UNRATE', label: 'u', unit: '%', source: 't', frequency: 'monthly',
            points: [
              { date: '2026-05-01', value: 4.0 },
              { date: '2026-11-01', value: 4.4 },
            ],
          },
        ],
        failures: [],
      },
    );
    expect(result.regime).toBe('Crisis / Risk-off');
    expect(result.alerts.some((a) => a.level === 'high')).toBe(true);
    expect(result.facts.length).toBeGreaterThan(0);
    expect(result.unknowns.length).toBeGreaterThan(0);
    expect(JSON.stringify(result)).not.toMatch(/確率\s*\d/);
  });
});
