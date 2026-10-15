import { readCache, writeCache } from './storage';

export class NetError extends Error {
  constructor(
    message: string,
    public readonly kind: 'offline' | 'timeout' | 'http' | 'parse' | 'blocked',
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'NetError';
  }
}

export async function fetchJson<T>(url: string, { timeoutMs = 8000, signal }: { timeoutMs?: number; signal?: AbortSignal } = {}): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new NetError('目前沒有網路連線', 'offline');
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const onAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    let res: Response;
    try {
      res = await fetch(url, { signal: ctrl.signal });
    } catch (e) {
      if (ctrl.signal.aborted && !signal?.aborted) throw new NetError('連線逾時', 'timeout');
      // CSP 或 CORS 阻擋時 fetch 會直接 TypeError
      throw new NetError('無法連線到服務', 'blocked');
    }
    if (!res.ok) throw new NetError(`服務回應錯誤（${res.status}）`, 'http', res.status);
    try {
      return (await res.json()) as T;
    } catch {
      throw new NetError('回應格式錯誤', 'parse');
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export interface CachedResult<T> {
  value: T;
  /** 資料取得時間（ms） */
  at: number;
  /** true=網路失敗，顯示的是舊快取 */
  fromCache: boolean;
}

/**
 * 先看快取，新鮮就直接用；過期或沒有就抓網路，抓失敗退回舊快取；都沒有才拋錯。
 */
export async function cachedFetch<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<CachedResult<T>> {
  const cached = readCache<T>(key, ttlMs);
  if (cached && !cached.stale) return { value: cached.value, at: cached.at, fromCache: false };
  try {
    const value = await loader();
    writeCache(key, value);
    return { value, at: Date.now(), fromCache: false };
  } catch (e) {
    if (cached) return { value: cached.value, at: cached.at, fromCache: true };
    throw e;
  }
}
