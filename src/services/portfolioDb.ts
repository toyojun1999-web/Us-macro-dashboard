/**
 * 改善案F / Phase 6: ポートフォリオと判断履歴。
 * 個人データは端末内IndexedDBにのみ保存し、サーバーやGitHubへ送らない。
 */
export interface Holding {
  id: string;
  symbol: string;
  quantity: number;
  avgCost: number;
  currency: string;
  currentPrice: number;
}

export interface DecisionEntry {
  id: string;
  date: string;
  title: string;
  hypothesis: string;
  invalidation: string;
  review: string;
}

const DB_NAME = 'us-macro-dashboard';
const STORE = 'kv';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function kvGet<T>(key: string, fallback: T): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).get(key);
    req.onsuccess = () => resolve((req.result as T) ?? fallback);
    req.onerror = () => reject(req.error);
  });
}

async function kvSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const loadHoldings = () => kvGet<Holding[]>('holdings', []);
export const saveHoldings = (h: Holding[]) => kvSet('holdings', h);
export const loadDecisions = () => kvGet<DecisionEntry[]>('decisions', []);
export const saveDecisions = (d: DecisionEntry[]) => kvSet('decisions', d);
