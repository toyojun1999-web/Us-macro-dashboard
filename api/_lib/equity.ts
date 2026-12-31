/**
 * 改善案F / Phase 5: 企業財務（SEC EDGAR companyfacts）。
 * 売上・純利益・営業CF・設備投資・EPS・発行済株式数の直近年次値を返す。
 * 株価は取得しない（無料取得元の利用条件未検証のため、DCF入力は利用者が入れる）。
 */

export interface EquityFacts {
  ticker: string;
  name: string;
  cik: string;
  metrics: { label: string; value: number; unit: string; periodEnd: string; form: string }[];
}

type FetchImpl = typeof fetch;
let tickerCache: Record<string, { cik_str: number; ticker: string; title: string }> | null = null;
function secHeaders(): Record<string, string> {
  // SEC fair-access: 連絡先入りUser-Agentが推奨。SEC_CONTACT_EMAIL設定時に使う。
  const contact = process.env.SEC_CONTACT_EMAIL;
  return {
    'user-agent': contact
      ? `us-macro-dashboard/0.1 (personal research; ${contact})`
      : 'us-macro-dashboard/0.1 (personal research; https://github.com/toyojun1999-web/Us-macro-dashboard)',
    'accept-encoding': 'gzip, deflate',
  };
}

const CONCEPTS: { label: string; keys: string[]; unit: string }[] = [
  { label: '売上高', keys: ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet'], unit: 'USD' },
  { label: '純利益', keys: ['NetIncomeLoss'], unit: 'USD' },
  { label: '営業キャッシュフロー', keys: ['NetCashProvidedByUsedInOperatingActivities'], unit: 'USD' },
  { label: '設備投資', keys: ['PaymentsToAcquirePropertyPlantAndEquipment'], unit: 'USD' },
  { label: '希薄化後EPS', keys: ['EarningsPerShareDiluted'], unit: 'USD/share' },
  { label: '発行済株式数', keys: ['EntityCommonStockSharesOutstanding'], unit: 'shares' },
];

interface FactEntry {
  end: string;
  val: number;
  form: string;
  fp?: string;
  frame?: string;
}

/** 年次（10-K、FY）で最も新しい値を選ぶ。なければ最新値。 */
export function pickLatestAnnual(entries: FactEntry[]): FactEntry | null {
  if (entries.length === 0) return null;
  const annual = entries.filter((e) => e.form === '10-K' && (e.fp === 'FY' || e.frame?.startsWith('CY')));
  const pool = annual.length > 0 ? annual : entries;
  return [...pool].sort((a, b) => a.end.localeCompare(b.end)).pop() ?? null;
}

export async function buildEquity(
  fetchImpl: FetchImpl,
  tickerRaw: string,
): Promise<EquityFacts> {
  const ticker = tickerRaw.toUpperCase().replace(/[^A-Z0-9.-]/g, '');
  if (!ticker) throw new Error('ティッカーが不正です');

  if (!tickerCache) {
    const tickersRes = await fetchImpl('https://www.sec.gov/files/company_tickers.json', {
      headers: secHeaders(),
      signal: AbortSignal.timeout(20000),
    });
    if (!tickersRes.ok) throw new Error(`SEC ticker一覧: HTTP ${tickersRes.status}`);
    tickerCache = (await tickersRes.json()) as Record<
      string,
      { cik_str: number; ticker: string; title: string }
    >;
  }
  const tickers = tickerCache;
  const found = Object.values(tickers).find((t) => t.ticker.toUpperCase() === ticker);
  if (!found) throw new Error(`ティッカー ${ticker} がSEC一覧に見つかりません`);
  const cik = String(found.cik_str).padStart(10, '0');

  const factsRes = await fetchImpl(
    `https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`,
    { headers: secHeaders(), signal: AbortSignal.timeout(15000) },
  );
  if (!factsRes.ok) throw new Error(`SEC companyfacts: HTTP ${factsRes.status}`);
  const facts = (await factsRes.json()) as {
    entityName?: string;
    facts?: Record<string, Record<string, { units?: Record<string, FactEntry[]> }>>;
  };

  const metrics: EquityFacts['metrics'] = [];
  for (const concept of CONCEPTS) {
    for (const key of concept.keys) {
      const node =
        facts.facts?.['us-gaap']?.[key] ?? facts.facts?.['dei']?.[key];
      const units = node?.units;
      if (!units) continue;
      const entries = Object.values(units).flat();
      const picked = pickLatestAnnual(entries);
      if (picked) {
        metrics.push({
          label: concept.label,
          value: picked.val,
          unit: concept.unit,
          periodEnd: picked.end,
          form: picked.form,
        });
        break;
      }
    }
  }
  if (metrics.length === 0) throw new Error('財務データが見つかりませんでした');
  return { ticker, name: facts.entityName ?? found.title, cik, metrics };
}
