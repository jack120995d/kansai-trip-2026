import { useMemo } from 'react';
import { useTripStore } from './useTripStore';
import { FALLBACK_RATE, TRAVELER_IDS } from '@/data/trip';
import type { DayPlan, Expense, TravelerId } from '@/types';
import { activeItems } from '@/lib/money';

export type RateSource = 'manual' | 'live' | 'fallback';

export interface EffectiveRate {
  /** 1 JPY = rate TWD */
  rate: number;
  source: RateSource;
  fetchedAt?: number;
  provider?: string;
}

export function useEffectiveRate(): EffectiveRate {
  const manual = useTripStore((s) => s.settings.manualRate);
  const cache = useTripStore((s) => s.rateCache);
  return useMemo(() => {
    if (manual && manual > 0) return { rate: manual, source: 'manual' };
    if (cache) return { rate: cache.value, source: 'live', fetchedAt: cache.fetchedAt, provider: cache.source };
    return { rate: FALLBACK_RATE, source: 'fallback' };
  }, [manual, cache]);
}

/** 未刪除的支出 */
export function useExpenses(): Expense[] {
  const all = useTripStore((s) => s.expenses);
  return useMemo(() => all.filter((e) => !e.deleted), [all]);
}

export function useTotalBudgetTWD(): number {
  const per = useTripStore((s) => s.settings.budgetPerPersonTWD);
  return per * TRAVELER_IDS.length;
}

export function useTravelerName(): (id: TravelerId) => string {
  const names = useTripStore((s) => s.settings.travelerNames);
  return (id) => names[id] ?? id;
}

export function useDay(dayId: string | undefined): DayPlan | undefined {
  return useTripStore((s) => s.days.find((d) => d.id === dayId));
}

/** 當天依選定方案過濾後的項目 */
export function useActiveItems(day: DayPlan | undefined) {
  const variant = useTripStore((s) => (day ? s.variantByDay[day.id] : undefined));
  return useMemo(() => (day ? activeItems(day, variant) : []), [day, variant]);
}
