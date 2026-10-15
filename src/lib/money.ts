import type { Currency, DayPlan, ExpenseCategory, ItineraryItem, TravelerId } from '@/types';

/** 使用者定義的預算「不含購物」：這些類別不計入預算使用率，但仍算在總花費 */
export const BUDGET_EXCLUDED_CATEGORIES: readonly ExpenseCategory[] = ['shopping'];
import { TRAVELER_IDS } from '@/data/trip';

const jpyFmt = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 0 });
const twdFmt = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 });

export function formatJPY(n: number): string {
  return `¥${jpyFmt.format(Math.round(n))}`;
}

export function formatTWD(n: number): string {
  return `NT$${twdFmt.format(Math.round(n))}`;
}

export function formatMoney(n: number, currency: Currency): string {
  return currency === 'JPY' ? formatJPY(n) : formatTWD(n);
}

/** rate = 1 JPY 換多少 TWD */
export function toTWD(amount: number, currency: Currency, rate: number): number {
  return currency === 'TWD' ? amount : amount * rate;
}

export function toJPY(amount: number, currency: Currency, rate: number): number {
  return currency === 'JPY' ? amount : rate > 0 ? amount / rate : 0;
}

export function participantsOf(item: ItineraryItem): TravelerId[] {
  return item.participants && item.participants.length ? item.participants : TRAVELER_IDS;
}

/** 單一項目估算總額（日圓）：每人費用 × 參加人數，或整團一筆 */
export function itemCostJPY(item: ItineraryItem): number {
  if (!item.costJPY) return 0;
  return item.costBasis === 'group' ? item.costJPY : item.costJPY * participantsOf(item).length;
}

/** 依目前選擇的方案，回傳當天實際會走的項目 */
export function activeItems(day: DayPlan, variantId?: string): ItineraryItem[] {
  if (!day.variants?.length) return day.items;
  const v = variantId ?? day.variants[0].id;
  return day.items.filter((it) => !it.variant || it.variant === v);
}

export function dayCostJPY(day: DayPlan, variantId?: string): number {
  return activeItems(day, variantId).reduce((sum, it) => sum + itemCostJPY(it), 0);
}

/** 把使用者輸入的金額字串轉成數字；接受「1,200」「1200.5」，其他回傳 null */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[,\s¥$NT]/gi, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}
