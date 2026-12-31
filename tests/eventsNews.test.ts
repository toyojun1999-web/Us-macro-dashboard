import { describe, expect, it, vi } from 'vitest';
import {
  buildEvents,
  etToJstNote,
  isUsDst,
  parseFredReleaseDates,
} from '../api/_lib/events';
import { classify, parseGdelt, parseRss, safeUrl } from '../api/_lib/news';

describe('夏時間とJST換算', () => {
  it('冬は22:30、夏は21:30（米8:30発表）', () => {
    expect(isUsDst('2027-01-13')).toBe(false);
    expect(isUsDst('2027-07-14')).toBe(true);
    expect(etToJstNote('2027-01-13', 8, 30)).toBe('22:30 JST');
    expect(etToJstNote('2027-07-14', 8, 30)).toBe('21:30 JST');
    expect(etToJstNote('2027-01-27', 14, 0)).toBe('翌日04:00 JST');
  });
});

describe('buildEvents', () => {
  it('14日間に絞り、FOMC/日銀公式日程を統合する', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      const dates = url.includes('release_id=10')
        ? [{ date: '2027-01-13' }, { date: '2027-02-10' }]
        : [];
      return new Response(JSON.stringify({ release_dates: dates }), { status: 200 });
    });
    const result = await buildEvents(
      fetchImpl as unknown as typeof fetch,
      'test-key',
      '2027-01-10',
    );
    const names = result.events.map((e) => `${e.date} ${e.name}`);
    expect(names).toContain('2027-01-13 米CPI');
    expect(names).not.toContain('2027-02-10 米CPI'); // 14日間外
    expect(names.some((n) => n.includes('日銀'))).toBe(true); // 1/22は範囲内
    expect(names.some((n) => n.includes('FOMC'))).toBe(false); // 1/27は範囲外
    expect(result.coverageNote).toBeNull();
  });

  it('年をまたぐ場合は未掲載の可能性を注記する', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ release_dates: [] }), { status: 200 }),
    );
    const result = await buildEvents(
      fetchImpl as unknown as typeof fetch,
      'test-key',
      '2026-12-31',
    );
    expect(result.coverageNote).toContain('未掲載');
  });

  it('parseFredReleaseDatesは不正な日付を除外する', () => {
    expect(
      parseFredReleaseDates({ release_dates: [{ date: '2027-01-13' }, { date: 'x' }, {}] }),
    ).toEqual(['2027-01-13']);
  });
});

describe('ニュース分類とリンク検証', () => {
  it('キーワードで分類し根拠を返す', () => {
    const c = classify('Federal Reserve issues FOMC statement');
    expect(c.category).toBe('金融政策');
    expect(c.importance).toBe('high');
    expect(c.matchedKeywords).toContain('FOMC');
    expect(classify('金融政策決定会合における主な意見').category).toBe('金融政策');
    expect(classify('無関係な見出し').category).toBe('その他');
  });

  it('httpsのみ許可し、日銀のhttpはhttps化する', () => {
    expect(safeUrl('https://example.com/a')).toBe('https://example.com/a');
    expect(safeUrl('http://www.boj.or.jp/x.pdf')).toBe('https://www.boj.or.jp/x.pdf');
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('http://example.com/a')).toBeNull();
  });

  it('RSSを解析し、危険なリンクを除外する', () => {
    const xml = `<rss><channel>
      <item><title>Consumer Price Index up</title><link>https://www.bls.gov/news.release/cpi.htm</link><pubDate>Wed, 13 Jan 2027 13:30:00 GMT</pubDate></item>
      <item><title>悪意ある項目</title><link>javascript:alert(1)</link><pubDate>Wed, 13 Jan 2027 13:30:00 GMT</pubDate></item>
    </channel></rss>`;
    const items = parseRss(xml, 'BLS');
    expect(items).toHaveLength(1);
    expect(items[0]!.category).toBe('インフレ');
    expect(items[0]!.publishedAt).toBe('2027-01-13T13:30:00.000Z');
  });

  it('GDELTを解析する', () => {
    const items = parseGdelt({
      articles: [
        {
          title: 'Oil prices rise amid Hormuz tensions',
          url: 'https://example.com/oil',
          domain: 'example.com',
          seendate: '20261231T120000Z',
        },
      ],
    });
    expect(items).toHaveLength(1);
    expect(items[0]!.category).toBe('エネルギー');
    expect(items[0]!.publishedAt).toBe('2026-12-31T12:00:00Z');
  });
});
