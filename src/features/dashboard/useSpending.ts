import { useMemo } from 'react';
import { TRAVELER_IDS } from '@/data/trip';
import { BUDGET_EXCLUDED_CATEGORIES, dayCostJPY, toTWD } from '@/lib/money';
import { useEffectiveRate, useExpenses, useTotalBudgetTWD, type EffectiveRate } from '@/store/selectors';
import { useTripStore } from '@/store/useTripStore';

export interface Spending {
  /** 已花費（換算成台幣，含購物） */
  spentTWD: number;
  /** 計入預算的花費（不含購物） */
  budgetUsedTWD: number;
  perPersonTWD: number;
  count: number;
  budgetTWD: number;
  /** 已花費 / 預算；預算為 0 時為 0 */
  ratio: number;
  /** 行程費用估算總額（日圓、台幣） */
  estimateJPY: number;
  estimateTWD: number;
  rate: EffectiveRate;
}

/** 儀表板共用：支出、預算、行程估算，一次算好 */
export function useSpending(): Spending {
  const expenses = useExpenses();
  const rate = useEffectiveRate();
  const budgetTWD = useTotalBudgetTWD();
  const days = useTripStore((s) => s.days);
  const variantByDay = useTripStore((s) => s.variantByDay);

  return useMemo(() => {
    const spentTWD = expenses.reduce((sum, e) => sum + toTWD(e.amount, e.currency, rate.rate), 0);
    const budgetUsedTWD = expenses
      .filter((e) => !BUDGET_EXCLUDED_CATEGORIES.includes(e.category))
      .reduce((sum, e) => sum + toTWD(e.amount, e.currency, rate.rate), 0);
    const estimateJPY = days.reduce((sum, d) => sum + dayCostJPY(d, variantByDay[d.id]), 0);
    return {
      spentTWD,
      budgetUsedTWD,
      perPersonTWD: spentTWD / TRAVELER_IDS.length,
      count: expenses.length,
      budgetTWD,
      ratio: budgetTWD > 0 ? budgetUsedTWD / budgetTWD : 0,
      estimateJPY,
      estimateTWD: estimateJPY * rate.rate,
      rate,
    };
  }, [expenses, rate, budgetTWD, days, variantByDay]);
}
