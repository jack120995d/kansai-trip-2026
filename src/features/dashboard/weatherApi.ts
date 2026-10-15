// 天氣：網路部分。全部走 lib/net 的 cachedFetch（逾時＋快取退路），任何一段失敗都不丟例外給畫面。

import type { CityId } from '@/types';
import { cachedFetch, fetchJson, NetError, type CachedResult } from '@/lib/net';
import {
  archiveUrl,
  archiveYears,
  averageArchive,
  cityCoords,
  emptyCityWeather,
  forecastUrl,
  inForecastWindow,
  parseArchive,
  parseForecast,
  type ArchiveDay,
  type CityWeather,
  type ForecastData,
  type TripWeather,
} from './weather';

export const FORECAST_TTL_MS = 3 * 60 * 60 * 1000;
export const ARCHIVE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** 同一個請求同時被觸發多次（例如重新渲染、開發模式雙掛載）時共用同一個 Promise */
const inflight = new Map<string, Promise<unknown>>();

function dedupe<T>(key: string, make: () => Promise<T>): Promise<T> {
  const hit = inflight.get(key) as Promise<T> | undefined;
  if (hit) return hit;
  const p = make().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export function fetchForecast(city: CityId): Promise<CachedResult<ForecastData>> {
  const c = cityCoords(city);
  if (!c) return Promise.reject(new NetError('沒有這個城市的座標', 'parse'));
  return dedupe(`forecast:${city}`, () =>
    cachedFetch(`wx-forecast-v1:${city}`, FORECAST_TTL_MS, async () => {
      const parsed = parseForecast(await fetchJson<unknown>(forecastUrl(c.lat, c.lng)));
      if (!parsed) throw new NetError('天氣預報資料格式不符', 'parse');
      return parsed;
    }),
  );
}

export function fetchArchiveYear(city: CityId, year: number, startMd: string, endMd: string): Promise<CachedResult<ArchiveDay[]>> {
  const c = cityCoords(city);
  if (!c) return Promise.reject(new NetError('沒有這個城市的座標', 'parse'));
  return dedupe(`archive:${city}:${year}:${startMd}:${endMd}`, () =>
    cachedFetch(`wx-archive-v1:${city}:${year}:${startMd}_${endMd}`, ARCHIVE_TTL_MS, async () => {
      const parsed = parseArchive(await fetchJson<unknown>(archiveUrl(c.lat, c.lng, year, startMd, endMd)));
      if (!parsed) throw new NetError('往年天氣資料格式不符', 'parse');
      return parsed;
    }),
  );
}

async function loadArchive(city: CityId, tripYear: number, startMd: string, endMd: string): Promise<Partial<CityWeather>> {
  const years = archiveYears(tripYear);
  // 每一年各自快取、各自失敗：一年失敗不影響其他年份
  const results = await Promise.allSettled(years.map((y) => fetchArchiveYear(city, y, startMd, endMd)));
  const ok: { year: number; r: CachedResult<ArchiveDay[]> }[] = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') ok.push({ year: years[i], r: r.value });
  });
  if (ok.length === 0) return {};
  return {
    archive: averageArchive(ok.map((x) => x.r.value)),
    archiveAt: Math.min(...ok.map((x) => x.r.at)),
    archiveFromCache: ok.some((x) => x.r.fromCache),
    archiveYears: ok.map((x) => x.year),
  };
}

export interface WeatherRequest {
  /** 行程用到的城市與各城市的日期（YYYY-MM-DD） */
  cities: { city: CityId; dates: string[] }[];
  /** 日本時間今天（YYYY-MM-DD） */
  today: string;
  /** 一定要抓預報的城市（拿來顯示「現在氣溫」） */
  anchor: CityId;
  tripYear: number;
  startMd: string;
  endMd: string;
}

async function loadCity(req: WeatherRequest, city: CityId, dates: string[]): Promise<CityWeather> {
  const out = emptyCityWeather();
  const wantsForecast = city === req.anchor || dates.some((d) => inForecastWindow(d, req.today));
  const forecastP = wantsForecast ? fetchForecast(city).catch(() => null) : Promise.resolve(null);
  // 有日期一定落在預報範圍外：不必等預報，直接並行抓往年資料
  const certainGap = dates.some((d) => !inForecastWindow(d, req.today));
  const archiveP = certainGap ? loadArchive(city, req.tripYear, req.startMd, req.endMd) : null;

  const f = await forecastP;
  if (f) {
    out.forecast = f.value;
    out.forecastAt = f.at;
    out.forecastFromCache = f.fromCache;
  }
  const covered = (d: string) => !!out.forecast?.days.some((x) => x.date === d);
  const needArchive = archiveP != null || dates.some((d) => !covered(d));
  if (needArchive) Object.assign(out, await (archiveP ?? loadArchive(city, req.tripYear, req.startMd, req.endMd)));
  return out;
}

/** 抓整趟旅程需要的天氣；回傳每個城市拿到什麼（拿不到的欄位是 null，由畫面退回概略值） */
export async function loadTripWeather(req: WeatherRequest): Promise<TripWeather> {
  const entries = await Promise.all(
    req.cities.map(async ({ city, dates }) => {
      try {
        return [city, await loadCity(req, city, dates)] as const;
      } catch {
        return [city, emptyCityWeather()] as const;
      }
    }),
  );
  return Object.fromEntries(entries) as TripWeather;
}
