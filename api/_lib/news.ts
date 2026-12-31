/**
 * 改善案B: ニュース自動取得。
 * - 公式RSS（FRB・日本銀行・BLS・EIA）とGDELT（見出しのみ）
 * - 分類と重要度はキーワードのルールベースで、根拠キーワードを併記する
 * - 本文は転載しない。見出し・公開日時・出典・原文リンクのみ
 * - リンクは https: のみ許可（日銀の http リンクは公式ホストのみ https 化）
 */

export interface NewsItem {
  title: string;
  url: string;
  source: string;
  publishedAt: string; // ISO
  category: string;
  importance: 'high' | 'medium' | 'low';
  matchedKeywords: string[];
}

export interface NewsResult {
  items: NewsItem[];
  failures: { symbol: string; error: string }[];
}

type FetchImpl = typeof fetch;

const FEEDS = [
  { source: 'FRB', url: 'https://www.federalreserve.gov/feeds/press_all.xml' },
  { source: '日本銀行', url: 'https://www.boj.or.jp/rss/whatsnew.xml' },
  // BLS/EIAのRSSはVercel等のIPから403のため、取得可能な公式RSSへ置換（2026-12-31検証）。
  // BLS指標自体はFRED経由で表示済み。エネルギー動向はGDELTのoil検索で補う。
  { source: 'SEC', url: 'https://www.sec.gov/news/pressreleases.rss' },
  { source: 'Census', url: 'https://www.census.gov/economic-indicators/indicator-rss.xml' },
  { source: 'BEA', url: 'https://apps.bea.gov/rss/rss.xml' },
];

const CATEGORY_RULES: { category: string; keywords: string[] }[] = [
  { category: '金融政策', keywords: ['FOMC', 'Federal Open Market', 'monetary policy', '金融政策', '政策金利', '展望レポート', '主な意見'] },
  { category: 'インフレ', keywords: ['Consumer Price Index', 'CPI', 'Producer Price', 'PCE', 'inflation', '物価', '企業物価'] },
  { category: '雇用', keywords: ['Employment Situation', 'Payroll', 'Unemployment', '雇用', '失業'] },
  { category: 'エネルギー', keywords: ['oil', 'crude', 'natural gas', 'petroleum', 'Hormuz', '原油', 'エネルギー'] },
  { category: '地政学', keywords: ['tariff', 'sanction', 'export control', '関税', '制裁', '輸出規制'] },
  { category: '景気', keywords: ['GDP', 'Gross Domestic', 'retail sales', '短観', '景気'] },
];

const HIGH_KEYWORDS = ['FOMC', '金融政策決定会合', 'Consumer Price Index', 'Employment Situation', '展望レポート'];

export function classify(title: string): {
  category: string;
  importance: NewsItem['importance'];
  matchedKeywords: string[];
} {
  const matched: string[] = [];
  let category = 'その他';
  for (const rule of CATEGORY_RULES) {
    const hits = rule.keywords.filter((k) => title.includes(k));
    if (hits.length > 0) {
      if (category === 'その他') category = rule.category;
      matched.push(...hits);
    }
  }
  const importance = HIGH_KEYWORDS.some((k) => title.includes(k))
    ? 'high'
    : matched.length > 0
      ? 'medium'
      : 'low';
  return { category, importance, matchedKeywords: matched };
}

/** https のみ許可。日銀公式ホストの http は https に読み替える。 */
export function safeUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'http:' && u.hostname === 'www.boj.or.jp') u.protocol = 'https:';
    if (u.protocol !== 'https:') return null;
    return u.toString();
  } catch {
    return null;
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function tag(block: string, name: string): string {
  const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? decodeEntities(m[1]!) : '';
}

/** RSS 2.0 の item を解析する（見出し・リンク・日時・カテゴリのみ）。 */
export function parseRss(xml: string, source: string): NewsItem[] {
  const items: NewsItem[] = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  for (const block of blocks) {
    const title = tag(block, 'title');
    const url = safeUrl(tag(block, 'link'));
    const pubDate = tag(block, 'pubDate') || tag(block, 'dc:date');
    if (!title || !url) continue;
    const parsed = pubDate ? new Date(pubDate) : null;
    const { category, importance, matchedKeywords } = classify(title);
    items.push({
      title,
      url,
      source,
      publishedAt: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : '',
      category,
      importance,
      matchedKeywords,
    });
  }
  return items;
}

/** GDELT artlist レスポンスを解析する。 */
export function parseGdelt(json: unknown): NewsItem[] {
  if (typeof json !== 'object' || json === null) return [];
  const articles = (json as { articles?: unknown }).articles;
  if (!Array.isArray(articles)) return [];
  const items: NewsItem[] = [];
  for (const a of articles) {
    if (typeof a !== 'object' || a === null) continue;
    const { title, url: rawUrl, domain, seendate } = a as Record<string, unknown>;
    if (typeof title !== 'string' || typeof rawUrl !== 'string') continue;
    const url = safeUrl(rawUrl);
    if (!url) continue;
    // seendate: 20261231T120000Z
    let publishedAt = '';
    if (typeof seendate === 'string') {
      const m = seendate.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
      if (m) publishedAt = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`;
    }
    const { category, importance, matchedKeywords } = classify(title);
    items.push({
      title,
      url,
      source: typeof domain === 'string' ? `GDELT（${domain}）` : 'GDELT',
      publishedAt,
      category,
      importance,
      matchedKeywords,
    });
  }
  return items;
}

const GDELT_URL =
  'https://api.gdeltproject.org/api/v2/doc/doc?query=' +
  encodeURIComponent('(inflation OR "Federal Reserve" OR "Bank of Japan" OR oil OR tariff) sourcelang:english') +
  '&mode=artlist&maxrecords=25&format=json&sort=datedesc';

export async function buildNews(fetchImpl: FetchImpl): Promise<NewsResult> {
  const failures: { symbol: string; error: string }[] = [];
  const all: NewsItem[] = [];

  await Promise.all([
    ...FEEDS.map(async (feed) => {
      try {
        const res = await fetchImpl(feed.url, {
          headers: { 'user-agent': 'us-macro-dashboard (personal use)' },
          signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        all.push(...parseRss(await res.text(), feed.source));
      } catch (err) {
        failures.push({
          symbol: feed.source,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }),
    (async () => {
      try {
        const res = await fetchImpl(GDELT_URL, { signal: AbortSignal.timeout(12000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        all.push(...parseGdelt(await res.json()));
      } catch (err) {
        failures.push({
          symbol: 'GDELT',
          error: err instanceof Error ? err.message : String(err),
        });
      }
    })(),
  ]);

  const seen = new Set<string>();
  const items = all
    .filter((i) => {
      if (seen.has(i.url)) return false;
      seen.add(i.url);
      return true;
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 60);
  return { items, failures };
}
