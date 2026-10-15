import { fetchJson } from './net';
import type { RateCache } from '@/types';

// 即時匯率：主來源 open.er-api.com，備援 fawazahmed0 currency-api（jsDelivr）。都免金鑰、支援 CORS。

interface ErApi {
  result: string;
  rates?: Record<string, number>;
  time_last_update_unix?: number;
}

interface FawazApi {
  date?: string;
  jpy?: Record<string, number>;
}

function valid(n: unknown): n is number {
  // JPY→TWD 合理區間，擋掉 API 回傳異常值
  return typeof n === 'number' && Number.isFinite(n) && n > 0.1 && n < 0.5;
}

export async function fetchJpyToTwd(signal?: AbortSignal): Promise<RateCache> {
  try {
    const r = await fetchJson<ErApi>('https://open.er-api.com/v6/latest/JPY', { signal, timeoutMs: 7000 });
    const v = r.rates?.TWD;
    if (r.result === 'success' && valid(v)) {
      return { value: v, fetchedAt: Date.now(), source: 'open.er-api.com' };
    }
  } catch {
    /* 換備援 */
  }
  const f = await fetchJson<FawazApi>(
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/jpy.json',
    { signal, timeoutMs: 7000 },
  );
  const v = f.jpy?.twd;
  if (!valid(v)) throw new Error('匯率資料格式不符');
  return { value: v, fetchedAt: Date.now(), source: 'currency-api' };
}

/** 快取超過 6 小時就重新抓 */
export const RATE_TTL_MS = 6 * 60 * 60 * 1000;
