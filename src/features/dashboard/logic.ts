// 儀表板的純邏輯（階段判斷、現在／下一個行程、提醒排序分組、航班時間解析）。不碰 React 與網路。

import type { ItineraryItem, Reminder, ReminderCategory, TravelerId } from '@/types';
import { TRIP } from '@/data/trip';
import { hhmmToMinutes, tripPhase } from '@/lib/date';
import { participantsOf } from '@/lib/money';

/* ───────── 階段 ───────── */

export type DashPhase = 'before' | 'during' | 'after';

/**
 * 出發前=還沒到去程起飛時刻（日本時間 12/8 凌晨尚未起飛也算出發前）；
 * 回程後=日本日期已過最後一天；其餘為旅途中。
 */
export function resolvePhase(now: Date): DashPhase {
  if (now.getTime() < new Date(TRIP.countdownTarget).getTime()) return 'before';
  const p = tripPhase(TRIP.startDate, TRIP.endDate, now);
  return p === 'before' ? 'during' : p;
}

/* ───────── ISO 字串的「當地」日期與時間 ───────── */

/** '2026-12-08T02:30:00+08:00' → { date: '2026-12-08', time: '02:30' }（取字串上寫的當地時間，不換時區） */
export function isoLocalParts(iso: string): { date: string; time: string } | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(iso);
  return m ? { date: m[1], time: m[2] } : null;
}

/* ───────── 現在／下一個行程 ───────── */

export interface NowNext {
  current: ItineraryItem | null;
  next: ItineraryItem | null;
  /** 今天有排時間的行程數（0=沒有可判斷的行程） */
  timedCount: number;
}

const DEFAULT_DURATION_MIN = 60;

/**
 * 依日本時間的分鐘數找出「現在進行中」與「下一個」行程。
 * - 只看有 time 的項目，已勾選完成的不算
 * - 結束時間：有 endTime 用 endTime；沒有就用下一個有時間項目的開始時間；最後一個預設 60 分鐘
 */
export function nowAndNext(items: ItineraryItem[], nowMin: number): NowNext {
  const timed = items
    .map((it, i) => ({ it, i, start: hhmmToMinutes(it.time) }))
    .filter((x): x is { it: ItineraryItem; i: number; start: number } => x.start != null)
    .sort((a, b) => a.start - b.start || a.i - b.i);

  const ends = timed.map((x, idx) => {
    const explicit = hhmmToMinutes(x.it.endTime);
    if (explicit != null && explicit > x.start) return explicit;
    const nextStart = timed[idx + 1]?.start;
    if (nextStart != null && nextStart > x.start) return nextStart;
    return x.start + DEFAULT_DURATION_MIN;
  });

  let current: ItineraryItem | null = null;
  let next: ItineraryItem | null = null;
  for (let idx = 0; idx < timed.length; idx++) {
    const x = timed[idx];
    if (x.it.done) continue;
    if (x.start <= nowMin && nowMin < ends[idx]) current = x.it;
    else if (x.start > nowMin && next == null) next = x.it;
  }
  return { current, next, timedCount: timed.length };
}

/* ───────── 提醒 ───────── */

/** 使用者自己新增的提醒 id 以 rm- 開頭（store.addReminder 的 uid 前綴） */
export function isCustomReminder(id: string): boolean {
  return id.startsWith('rm-');
}

export type DueStatus = 'none' | 'upcoming' | 'today' | 'overdue';

export function dueStatus(r: Pick<Reminder, 'due' | 'done'>, today: string): DueStatus {
  if (!r.due) return 'none';
  if (r.due === today) return 'today';
  if (r.due < today) return r.done ? 'none' : 'overdue';
  return 'upcoming';
}

/**
 * 置頂提醒：未完成的 high；旅途中當天到期的（任何優先度）也算。
 * 排序：旅途中「今天到期」最前面 → 有到期日者依日期 → 沒有到期日者；同組維持原順序。
 */
export function pinnedReminders(reminders: Reminder[], today: string, during: boolean): Reminder[] {
  const rank = (r: Reminder): number => {
    if (during && r.due === today) return 0;
    return r.due ? 1 : 2;
  };
  return reminders
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => !r.done && (r.priority === 'high' || (during && r.due === today)))
    .sort((a, b) => {
      const ra = rank(a.r);
      const rb = rank(b.r);
      if (ra !== rb) return ra - rb;
      if (ra === 1 && a.r.due !== b.r.due) return (a.r.due as string) < (b.r.due as string) ? -1 : 1;
      return a.i - b.i;
    })
    .map(({ r }) => r);
}

export interface ReminderGroup {
  category: ReminderCategory;
  items: Reminder[];
}

/** 依 order 的分類順序分組；沒有項目的分類不出現；未知分類歸到最後 */
export function groupReminders(reminders: Reminder[], order: ReminderCategory[]): ReminderGroup[] {
  const groups = new Map<ReminderCategory, Reminder[]>();
  for (const cat of order) groups.set(cat, []);
  for (const r of reminders) {
    const list = groups.get(r.category);
    if (list) list.push(r);
    else groups.set(r.category, [r]);
  }
  return [...groups.entries()].filter(([, items]) => items.length > 0).map(([category, items]) => ({ category, items }));
}

export function reminderProgress(reminders: Reminder[]): { done: number; total: number } {
  return { done: reminders.filter((r) => r.done).length, total: reminders.length };
}

/* ───────── 倒數顯示 ───────── */

/** 剩不到一天（且尚未到點）改顯示 時:分:秒 並每秒更新 */
export function isFinalDay(totalMs: number): boolean {
  return totalMs > 0 && totalMs < 86400000;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/* ───────── 兵分兩路：只看這支手機主人的行程 ───────── */

/** 保留全員參加、或參加者包含 owner 的項目 */
export function itemsForTraveler(items: ItineraryItem[], owner: TravelerId): ItineraryItem[] {
  return items.filter((it) => participantsOf(it).includes(owner));
}
