import { describe, expect, it, vi } from 'vitest';
import {
  buildMarketData,
  calcMoMDiff,
  calcRollingAvg,
  calcSpread,
  calcYoY,
  parseFrankfurterRange,
  parseFredObservations,
  valueOnOrBefore,
} from '../api/_lib/series';

describe('parseFredObservations', () => {
  it('欠損値 "." を除外し日付順に並べる', () => {
    const points = parseFredObservations({
      observations: [
        { date: '2026-12-02', value: '4.10' },
        { date: '2026-12-01', value: '.' },
        { date: '2026-11-30', value: '4.05' },
      ],
    });
    expect(points).toEqual([
      { date: '2026-11-30', value: 4.05 },
      { date: '2026-12-02', value: 4.1 },
    ]);
  });
});

describe('parseFrankfurterRange', () => {
  it('期間レスポンスを変換する', () => {
    const points = parseFrankfurterRange(
      { rates: { '2026-12-30': { JPY: 162.53 }, '2026-12-29': { JPY: 162.4 } } },
      'JPY',
    );
    expect(points).toEqual([
      { date: '2026-12-29', value: 162.4 },
      { date: '2026-12-30', value: 162.53 },
    ]);
  });
});

describe('calcYoY / calcMoMDiff', () => {
  const monthly = [
    { date: '2025-01-01', value: 100 },
    // 2025-02 が欠損していても日付ベースでずれない
    { date: '2025-03-01', value: 102 },
    { date: '2026-01-01', value: 103 },
    { date: '2026-02-01', value: 104 },
    { date: '2026-03-01', value: 105.06 },
  ];
  it('前年比は12か月前を日付で引く', () => {
    const yoy = calcYoY(monthly);
    expect(yoy.map((p) => p.date)).toEqual(['2026-01-01', '2026-03-01']);
    expect(yoy[0]!.value).toBeCloseTo(3);
    expect(yoy[1]!.value).toBeCloseTo(3);
  });
  it('前月差は1か月前がなければ出さない', () => {
    const diff = calcMoMDiff(monthly);
    expect(diff.map((p) => p.date)).toEqual(['2026-02-01', '2026-03-01']);
    expect(diff[0]!.value).toBeCloseTo(1);
    expect(diff[1]!.value).toBeCloseTo(1.06);
  });
});

describe('calcRollingAvg / valueOnOrBefore / calcSpread', () => {
  it('4週平均', () => {
    const pts = [100, 200, 300, 400, 500].map((v, i) => ({
      date: `2026-01-0${i + 1}`,
      value: v,
    }));
    expect(calcRollingAvg(pts, 4)).toEqual([
      { date: '2026-01-04', value: 250 },
      { date: '2026-01-05', value: 350 },
    ]);
  });

  it('月次日本10年を繰り越して日次金利差を作る', () => {
    const us = [
      { date: '2026-12-01', value: 4.5 },
      { date: '2026-12-15', value: 4.6 },
      { date: '2027-01-05', value: 4.7 },
    ];
    const jp = [
      { date: '2026-11-01', value: 1.8 },
      { date: '2026-12-01', value: 1.9 },
    ];
    expect(valueOnOrBefore(jp, '2026-12-15')).toEqual({ date: '2026-12-01', value: 1.9 });
    const spread = calcSpread(us, jp);
    expect(spread.map((p) => p.date)).toEqual(['2026-12-01', '2026-12-15', '2027-01-05']);
    expect(spread[1]!.value).toBeCloseTo(2.7);
    expect(spread[2]!.value).toBeCloseTo(2.8);
  });
});

describe('buildMarketData', () => {
  it('一部系列が失敗しても残りを返し、失敗を明示する', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (url.includes('frankfurter')) {
        return new Response(JSON.stringify({ rates: { '2026-12-30': { JPY: 162.53 } } }), {
          status: 200,
        });
      }
      if (url.includes('VIXCLS')) return new Response('error', { status: 500 });
      return new Response(
        JSON.stringify({ observations: [{ date: '2026-12-30', value: '1.5' }] }),
        { status: 200 },
      );
    });
    const bundle = await buildMarketData(
      fetchImpl as unknown as typeof fetch,
      'test-key',
      '2026-12-31',
    );
    expect(bundle.series.map((s) => s.symbol)).toContain('USDJPY');
    expect(bundle.series.map((s) => s.symbol)).toContain('JPUS10Y_SPREAD');
    expect(bundle.failures).toEqual([{ symbol: 'VIXCLS', error: 'FRED VIXCLS: HTTP 500' }]);
  });
});
