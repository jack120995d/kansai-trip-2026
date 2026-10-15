// 行程日期一律以日本時間（UTC+9）解讀；日期字串格式 YYYY-MM-DD、時間 HH:mm

const WEEKDAY_ZH = ['日', '一', '二', '三', '四', '五', '六'];
const WEEKDAY_JA = ['日', '月', '火', '水', '木', '金', '土'];
const JST_OFFSET_MIN = 9 * 60;

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

export function weekdayIndex(date: string): number {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function weekdayZh(date: string): string {
  return WEEKDAY_ZH[weekdayIndex(date)];
}

export function weekdayJa(date: string): string {
  return WEEKDAY_JA[weekdayIndex(date)];
}

/** 2026-12-08 → 12/8 */
export function shortDate(date: string): string {
  const [, m, d] = parts(date);
  return `${m}/${d}`;
}

/** 2026-12-08 → 12/8（二） */
export function dateLabel(date: string): string {
  return `${shortDate(date)}（${weekdayZh(date)}）`;
}

/** 把任意時刻轉成日本時間的 YYYY-MM-DD */
export function tokyoDate(now: Date = new Date()): string {
  const t = new Date(now.getTime() + (JST_OFFSET_MIN + now.getTimezoneOffset()) * 60000);
  const y = t.getFullYear();
  const m = String(t.getMonth() + 1).padStart(2, '0');
  const d = String(t.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 日本時間當天的分鐘數（0–1439） */
export function tokyoMinutes(now: Date = new Date()): number {
  const utcMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  return (utcMin + JST_OFFSET_MIN) % 1440;
}

/** 'HH:mm' → 分鐘數；格式錯誤回傳 null */
export function hhmmToMinutes(hhmm?: string): number | null {
  if (!hhmm) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function minutesToHHmm(total: number): string {
  const t = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/** 兩個 YYYY-MM-DD 相差幾天（b - a） */
export function diffDays(a: string, b: string): number {
  const [ya, ma, da] = parts(a);
  const [yb, mb, db] = parts(b);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = parts(date);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export interface Countdown {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  past: boolean;
}

export function countdownTo(targetISO: string, now: Date = new Date()): Countdown {
  const totalMs = new Date(targetISO).getTime() - now.getTime();
  const past = totalMs <= 0;
  const abs = Math.abs(totalMs);
  return {
    totalMs,
    past,
    days: Math.floor(abs / 86400000),
    hours: Math.floor((abs % 86400000) / 3600000),
    minutes: Math.floor((abs % 3600000) / 60000),
    seconds: Math.floor((abs % 60000) / 1000),
  };
}

export type TripPhase = 'before' | 'during' | 'after';

export function tripPhase(startDate: string, endDate: string, now: Date = new Date()): TripPhase {
  const today = tokyoDate(now);
  if (today < startDate) return 'before';
  if (today > endDate) return 'after';
  return 'during';
}

/** 'HH:mm'～'HH:mm' 的顯示 */
export function timeRange(time?: string, endTime?: string): string {
  if (!time) return '';
  return endTime ? `${time}–${endTime}` : time;
}

export function formatDuration(minutes?: number): string {
  if (minutes == null || !Number.isFinite(minutes)) return '';
  if (minutes < 60) return `${minutes} 分`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} 小時 ${m} 分` : `${h} 小時`;
}
