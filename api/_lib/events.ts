/**
 * 改善案A: イベントカレンダーの自動化。
 * - 米指標発表日: FRED release dates API（include_release_dates_with_no_data=true）
 * - FOMC・日銀: 公式発表日程を静的に保持（年1回更新、出典URL併記）
 * 表示は「今日（JST）から14日間」に実際に絞る（旧画面は絞り込みがなかった）。
 */

export interface CalendarEvent {
  /** 発表日（現地日付 yyyy-MM-dd） */
  date: string;
  name: string;
  importance: 'high' | 'medium';
  source: string;
  /** 日本時間の目安表示 */
  jstNote: string;
}

export interface EventsResult {
  events: CalendarEvent[];
  failures: { symbol: string; error: string }[];
  /** FREDに翌年分が未掲載で欠けている可能性がある場合の注記 */
  coverageNote: string | null;
}

type FetchImpl = typeof fetch;

/** FRED release ID（FRED公式名称で確認済み） */
const RELEASES = [
  { id: 50, name: '米雇用統計（NFP・失業率）', importance: 'high' as const },
  { id: 10, name: '米CPI', importance: 'high' as const },
  { id: 54, name: '米PCE・個人所得支出', importance: 'high' as const },
  { id: 53, name: '米GDP', importance: 'high' as const },
  { id: 46, name: '米PPI', importance: 'medium' as const },
];

/**
 * FOMC 2027年日程（2026-11-12改定の公式発表）。
 * 10月26-27日は金融政策戦略会合で政策決定の発表なし。
 * 出典: https://www.federalreserve.gov/newsevents/pressreleases/monetary20261112a.htm
 */
const FOMC_2027: { date: string; note: string }[] = [
  { date: '2027-01-27', note: '政策決定' },
  { date: '2027-03-17', note: '政策決定＋経済見通し' },
  { date: '2027-04-28', note: '政策決定' },
  { date: '2027-06-09', note: '政策決定＋経済見通し' },
  { date: '2027-07-28', note: '政策決定' },
  { date: '2027-09-15', note: '政策決定＋経済見通し' },
  { date: '2027-10-27', note: '金融政策戦略会合（政策決定の発表なし）' },
  { date: '2027-11-17', note: '政策決定＋経済見通し' },
];

/**
 * 日銀 金融政策決定会合 2027年日程（結果公表日＝2日目）。
 * 出典: https://www.boj.or.jp/mopo/mpmsche_minu/index.htm （2026-07-31公表）
 */
const BOJ_2027: { date: string; note: string }[] = [
  { date: '2027-01-22', note: '展望レポート' },
  { date: '2027-03-18', note: '' },
  { date: '2027-04-28', note: '展望レポート' },
  { date: '2027-06-11', note: '' },
  { date: '2027-07-22', note: '展望レポート' },
  { date: '2027-09-22', note: '' },
  { date: '2027-10-29', note: '展望レポート' },
  { date: '2027-12-17', note: '' },
];

/** 米国東部時間が夏時間（EDT）かどうか。3月第2日曜〜11月第1日曜。 */
export function isUsDst(date: string): boolean {
  const [y, m, d] = date.split('-').map(Number);
  const nthSunday = (month: number, n: number) => {
    const first = new Date(Date.UTC(y!, month - 1, 1)).getUTCDay();
    return 1 + ((7 - first) % 7) + (n - 1) * 7;
  };
  const start = nthSunday(3, 2);
  const end = nthSunday(11, 1);
  if (m! < 3 || m! > 11) return false;
  if (m! > 3 && m! < 11) return true;
  if (m === 3) return d! >= start;
  return d! < end;
}

/** 米東部時刻を日本時間表示に変換する（例: 8:30 ET → 22:30 JST / 夏時間21:30）。 */
export function etToJstNote(date: string, etHour: number, etMinute: number): string {
  const offset = isUsDst(date) ? 13 : 14; // JST = ET + 13h（夏）/ 14h（冬）
  const total = etHour * 60 + etMinute + offset * 60;
  const dayShift = total >= 24 * 60 ? '翌日' : '';
  const hh = Math.floor((total % (24 * 60)) / 60);
  const mm = total % 60;
  return `${dayShift}${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} JST`;
}

export function addDays(date: string, days: number): string {
  const dt = new Date(`${date}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** FRED release dates レスポンスから日付一覧を取り出す。 */
export function parseFredReleaseDates(json: unknown): string[] {
  if (typeof json !== 'object' || json === null) return [];
  const dates = (json as { release_dates?: unknown }).release_dates;
  if (!Array.isArray(dates)) return [];
  const out: string[] = [];
  for (const item of dates) {
    const d = (item as { date?: unknown })?.date;
    if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) out.push(d);
  }
  return out;
}

export async function buildEvents(
  fetchImpl: FetchImpl,
  apiKey: string,
  todayJst: string,
  windowDays = 14,
): Promise<EventsResult> {
  const endDate = addDays(todayJst, windowDays);
  const events: CalendarEvent[] = [];
  const failures: { symbol: string; error: string }[] = [];

  await Promise.all(
    RELEASES.map(async (rel) => {
      try {
        const params = new URLSearchParams({
          release_id: String(rel.id),
          api_key: apiKey,
          file_type: 'json',
          include_release_dates_with_no_data: 'true',
          realtime_start: todayJst,
          realtime_end: endDate,
          sort_order: 'asc',
          limit: '10',
        });
        const res = await fetchImpl(
          `https://api.stlouisfed.org/fred/release/dates?${params.toString()}`,
          { signal: AbortSignal.timeout(10000) },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        for (const date of parseFredReleaseDates(await res.json())) {
          if (date >= todayJst && date <= endDate) {
            events.push({
              date,
              name: rel.name,
              importance: rel.importance,
              source: 'FRED 発表日程',
              jstNote: etToJstNote(date, 8, 30),
            });
          }
        }
      } catch (err) {
        failures.push({
          symbol: rel.name,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }),
  );

  for (const f of FOMC_2027) {
    if (f.date >= todayJst && f.date <= endDate) {
      events.push({
        date: f.date,
        name: `FOMC（${f.note}）`,
        importance: 'high',
        source: 'FRB 公式日程（2026-11-12改定）',
        jstNote: etToJstNote(f.date, 14, 0),
      });
    }
  }
  for (const b of BOJ_2027) {
    if (b.date >= todayJst && b.date <= endDate) {
      events.push({
        date: b.date,
        name: `日銀 金融政策決定会合 結果${b.note ? `（${b.note}）` : ''}`,
        importance: 'high',
        source: '日本銀行 公式日程',
        jstNote: '昼頃（公表時刻は未定）',
      });
    }
  }

  events.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));

  // FREDは年末時点で翌年分が未掲載のことがある。欠けを「予定なし」と誤読させない。
  const crossesYear = endDate.slice(0, 4) !== todayJst.slice(0, 4);
  const coverageNote = crossesYear
    ? 'FREDに翌年分の発表日程が未掲載の場合、米指標イベントが欠けて表示されることがあります（予定がないわけではありません）。'
    : null;

  return { events, failures, coverageNote };
}
