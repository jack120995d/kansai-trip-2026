import type { DayPlan, Expense, ExpenseCategory, TravelerId } from '@/types';
import { LEGACY_TRAVELER_IDS, TRAVELER_IDS, TRIP } from '@/data/trip';
import { addDays, dateLabel, diffDays } from '@/lib/date';
import { BUDGET_EXCLUDED_CATEGORIES, dayCostJPY, toTWD } from '@/lib/money';

// 記帳頁用的純函式：彙總、分組、結算。全部以「台幣」為共同單位（JPY 依傳入匯率換算）。
// 所有彙總函式自己會略過已刪除（墓碑）的支出，呼叫端傳原始清單或過濾後的清單都安全。

export const DEFAULT_EXPENSE_SHARERS = TRAVELER_IDS;
export const EXPENSE_TRAVELER_IDS = LEGACY_TRAVELER_IDS;

export const CATEGORY_ORDER: ExpenseCategory[] = ['food', 'transport', 'lodging', 'tickets', 'shopping', 'flight', 'other'];

/** 行程內估算（交通、餐飲、門票）不含的類別：拿來對照估算時要排除 */
export const NON_ITINERARY_CATEGORIES: ExpenseCategory[] = ['flight', 'lodging'];

function live(list: readonly Expense[]): Expense[] {
  return list.filter((e) => !e.deleted);
}

export function expenseTWD(e: Expense, rate: number): number {
  return toTWD(e.amount, e.currency, rate);
}

/** 這筆支出的分攤者；未設定（或空陣列）=三人均分 */
export function sharersOf(e: Pick<Expense, 'splitAmong'>): TravelerId[] {
  const picked = e.splitAmong ? EXPENSE_TRAVELER_IDS.filter((id) => e.splitAmong?.includes(id)) : [];
  return picked.length ? picked : EXPENSE_TRAVELER_IDS;
}

/** 表單勾選結果 → 要存的 splitAmong：全選時回傳 undefined（代表三人均分），否則依固定順序回傳 */
export function normalizeSplit(selected: readonly TravelerId[]): TravelerId[] | undefined {
  const ordered = EXPENSE_TRAVELER_IDS.filter((id) => selected.includes(id));
  return ordered.length === EXPENSE_TRAVELER_IDS.length ? undefined : ordered;
}

export function totalTWD(list: readonly Expense[], rate: number, opts?: { exclude?: readonly ExpenseCategory[] }): number {
  let sum = 0;
  for (const e of live(list)) {
    if (opts?.exclude?.includes(e.category)) continue;
    sum += expenseTWD(e, rate);
  }
  return sum;
}

/* ───────── 摘要 ───────── */

export interface Summary {
  count: number;
  /** 全部花費（含購物） */
  totalTWD: number;
  /** 計入預算的花費（不含購物） */
  budgetUsedTWD: number;
  /** 購物另計 */
  shoppingTWD: number;
  budgetTWD: number;
  remainingTWD: number;
  /** 計入預算的花費 / 預算；預算為 0 時為 0 */
  ratio: number;
  perPersonTWD: number;
  overBudget: boolean;
}

export function summarize(list: readonly Expense[], rate: number, budgetTWD: number, people: number = DEFAULT_EXPENSE_SHARERS.length): Summary {
  const items = live(list);
  const total = totalTWD(items, rate);
  const used = totalTWD(items, rate, { exclude: BUDGET_EXCLUDED_CATEGORIES });
  return {
    count: items.length,
    totalTWD: total,
    budgetUsedTWD: used,
    shoppingTWD: total - used,
    budgetTWD,
    remainingTWD: budgetTWD - used,
    ratio: budgetTWD > 0 ? used / budgetTWD : 0,
    perPersonTWD: people > 0 ? total / people : 0,
    overBudget: used > budgetTWD,
  };
}

/** 全程行程估算（日圓）：每天依選定方案加總 */
export function estimatedTotalJPY(days: readonly DayPlan[], variantByDay: Record<string, string>): number {
  return days.reduce((sum, d) => sum + dayCostJPY(d, variantByDay[d.id]), 0);
}

/* ───────── 依類別 ───────── */

export interface CategoryStat {
  category: ExpenseCategory;
  twd: number;
  count: number;
  /** 佔總額比例 0–1 */
  pct: number;
}

export function byCategory(list: readonly Expense[], rate: number): CategoryStat[] {
  const acc = new Map<ExpenseCategory, { twd: number; count: number }>();
  let total = 0;
  for (const e of live(list)) {
    const v = expenseTWD(e, rate);
    total += v;
    const cur = acc.get(e.category) ?? { twd: 0, count: 0 };
    cur.twd += v;
    cur.count += 1;
    acc.set(e.category, cur);
  }
  return [...acc.entries()]
    .map(([category, v]) => ({ category, twd: v.twd, count: v.count, pct: total > 0 ? v.twd / total : 0 }))
    .sort((a, b) => b.twd - a.twd || CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category));
}

/* ───────── 依日期 ───────── */

export type DateBucketKind = 'pre' | 'day' | 'post';

/** 日期落在哪一段：開始日之前=行前、結束日之後=行程後；YYYY-MM-DD 字串可直接比大小 */
export function dateBucketKind(date: string, start: string = TRIP.startDate, end: string = TRIP.endDate): DateBucketKind {
  if (date < start) return 'pre';
  if (date > end) return 'post';
  return 'day';
}

export interface DateBucket {
  key: string;
  kind: DateBucketKind;
  /** 'day' 才有 */
  date?: string;
  label: string;
  twd: number;
  count: number;
}

/** 行前（有支出才列）→ 行程每一天（沒支出也列）→ 行程後（有支出才列） */
export function byDate(list: readonly Expense[], rate: number, start: string = TRIP.startDate, end: string = TRIP.endDate): DateBucket[] {
  const pre: DateBucket = { key: 'pre', kind: 'pre', label: '行前', twd: 0, count: 0 };
  const post: DateBucket = { key: 'post', kind: 'post', label: '行程後', twd: 0, count: 0 };
  const dayCount = Math.max(0, diffDays(start, end)) + 1;
  const days: DateBucket[] = Array.from({ length: dayCount }, (_, i) => {
    const date = addDays(start, i);
    return { key: date, kind: 'day', date, label: dateLabel(date), twd: 0, count: 0 };
  });
  const dayByDate = new Map(days.map((d) => [d.date, d]));

  for (const e of live(list)) {
    const kind = dateBucketKind(e.date, start, end);
    const bucket = kind === 'pre' ? pre : kind === 'post' ? post : dayByDate.get(e.date);
    if (!bucket) continue;
    bucket.twd += expenseTWD(e, rate);
    bucket.count += 1;
  }
  return [...(pre.count ? [pre] : []), ...days, ...(post.count ? [post] : [])];
}

/** 依日期找行程 dayId；不在行程內回傳 undefined */
export function dayIdForDate(date: string, days: readonly DayPlan[]): string | undefined {
  return days.find((d) => d.date === date)?.id;
}

/* ───────── 依付款人 ───────── */

export interface PayerStat {
  payer: TravelerId;
  paidTWD: number;
  count: number;
  pct: number;
}

export function byPayer(list: readonly Expense[], rate: number): PayerStat[] {
  const items = live(list);
  const total = totalTWD(items, rate);
  return EXPENSE_TRAVELER_IDS.map((payer) => {
    const mine = items.filter((e) => e.payer === payer);
    const paidTWD = totalTWD(mine, rate);
    return { payer, paidTWD, count: mine.length, pct: total > 0 ? paidTWD / total : 0 };
  });
}

/* ───────── 分帳結算 ───────── */

export interface Transfer {
  from: TravelerId;
  to: TravelerId;
  amountTWD: number;
}

export interface Settlement {
  /** 每人實際付出（台幣，未四捨五入） */
  paid: Record<TravelerId, number>;
  /** 每人應分攤（台幣，未四捨五入） */
  owed: Record<TravelerId, number>;
  /** 淨額（整數台幣）：正=別人欠他、負=他欠別人；三人加總恆為 0 */
  net: Record<TravelerId, number>;
  transfers: Transfer[];
  settled: boolean;
}

function zeroRecord(): Record<TravelerId, number> {
  return { me: 0, wife: 0, mom: 0 };
}

export function computeSettlement(list: readonly Expense[], rate: number): Settlement {
  const paid = zeroRecord();
  const owed = zeroRecord();
  for (const e of live(list)) {
    const amt = expenseTWD(e, rate);
    const sharers = sharersOf(e);
    paid[e.payer] += amt;
    for (const id of sharers) owed[id] += amt / sharers.length;
  }

  // 淨額先四捨五入成整數台幣；加總若因進位差 1–2 元，補在絕對值最大的人身上，確保加總精確為 0
  const raw = zeroRecord();
  const net = zeroRecord();
  for (const id of EXPENSE_TRAVELER_IDS) {
    raw[id] = paid[id] - owed[id];
    net[id] = Math.round(raw[id]) || 0;
  }
  const drift = EXPENSE_TRAVELER_IDS.reduce((s, id) => s + net[id], 0);
  if (drift !== 0) {
    const biggest = [...EXPENSE_TRAVELER_IDS].sort((a, b) => Math.abs(raw[b]) - Math.abs(raw[a]))[0];
    net[biggest] -= drift;
  }

  const transfers = minimalTransfers(net);
  return { paid, owed, net, transfers, settled: transfers.length === 0 };
}

/**
 * 由淨額產生轉帳建議：每次讓「欠最多的人」付給「該收最多的人」。
 * 三人情況下這個貪婪法就是最少筆數（最多 2 筆；有人淨額為 0 或兩人互相抵銷時只要 1 筆）。
 */
export function minimalTransfers(net: Record<TravelerId, number>): Transfer[] {
  const debtors = EXPENSE_TRAVELER_IDS.filter((id) => net[id] < 0).map((id) => ({ id, left: -net[id] }));
  const creditors = EXPENSE_TRAVELER_IDS.filter((id) => net[id] > 0).map((id) => ({ id, left: net[id] }));
  const out: Transfer[] = [];
  while (debtors.length && creditors.length) {
    debtors.sort((a, b) => b.left - a.left);
    creditors.sort((a, b) => b.left - a.left);
    const d = debtors[0];
    const c = creditors[0];
    const amountTWD = Math.min(d.left, c.left);
    if (amountTWD > 0) out.push({ from: d.id, to: c.id, amountTWD });
    d.left -= amountTWD;
    c.left -= amountTWD;
    if (d.left <= 0) debtors.shift();
    if (c.left <= 0) creditors.shift();
  }
  return out;
}

/** 照轉帳建議結清後的淨額（測試與驗算用，正常結算結果應全為 0） */
export function applyTransfers(net: Record<TravelerId, number>, transfers: readonly Transfer[]): Record<TravelerId, number> {
  const after = { ...net };
  for (const t of transfers) {
    after[t.from] += t.amountTWD;
    after[t.to] -= t.amountTWD;
  }
  return after;
}

/* ───────── 清單分組與篩選 ───────── */

export interface DateGroup {
  date: string;
  items: Expense[];
  twd: number;
}

/** 依日期分組：日期新到舊；同一天內最後記的在最上面 */
export function groupByDate(list: readonly Expense[], rate: number): DateGroup[] {
  const map = new Map<string, Expense[]>();
  for (const e of live(list)) {
    const arr = map.get(e.date);
    if (arr) arr.push(e);
    else map.set(e.date, [e]);
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
    .map(([date, items]) => ({
      date,
      items: [...items].sort((a, b) => b.createdAt - a.createdAt),
      twd: totalTWD(items, rate),
    }));
}

export interface ExpenseFilter {
  category: ExpenseCategory | 'all';
  payer: TravelerId | 'all';
}

export function filterExpenses(list: readonly Expense[], f: ExpenseFilter): Expense[] {
  return live(list).filter((e) => (f.category === 'all' || e.category === f.category) && (f.payer === 'all' || e.payer === f.payer));
}

/* ───────── 匯率說明 ───────── */

export interface RateLike {
  rate: number;
  source: 'manual' | 'live' | 'fallback';
  fetchedAt?: number;
  provider?: string;
}

/** 5/9 14:05 這種短格式（裝置本地時間） */
export function formatClock(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function describeRate(r: RateLike): { rateText: string; sourceLabel: string; detail: string } {
  const rateText = `1 JPY = ${r.rate.toFixed(4)} TWD`;
  if (r.source === 'manual') return { rateText, sourceLabel: '手動', detail: '使用你在設定裡填的匯率' };
  if (r.source === 'live') {
    const when = r.fetchedAt ? `${formatClock(r.fetchedAt)} 更新` : '已更新';
    return { rateText, sourceLabel: '即時', detail: r.provider ? `${r.provider}・${when}` : when };
  }
  return { rateText, sourceLabel: '預設值', detail: '尚未取得即時匯率，連上網路後會自動更新，也可在設定手動輸入' };
}
