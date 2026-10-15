import { useEffect, useMemo, useState } from 'react';
import type { CityId, DayPlan } from '@/types';
import { TRIP } from '@/data/trip';
import { tokyoDate } from '@/lib/date';
import { useOnline } from '@/lib/hooks';
import { archiveRange, type TripWeather, type WeatherRowInput } from './weather';
import { loadTripWeather, type WeatherRequest } from './weatherApi';

/** 「現在氣溫」固定顯示京都 */
export const ANCHOR_CITY: CityId = 'kyoto';

export type WeatherState =
  | { status: 'loading' }
  | { status: 'ready'; data: TripWeather; loadedAt: number; refreshing: boolean };

/** 行程每天一列（日期＋當天城市），依日期排序 */
export function weatherRowsOf(days: DayPlan[]): WeatherRowInput[] {
  return [...days].sort((a, b) => a.date.localeCompare(b.date)).map((d) => ({ date: d.date, city: d.city }));
}

export function buildRequest(rows: WeatherRowInput[], today: string): WeatherRequest | null {
  const range = archiveRange(rows.map((r) => r.date));
  if (!range) return null;
  const byCity = new Map<CityId, string[]>();
  for (const r of rows) byCity.set(r.city, [...(byCity.get(r.city) ?? []), r.date]);
  if (!byCity.has(ANCHOR_CITY)) byCity.set(ANCHOR_CITY, []);
  return {
    cities: [...byCity.entries()].map(([city, dates]) => ({ city, dates })),
    today,
    anchor: ANCHOR_CITY,
    tripYear: Number(TRIP.startDate.slice(0, 4)),
    startMd: range.startMd,
    endMd: range.endMd,
  };
}

/**
 * 載入整趟旅程的天氣。上線／離線切換或手動重新整理時重抓；
 * 重抓期間保留舊資料（refreshing=true），不會閃回骨架畫面。
 */
export function useTripWeather(days: DayPlan[]): { state: WeatherState; rows: WeatherRowInput[]; reload: () => void } {
  const online = useOnline();
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<WeatherState>({ status: 'loading' });
  const rows = useMemo(() => weatherRowsOf(days), [days]);
  const rowsKey = rows.map((r) => `${r.date}:${r.city}`).join('|');

  useEffect(() => {
    let alive = true;
    const req = buildRequest(rows, tokyoDate());
    if (!req) {
      setState({ status: 'ready', data: {}, loadedAt: Date.now(), refreshing: false });
      return;
    }
    setState((prev) => (prev.status === 'ready' ? { ...prev, refreshing: true } : prev));
    loadTripWeather(req)
      .then((data) => {
        if (alive) setState({ status: 'ready', data, loadedAt: Date.now(), refreshing: false });
      })
      .catch(() => {
        if (alive) setState({ status: 'ready', data: {}, loadedAt: Date.now(), refreshing: false });
      });
    return () => {
      alive = false;
    };
    // rows 的內容由 rowsKey 代表（避免每次 render 重抓）
  }, [rowsKey, online, nonce]);

  return { state, rows, reload: () => setNonce((n) => n + 1) };
}
