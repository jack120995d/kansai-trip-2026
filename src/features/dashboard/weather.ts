// 天氣：純函式與型別（不碰網路）。fetch 在 weatherApi.ts，這裡只做「解析、平均、挑選、建議」，
// 方便用假資料單元測試。

import type { CityId } from '@/types';
import { CITIES } from '@/data/trip';
import { DECEMBER_CLIMATE } from '@/data/climate';
import { diffDays } from '@/lib/date';

/* ───────── 常數 ───────── */

/** Open-Meteo 預報最長天數（含今天） */
export const FORECAST_DAYS = 16;
/** 降雨量達此值（mm）視為「雨天」 */
export const RAIN_DAY_MM = 1;
/** 取往年同期的年數 */
export const ARCHIVE_YEAR_COUNT = 3;

/* ───────── WMO 天氣碼 ───────── */

export type WeatherIconKey =
  | 'sun'
  | 'cloud-sun'
  | 'cloud'
  | 'cloud-fog'
  | 'cloud-drizzle'
  | 'cloud-rain'
  | 'cloud-snow'
  | 'cloud-lightning';

export interface WmoInfo {
  label: string;
  icon: WeatherIconKey;
}

const WMO: Record<number, WmoInfo> = {
  0: { label: '晴朗', icon: 'sun' },
  1: { label: '大致晴朗', icon: 'sun' },
  2: { label: '晴時多雲', icon: 'cloud-sun' },
  3: { label: '陰天', icon: 'cloud' },
  45: { label: '有霧', icon: 'cloud-fog' },
  48: { label: '霧凇', icon: 'cloud-fog' },
  51: { label: '毛毛雨', icon: 'cloud-drizzle' },
  53: { label: '毛毛雨', icon: 'cloud-drizzle' },
  55: { label: '較強毛毛雨', icon: 'cloud-drizzle' },
  56: { label: '凍毛毛雨', icon: 'cloud-drizzle' },
  57: { label: '強凍毛毛雨', icon: 'cloud-drizzle' },
  61: { label: '小雨', icon: 'cloud-rain' },
  63: { label: '下雨', icon: 'cloud-rain' },
  65: { label: '大雨', icon: 'cloud-rain' },
  66: { label: '凍雨', icon: 'cloud-rain' },
  67: { label: '強凍雨', icon: 'cloud-rain' },
  71: { label: '小雪', icon: 'cloud-snow' },
  73: { label: '下雪', icon: 'cloud-snow' },
  75: { label: '大雪', icon: 'cloud-snow' },
  77: { label: '冰粒', icon: 'cloud-snow' },
  80: { label: '陣雨', icon: 'cloud-rain' },
  81: { label: '較強陣雨', icon: 'cloud-rain' },
  82: { label: '強陣雨', icon: 'cloud-rain' },
  85: { label: '陣雪', icon: 'cloud-snow' },
  86: { label: '強陣雪', icon: 'cloud-snow' },
  95: { label: '雷雨', icon: 'cloud-lightning' },
  96: { label: '雷雨伴冰雹', icon: 'cloud-lightning' },
  99: { label: '強雷雨伴冰雹', icon: 'cloud-lightning' },
};

export function wmoInfo(code: number): WmoInfo {
  return WMO[code] ?? { label: '天氣不明', icon: 'cloud' };
}

/* ───────── 網址（純字串組裝，固定參數） ───────── */

const TZ = 'Asia%2FTokyo';

export function forecastUrl(lat: number, lng: number): string {
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&current=temperature_2m,weather_code&timezone=${TZ}&forecast_days=${FORECAST_DAYS}`
  );
}

/** startMd / endMd 格式 'MM-DD'，例：'12-08' */
export function archiveUrl(lat: number, lng: number, year: number, startMd: string, endMd: string): string {
  return (
    `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}` +
    `&start_date=${year}-${startMd}&end_date=${year}-${endMd}` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=${TZ}`
  );
}

/* ───────── 回應解析（外部資料一律當不可信） ───────── */

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function arr(v: unknown): unknown[] | null {
  return Array.isArray(v) ? v : null;
}

function obj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

export interface ForecastDay {
  date: string;
  code: number;
  highC: number;
  lowC: number;
  /** 降雨機率 %；服務沒給時為 null */
  rainPct: number | null;
}

export interface CurrentWeather {
  tempC: number;
  code: number;
  /** 觀測時間（當地時間字串，例：2026-10-15T12:45） */
  time: string;
}

export interface ForecastData {
  current: CurrentWeather | null;
  days: ForecastDay[];
}

/** 解析 forecast API 回應；格式不符回傳 null */
export function parseForecast(raw: unknown): ForecastData | null {
  const root = obj(raw);
  const daily = obj(root?.daily);
  if (!daily) return null;
  const time = arr(daily.time);
  const codes = arr(daily.weather_code);
  const highs = arr(daily.temperature_2m_max);
  const lows = arr(daily.temperature_2m_min);
  const rains = arr(daily.precipitation_probability_max);
  if (!time || !codes || !highs || !lows) return null;

  const days: ForecastDay[] = [];
  for (let i = 0; i < time.length; i++) {
    const date = time[i];
    const code = num(codes[i]);
    const highC = num(highs[i]);
    const lowC = num(lows[i]);
    if (typeof date !== 'string' || code == null || highC == null || lowC == null) continue;
    days.push({ date, code, highC, lowC, rainPct: rains ? num(rains[i]) : null });
  }

  let current: CurrentWeather | null = null;
  const cur = obj(root?.current);
  if (cur) {
    const tempC = num(cur.temperature_2m);
    const code = num(cur.weather_code);
    if (tempC != null && code != null) {
      current = { tempC, code, time: typeof cur.time === 'string' ? cur.time : '' };
    }
  }

  if (days.length === 0 && !current) return null;
  return { current, days };
}

export interface ArchiveDay {
  date: string;
  highC: number | null;
  lowC: number | null;
  precipMm: number | null;
}

/** 解析 archive API 回應；格式不符回傳 null */
export function parseArchive(raw: unknown): ArchiveDay[] | null {
  const daily = obj(obj(raw)?.daily);
  if (!daily) return null;
  const time = arr(daily.time);
  const highs = arr(daily.temperature_2m_max);
  const lows = arr(daily.temperature_2m_min);
  const precs = arr(daily.precipitation_sum);
  if (!time || !highs || !lows || !precs) return null;
  const out: ArchiveDay[] = [];
  for (let i = 0; i < time.length; i++) {
    const date = time[i];
    if (typeof date !== 'string') continue;
    out.push({ date, highC: num(highs[i]), lowC: num(lows[i]), precipMm: num(precs[i]) });
  }
  return out.length ? out : null;
}

/* ───────── 往年平均 ───────── */

export interface ArchiveAvg {
  /** 'MM-DD' */
  md: string;
  highC: number;
  lowC: number;
  /** 雨天比例 0–1；沒有降雨資料為 null */
  rainyRatio: number | null;
  /** 納入平均的年數 */
  samples: number;
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** 把多年資料依「月-日」平均：高低溫取平均，雨天比例 = 降雨 ≥ 1mm 的年數 / 有降雨資料的年數 */
export function averageArchive(years: ArchiveDay[][]): Record<string, ArchiveAvg> {
  const byMd = new Map<string, ArchiveDay[]>();
  for (const year of years) {
    for (const d of year) {
      const md = d.date.slice(5);
      const list = byMd.get(md);
      if (list) list.push(d);
      else byMd.set(md, [d]);
    }
  }
  const out: Record<string, ArchiveAvg> = {};
  for (const [md, list] of byMd) {
    const withTemp = list.filter((d) => d.highC != null && d.lowC != null);
    if (withTemp.length === 0) continue;
    const precs = list.map((d) => d.precipMm).filter((p): p is number => p != null);
    out[md] = {
      md,
      highC: mean(withTemp.map((d) => d.highC as number)),
      lowC: mean(withTemp.map((d) => d.lowC as number)),
      rainyRatio: precs.length ? precs.filter((p) => p >= RAIN_DAY_MM).length / precs.length : null,
      samples: withTemp.length,
    };
  }
  return out;
}

/** 行程年份往前數 count 年（行程 2026 → [2023, 2024, 2025]） */
export function archiveYears(tripYear: number, count = ARCHIVE_YEAR_COUNT): number[] {
  return Array.from({ length: count }, (_, i) => tripYear - count + i);
}

/** 從行程日期（YYYY-MM-DD）取出最早與最晚的 'MM-DD'；假設同一個日曆年 */
export function archiveRange(dates: string[]): { startMd: string; endMd: string } | null {
  const mds = dates.map((d) => d.slice(5)).sort();
  if (mds.length === 0) return null;
  return { startMd: mds[0], endMd: mds[mds.length - 1] };
}

/* ───────── 預報涵蓋範圍 ───────── */

/** date 是否落在「今天起算 days 天」的預報範圍內 */
export function inForecastWindow(date: string, today: string, days = FORECAST_DAYS): boolean {
  const d = diffDays(today, date);
  return d >= 0 && d < days;
}

/* ───────── 穿著建議 ───────── */

export function clothingAdvice(lowC: number, highC: number, rainPct: number | null = null): string {
  let base: string;
  if (lowC <= 0) base = '發熱衣＋厚羽絨外套＋圍巾手套毛帽';
  else if (lowC <= 3) base = '發熱衣＋羽絨外套＋手套';
  else if (lowC <= 7) base = '發熱衣＋保暖外套，早晚加圍巾';
  else if (lowC <= 12) base = '長袖衣物＋薄外套';
  else base = '輕便長袖，備一件薄外套';
  const extra: string[] = [];
  if (highC - lowC >= 9) extra.push('溫差大，洋蔥式穿搭');
  if (rainPct != null && rainPct >= 50) extra.push('帶折疊傘');
  return [base, ...extra].join('；');
}

/* ───────── 單日天氣：預報 > 往年平均 > 概略值 ───────── */

export type WeatherSource = 'forecast' | 'archive' | 'normal';

export interface RainInfo {
  /** chance=預報降雨機率；ratio=往年雨天比例；approx=概略值 */
  kind: 'chance' | 'ratio' | 'approx';
  pct: number;
}

export interface DayWeather {
  date: string;
  city: CityId;
  source: WeatherSource;
  highC: number;
  lowC: number;
  label: string;
  icon: WeatherIconKey;
  rain: RainInfo | null;
  advice: string;
}

/** 沒有天氣碼時（往年平均、概略值），依降雨傾向描述 */
export function typicalCondition(rainPct: number | null): WmoInfo {
  if (rainPct == null) return { label: '天氣不定', icon: 'cloud' };
  if (rainPct >= 50) return { label: '容易下雨', icon: 'cloud-rain' };
  if (rainPct >= 25) return { label: '晴雨不定', icon: 'cloud-drizzle' };
  return { label: '多半不下雨', icon: 'cloud-sun' };
}

export interface ResolveInput {
  date: string;
  city: CityId;
  forecast?: ForecastData | null;
  /** 以 'MM-DD' 為鍵的往年平均 */
  archive?: Record<string, ArchiveAvg> | null;
}

export function resolveDayWeather({ date, city, forecast, archive }: ResolveInput): DayWeather | null {
  const f = forecast?.days.find((d) => d.date === date);
  if (f) {
    const info = wmoInfo(f.code);
    return {
      date,
      city,
      source: 'forecast',
      highC: Math.round(f.highC),
      lowC: Math.round(f.lowC),
      label: info.label,
      icon: info.icon,
      rain: f.rainPct == null ? null : { kind: 'chance', pct: Math.round(f.rainPct) },
      advice: clothingAdvice(f.lowC, f.highC, f.rainPct),
    };
  }

  const a = archive?.[date.slice(5)];
  if (a) {
    const pct = a.rainyRatio == null ? null : Math.round(a.rainyRatio * 100);
    const info = typicalCondition(pct);
    return {
      date,
      city,
      source: 'archive',
      highC: Math.round(a.highC),
      lowC: Math.round(a.lowC),
      label: info.label,
      icon: info.icon,
      rain: pct == null ? null : { kind: 'ratio', pct },
      advice: clothingAdvice(a.lowC, a.highC, pct),
    };
  }

  const n = DECEMBER_CLIMATE[city];
  if (n) {
    const info = typicalCondition(n.rainChancePct);
    return {
      date,
      city,
      source: 'normal',
      highC: n.highC,
      lowC: n.lowC,
      label: info.label,
      icon: info.icon,
      rain: { kind: 'approx', pct: n.rainChancePct },
      advice: clothingAdvice(n.lowC, n.highC, n.rainChancePct),
    };
  }
  return null;
}

/* ───────── 整趟旅程的天氣資料包（weatherApi.ts 產生、畫面消費） ───────── */

export interface CityWeather {
  forecast: ForecastData | null;
  forecastAt: number | null;
  forecastFromCache: boolean;
  archive: Record<string, ArchiveAvg> | null;
  archiveAt: number | null;
  archiveFromCache: boolean;
  /** 實際取得資料的年份 */
  archiveYears: number[];
}

export type TripWeather = Partial<Record<CityId, CityWeather>>;

export function emptyCityWeather(): CityWeather {
  return {
    forecast: null,
    forecastAt: null,
    forecastFromCache: false,
    archive: null,
    archiveAt: null,
    archiveFromCache: false,
    archiveYears: [],
  };
}

export interface WeatherRowInput {
  date: string;
  city: CityId;
}

export interface WeatherRow {
  date: string;
  city: CityId;
  /** null=連概略值都沒有（該城市不在氣候表） */
  weather: DayWeather | null;
}

export function buildWeatherRows(rows: WeatherRowInput[], data: TripWeather): WeatherRow[] {
  return rows.map(({ date, city }) => {
    const cw = data[city];
    return { date, city, weather: resolveDayWeather({ date, city, forecast: cw?.forecast, archive: cw?.archive }) };
  });
}

export interface WeatherMeta {
  usedForecast: boolean;
  usedArchive: boolean;
  usedNormal: boolean;
  /** 所用預報資料中最舊的取得時間 */
  forecastAt: number | null;
  archiveAt: number | null;
  /** 任何一組資料是離線快取 */
  stale: boolean;
  archiveYears: number[];
}

/** 彙總畫面下方要標示的資料來源與時間（只算「實際被用到」的來源） */
export function summarizeWeather(rows: WeatherRow[], data: TripWeather): WeatherMeta {
  const meta: WeatherMeta = {
    usedForecast: false,
    usedArchive: false,
    usedNormal: false,
    forecastAt: null,
    archiveAt: null,
    stale: false,
    archiveYears: [],
  };
  for (const r of rows) {
    if (!r.weather) continue;
    const cw = data[r.city];
    if (r.weather.source === 'forecast' && cw) {
      meta.usedForecast = true;
      if (cw.forecastAt != null) meta.forecastAt = meta.forecastAt == null ? cw.forecastAt : Math.min(meta.forecastAt, cw.forecastAt);
      if (cw.forecastFromCache) meta.stale = true;
    } else if (r.weather.source === 'archive' && cw) {
      meta.usedArchive = true;
      if (cw.archiveAt != null) meta.archiveAt = meta.archiveAt == null ? cw.archiveAt : Math.min(meta.archiveAt, cw.archiveAt);
      if (cw.archiveFromCache) meta.stale = true;
      for (const y of cw.archiveYears) if (!meta.archiveYears.includes(y)) meta.archiveYears.push(y);
    } else if (r.weather.source === 'normal') {
      meta.usedNormal = true;
    }
  }
  meta.archiveYears.sort();
  return meta;
}

/** 城市座標；不在表內回傳 null */
export function cityCoords(city: CityId): { lat: number; lng: number } | null {
  const c = CITIES[city];
  return c ? { lat: c.lat, lng: c.lng } : null;
}

/** 2023,2024,2025 → '2023–2025'；不連續時用頓號 */
export function formatYears(years: number[]): string {
  if (years.length === 0) return '';
  const sorted = [...years].sort((a, b) => a - b);
  const contiguous = sorted.every((y, i) => i === 0 || y === sorted[i - 1] + 1);
  if (sorted.length === 1) return String(sorted[0]);
  return contiguous ? `${sorted[0]}–${sorted[sorted.length - 1]}` : sorted.join('、');
}
