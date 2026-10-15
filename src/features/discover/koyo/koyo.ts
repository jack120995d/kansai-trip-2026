import { addDays, dateLabel, diffDays, shortDate } from '@/lib/date';
import type { KoyoDay, KoyoPhase, KoyoPref, KoyoSpot } from './types';

// 紅葉查詢的純邏輯：不碰 React 與 store，方便單元測試。
// 資料是「例年」的 MM-DD，比對時只看月日（'MM-DD' 補零後字串大小就等於日期先後）。

export const KOYO_PREFS: KoyoPref[] = ['kyoto', 'osaka', 'nara', 'hyogo', 'shiga'];

export const PREF_NAME: Record<KoyoPref, string> = {
  kyoto: '京都',
  osaka: '大阪',
  nara: '奈良',
  hyogo: '兵庫',
  shiga: '滋賀',
};

/** 府縣日文全名：kokoto 網址的 pref 參數用 */
export const PREF_NAME_JA: Record<KoyoPref, string> = {
  kyoto: '京都府',
  osaka: '大阪府',
  nara: '奈良県',
  hyogo: '兵庫県',
  shiga: '滋賀県',
};

/** tenki.jp 紅葉頁的府縣代碼 */
const TENKI_CODE: Record<KoyoPref, number> = { shiga: 28, kyoto: 29, osaka: 30, hyogo: 31, nara: 32 };

/** 地區選擇：'all'＝全部關西，否則是被選中的府縣（至少一個） */
export type PrefSelection = 'all' | KoyoPref[];

/** 狀態的顯示名稱（逐日方塊的提示文字、加入行程面板共用） */
export const PHASE_LABEL: Record<KoyoPhase, string> = {
  none: '看不到紅葉',
  early: '轉紅中',
  peak: '見頃',
  late: '散りもみじ（落葉）',
};

/** 一次最多查幾天（含頭尾） */
export const MAX_RANGE_DAYS = 31;
/** 最佳時段搜尋的範圍（每年的 10/15–12/31） */
export const SEASON_START = '10-15';
export const SEASON_END = '12-31';

/** 防呆：日期區間展開的上限，避免不合理輸入造成大迴圈 */
const MAX_EXPAND_DAYS = 366;

// ───────────────── 日期工具 ─────────────────

/** YYYY-MM-DD 且是真實存在的日期（2026-02-30 不算） */
export function isValidDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

/** 'MM-DD' → 'M/D'（例：'11-05' → '11/5'） */
export function formatMonthDay(md: string): string {
  const [m, d] = md.split('-').map(Number);
  return `${m}/${d}`;
}

/** 起訖日（含）之間的每一天；日期無效或結束早於開始回傳空陣列 */
export function eachDate(start: string, end: string): string[] {
  if (!isValidDate(start) || !isValidDate(end)) return [];
  const n = diffDays(start, end);
  if (n < 0) return [];
  return Array.from({ length: Math.min(n, MAX_EXPAND_DAYS) + 1 }, (_, i) => addDays(start, i));
}

/**
 * 檢查查詢區間：回傳給使用者看的錯誤訊息（說明怎麼修），沒問題回傳 null。
 */
export function validateRange(start: string, end: string): string | null {
  if (!start) return '請選擇出發日期';
  if (!end) return '請選擇結束日期';
  if (!isValidDate(start)) return '出發日期格式不正確，請重新選擇';
  if (!isValidDate(end)) return '結束日期格式不正確，請重新選擇';
  const span = diffDays(start, end);
  if (span < 0) return '結束日期不能早於出發日期，請調整其中一個';
  if (span + 1 > MAX_RANGE_DAYS) return `一次最多查 ${MAX_RANGE_DAYS} 天，請縮短區間`;
  return null;
}

/**
 * 日期清單的簡短寫法：單日「12/8（二）」、兩天「12/8（二）、12/9（三）」、
 * 連續三天以上合併成「12/8（二）–12/11（五）」。輸入需已由小到大排序。
 */
export function formatDateList(dates: string[]): string {
  const runs: string[][] = [];
  for (const d of dates) {
    const last = runs[runs.length - 1];
    if (last && diffDays(last[last.length - 1], d) === 1) last.push(d);
    else runs.push([d]);
  }
  const parts: string[] = [];
  for (const r of runs) {
    if (r.length >= 3) parts.push(`${dateLabel(r[0])}–${dateLabel(r[r.length - 1])}`);
    else for (const d of r) parts.push(dateLabel(d));
  }
  return parts.join('、');
}

function rangeLabel(dates: string[]): string {
  return dates.length === 1 ? shortDate(dates[0]) : `${shortDate(dates[0])}–${shortDate(dates[dates.length - 1])}`;
}

// ───────────────── 單一景點、單日狀態 ─────────────────

/**
 * 某景點在某天的狀態：
 * early＝colorStart ≤ 日期 < peakStart（轉紅中）、peak＝peakStart ≤ 日期 ≤ peakEnd（見頃）、
 * late＝peakEnd < 日期 ≤ fallEnd（散りもみじ）、其餘 none。月日套用該日期的年份，所以跨年份結果相同。
 */
export function phaseOn(spot: KoyoSpot, date: string): KoyoPhase {
  if (!isValidDate(date)) return 'none';
  const md = date.slice(5);
  if (md < spot.colorStart || md > spot.fallEnd) return 'none';
  if (md < spot.peakStart) return 'early';
  if (md <= spot.peakEnd) return 'peak';
  return 'late';
}

export interface KoyoEval {
  days: KoyoDay[];
  peakDays: number;
  earlyDays: number;
  lateDays: number;
  /** early + peak + late */
  viewableDays: number;
  /** peak×3 ＋ early×1 ＋ late×1 */
  score: number;
  peakDates: string[];
}

export function evaluate(spot: KoyoSpot, start: string, end: string): KoyoEval {
  const days: KoyoDay[] = eachDate(start, end).map((date) => ({ date, phase: phaseOn(spot, date) }));
  const peakDates = days.filter((d) => d.phase === 'peak').map((d) => d.date);
  const peakDays = peakDates.length;
  const earlyDays = days.filter((d) => d.phase === 'early').length;
  const lateDays = days.filter((d) => d.phase === 'late').length;
  return {
    days,
    peakDays,
    earlyDays,
    lateDays,
    viewableDays: peakDays + earlyDays + lateDays,
    score: peakDays * 3 + earlyDays + lateDays,
    peakDates,
  };
}

/** 一句話狀態：整段都可賞／見頃 12/8–12/10／已過見頃，散りもみじ／還沒到見頃 */
export function describeStatus(ev: KoyoEval): string {
  const total = ev.days.length;
  if (ev.viewableDays === 0) return '這段期間看不到紅葉';
  if (ev.peakDays > 0) {
    if (ev.peakDays === total) return '整段都是見頃';
    const peak = `見頃 ${rangeLabel(ev.peakDates)}`;
    return ev.viewableDays === total ? `整段都可賞，${peak}` : peak;
  }
  const dates = (phase: KoyoPhase) => ev.days.filter((d) => d.phase === phase).map((d) => d.date);
  if (ev.lateDays > 0) return `已過見頃，散りもみじ（${rangeLabel(dates('late'))}）`;
  return `還沒到見頃，轉紅中（${rangeLabel(dates('early'))}）`;
}

// ───────────────── 篩選與查詢 ─────────────────

export function prefIncluded(prefs: PrefSelection, pref: KoyoPref): boolean {
  return prefs === 'all' || prefs.length === 0 || prefs.includes(pref);
}

export interface KoyoFilter {
  prefs: PrefSelection;
  /** 長輩輕鬆：只留 walkLevel === 'easy' */
  easyOnly?: boolean;
  /** 只留有夜間點燈的景點 */
  lightUpOnly?: boolean;
}

export function filterSpots(spots: KoyoSpot[], f: KoyoFilter): KoyoSpot[] {
  return spots.filter((s) => {
    if (!prefIncluded(f.prefs, s.pref)) return false;
    if (f.easyOnly && s.walkLevel !== 'easy') return false;
    if (f.lightUpOnly && !s.lightUp) return false;
    return true;
  });
}

export interface KoyoResult extends KoyoEval {
  spot: KoyoSpot;
}

export interface KoyoQuery extends KoyoFilter {
  start: string;
  end: string;
}

/**
 * 查詢：只回傳區間內至少有一天可賞的景點，依 score、見頃天數由高到低，
 * 同分再依名稱（繁中排序）、最後依 id，確保排序穩定。
 */
export function query(spots: KoyoSpot[], q: KoyoQuery): KoyoResult[] {
  return filterSpots(spots, q)
    .map((spot) => ({ spot, ...evaluate(spot, q.start, q.end) }))
    .filter((r) => r.viewableDays > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.peakDays - a.peakDays ||
        a.spot.name.localeCompare(b.spot.name, 'zh-Hant') ||
        a.spot.id.localeCompare(b.spot.id),
    );
}

// ───────────────── 逐日摘要與最佳日期 ─────────────────

export interface DayCount {
  date: string;
  /** 當天正值見頃的景點數 */
  peakCount: number;
  /** 當天看得到紅葉的景點數（轉紅中＋見頃＋散りもみじ） */
  viewableCount: number;
}

export interface DaySummary {
  days: DayCount[];
  /** 最佳日期（由早到晚）；沒有任何可賞日時為空陣列 */
  bestDates: string[];
  /** bestDates 是依見頃數、可賞數，還是沒有可選的日期 */
  bestBy: 'peak' | 'viewable' | 'none';
}

function countDay(spots: KoyoSpot[], date: string): DayCount {
  let peakCount = 0;
  let viewableCount = 0;
  for (const s of spots) {
    const p = phaseOn(s, date);
    if (p === 'peak') peakCount++;
    if (p !== 'none') viewableCount++;
  }
  return { date, peakCount, viewableCount };
}

/**
 * 逐日統計。最佳日期＝見頃景點數最多的所有日期（同分全部列出）；
 * 整段都沒有見頃時退而用可賞景點數；兩者皆 0 則沒有最佳日期。
 */
export function daySummary(spots: KoyoSpot[], start: string, end: string, prefs: PrefSelection): DaySummary {
  const pool = spots.filter((s) => prefIncluded(prefs, s.pref));
  const days = eachDate(start, end).map((d) => countDay(pool, d));
  const maxPeak = Math.max(0, ...days.map((d) => d.peakCount));
  if (maxPeak > 0) {
    return { days, bestDates: days.filter((d) => d.peakCount === maxPeak).map((d) => d.date), bestBy: 'peak' };
  }
  const maxView = Math.max(0, ...days.map((d) => d.viewableCount));
  if (maxView > 0) {
    return { days, bestDates: days.filter((d) => d.viewableCount === maxView).map((d) => d.date), bestBy: 'viewable' };
  }
  return { days, bestDates: [], bestBy: 'none' };
}

export interface BestWindow {
  start: string;
  end: string;
  /** 視窗內每天見頃景點數的總和 */
  peakTotal: number;
  /** 平均每天幾個景點正值見頃 */
  avgPeakPerDay: number;
}

/**
 * 在 year 年的 10/15–12/31 之間，用與查詢天數相同的視窗滑動，找見頃景點總數最大的起訖日。
 * 同分取最早；沒有任何見頃（或天數不合理）回傳 null。
 */
export function bestWindow(spots: KoyoSpot[], prefs: PrefSelection, length: number, year: number): BestWindow | null {
  const seasonDays = eachDate(`${year}-${SEASON_START}`, `${year}-${SEASON_END}`);
  const len = Math.floor(length);
  if (!Number.isFinite(len) || len < 1 || len > seasonDays.length) return null;
  const pool = spots.filter((s) => prefIncluded(prefs, s.pref));
  if (pool.length === 0) return null;

  const peak = seasonDays.map((d) => countDay(pool, d).peakCount);
  let sum = peak.slice(0, len).reduce((a, b) => a + b, 0);
  let bestSum = sum;
  let bestAt = 0;
  for (let i = 1; i + len <= seasonDays.length; i++) {
    sum += peak[i + len - 1] - peak[i - 1];
    if (sum > bestSum) {
      bestSum = sum;
      bestAt = i;
    }
  }
  if (bestSum <= 0) return null;
  return {
    start: seasonDays[bestAt],
    end: seasonDays[bestAt + len - 1],
    peakTotal: bestSum,
    avgPeakPerDay: bestSum / len,
  };
}

/**
 * 最佳時段是否「明顯」比查詢區間好：時段不同、平均每天至少多 1 個見頃景點，且總數至少多 30%。
 * queryPeakTotal＝查詢區間每天見頃景點數的總和。
 */
export function isNoticeablyBetter(win: BestWindow | null, start: string, end: string, queryPeakTotal: number): boolean {
  if (!win) return false;
  if (win.start === start && win.end === end) return false;
  const len = diffDays(win.start, win.end) + 1;
  const queryAvg = queryPeakTotal / len;
  return win.avgPeakPerDay - queryAvg >= 1 && win.peakTotal >= queryPeakTotal * 1.3;
}

// ───────────────── 地區選擇 ─────────────────

/** 點一下地區 Chip：全部關西與單一府縣互斥；全部取消回到全部、五個全選也視為全部 */
export function togglePref(current: PrefSelection, pref: KoyoPref): PrefSelection {
  if (current === 'all') return [pref];
  if (current.includes(pref)) {
    const rest = current.filter((p) => p !== pref);
    return rest.length === 0 ? 'all' : rest;
  }
  const next = KOYO_PREFS.filter((p) => p === pref || current.includes(p));
  return next.length === KOYO_PREFS.length ? 'all' : next;
}

// ───────────────── 外部連結 ─────────────────

/** kokoto 查詢頁；只選單一府縣時帶 pref（府縣日文全名），其餘情況不帶 */
export function kokotoUrl(start: string, end: string, prefs: PrefSelection): string {
  const base = `https://kokoto.pages.dev/plan/?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}&kind=koyo`;
  if (prefs !== 'all' && prefs.length === 1) return `${base}&pref=${encodeURIComponent(PREF_NAME_JA[prefs[0]])}`;
  return base;
}

/** tenki.jp 該府縣的紅葉即時情報頁 */
export function tenkiUrl(pref: KoyoPref): string {
  return `https://tenki.jp/kouyou/6/${TENKI_CODE[pref]}/`;
}

/** 例年見頃的顯示：11/20–12/5 */
export function typicalPeakLabel(spot: KoyoSpot): string {
  return `${formatMonthDay(spot.peakStart)}–${formatMonthDay(spot.peakEnd)}`;
}
