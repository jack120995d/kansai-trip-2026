import { describe, expect, it } from 'vitest';
import type { DayPlan, Expense, TravelerId } from '@/types';
import { SEED_DAYS } from '@/data/itinerary';
import { dayCostJPY } from '@/lib/money';
import {
  applyTransfers,
  byCategory,
  byDate,
  byPayer,
  computeSettlement,
  dateBucketKind,
  dayIdForDate,
  describeRate,
  estimatedTotalJPY,
  filterExpenses,
  groupByDate,
  minimalTransfers,
  normalizeSplit,
  sharersOf,
  summarize,
  totalTWD,
} from './stats';

const RATE = 0.2;
let seq = 0;

function ex(p: Partial<Expense> & Pick<Expense, 'amount' | 'payer'>): Expense {
  seq += 1;
  return {
    id: `ex-${seq}`,
    currency: 'TWD',
    category: 'food',
    date: '2026-12-09',
    createdAt: seq,
    updatedAt: seq,
    ...p,
  };
}

function sumRecord(r: Record<TravelerId, number>): number {
  return r.me + r.wife + r.mom;
}

describe('totals with mixed currency', () => {
  it('converts JPY at the given rate and adds TWD as-is', () => {
    const list = [ex({ amount: 10000, currency: 'JPY', payer: 'me' }), ex({ amount: 500, payer: 'wife' })];
    // 10000 * 0.2 + 500
    expect(totalTWD(list, RATE)).toBeCloseTo(2500, 6);
  });

  it('can exclude categories (used to compare with the itinerary estimate)', () => {
    const list = [
      ex({ amount: 1000, payer: 'me', category: 'flight' }),
      ex({ amount: 2000, payer: 'me', category: 'lodging' }),
      ex({ amount: 300, payer: 'me', category: 'food' }),
    ];
    expect(totalTWD(list, RATE, { exclude: ['flight', 'lodging'] })).toBe(300);
  });

  it('summarizes budget, remaining and per-person average', () => {
    const list = [ex({ amount: 15000, currency: 'JPY', payer: 'me' }), ex({ amount: 600, payer: 'mom' })];
    const sum = summarize(list, RATE, 10000, 3);
    expect(sum.totalTWD).toBeCloseTo(3600, 6);
    expect(sum.remainingTWD).toBeCloseTo(6400, 6);
    expect(sum.perPersonTWD).toBeCloseTo(1200, 6);
    expect(sum.ratio).toBeCloseTo(0.36, 6);
    expect(sum.overBudget).toBe(false);
    expect(summarize(list, RATE, 3000, 3).overBudget).toBe(true);
    expect(summarize(list, RATE, 0, 3).ratio).toBe(0);
  });
});

describe('deleted tombstones are ignored everywhere', () => {
  const live1 = ex({ amount: 900, payer: 'me', category: 'food' });
  const dead = ex({ amount: 5000, payer: 'wife', category: 'shopping', deleted: true });
  const list = [live1, dead];

  it('totals, categories, payers, dates, groups, filters', () => {
    expect(totalTWD(list, RATE)).toBe(900);
    expect(byCategory(list, RATE).map((c) => c.category)).toEqual(['food']);
    expect(byPayer(list, RATE).find((p) => p.payer === 'wife')?.paidTWD).toBe(0);
    expect(byDate(list, RATE).reduce((s, b) => s + b.count, 0)).toBe(1);
    expect(groupByDate(list, RATE).flatMap((g) => g.items)).toEqual([live1]);
    expect(filterExpenses(list, { category: 'all', payer: 'all' })).toEqual([live1]);
  });

  it('settlement does not count the deleted expense', () => {
    const s = computeSettlement(list, RATE);
    expect(s.paid.wife).toBe(0);
    expect(s.paid.me).toBe(900);
  });
});

describe('date buckets', () => {
  it('puts dates before 12/8 into pre-trip and after 12/14 into post-trip', () => {
    expect(dateBucketKind('2026-12-07')).toBe('pre');
    expect(dateBucketKind('2026-10-01')).toBe('pre');
    expect(dateBucketKind('2026-12-08')).toBe('day');
    expect(dateBucketKind('2026-12-14')).toBe('day');
    expect(dateBucketKind('2026-12-15')).toBe('post');
  });

  it('lists pre-trip only when it has spending, always lists the 7 trip days', () => {
    const none = byDate([], RATE);
    expect(none.map((b) => b.label)).toEqual([
      '12/8（二）',
      '12/9（三）',
      '12/10（四）',
      '12/11（五）',
      '12/12（六）',
      '12/13（日）',
      '12/14（一）',
    ]);

    const list = [
      ex({ amount: 20000, currency: 'JPY', payer: 'me', date: '2026-11-20', category: 'flight' }),
      ex({ amount: 3000, payer: 'me', date: '2026-12-08' }),
      ex({ amount: 500, payer: 'wife', date: '2026-12-08' }),
      ex({ amount: 100, payer: 'mom', date: '2026-12-15' }),
    ];
    const buckets = byDate(list, RATE);
    expect(buckets[0]).toMatchObject({ kind: 'pre', label: '行前', count: 1 });
    expect(buckets[0].twd).toBeCloseTo(4000, 6);
    expect(buckets[1]).toMatchObject({ date: '2026-12-08', count: 2, twd: 3500 });
    expect(buckets.at(-1)).toMatchObject({ kind: 'post', label: '行程後', count: 1, twd: 100 });
    expect(buckets).toHaveLength(9);
  });

  it('maps a date to the itinerary day id', () => {
    expect(dayIdForDate('2026-12-08', SEED_DAYS)).toBe(SEED_DAYS[0].id);
    expect(dayIdForDate('2026-11-01', SEED_DAYS)).toBeUndefined();
  });
});

describe('category and payer breakdown', () => {
  const list = [
    ex({ amount: 600, payer: 'me', category: 'food' }),
    ex({ amount: 300, payer: 'wife', category: 'transport' }),
    ex({ amount: 100, payer: 'wife', category: 'food' }),
  ];

  it('sorts categories by amount and percentages add up to 1', () => {
    const cats = byCategory(list, RATE);
    expect(cats.map((c) => c.category)).toEqual(['food', 'transport']);
    expect(cats[0]).toMatchObject({ twd: 700, count: 2 });
    expect(cats.reduce((s, c) => s + c.pct, 0)).toBeCloseTo(1, 9);
  });

  it('reports what each person paid, including people who paid nothing', () => {
    const payers = byPayer(list, RATE);
    expect(payers.map((p) => p.payer)).toEqual(['me', 'wife', 'mom']);
    expect(payers.map((p) => p.paidTWD)).toEqual([600, 400, 0]);
  });
});

describe('split rules', () => {
  it('defaults to all three travelers and treats an empty array like unset', () => {
    expect(sharersOf({})).toEqual(['me', 'wife', 'mom']);
    expect(sharersOf({ splitAmong: [] })).toEqual(['me', 'wife', 'mom']);
    expect(sharersOf({ splitAmong: ['wife', 'me'] })).toEqual(['me', 'wife']);
  });

  it('does not store splitAmong when everyone is selected', () => {
    expect(normalizeSplit(['mom', 'me', 'wife'])).toBeUndefined();
    expect(normalizeSplit(['wife', 'me'])).toEqual(['me', 'wife']);
  });
});

describe('settlement', () => {
  it('splits a subset only among the chosen people', () => {
    // 我先付 3000，只有我和太太分攤（媽媽沒吃）
    const s = computeSettlement([ex({ amount: 3000, payer: 'me', splitAmong: ['me', 'wife'] })], RATE);
    expect(s.owed).toEqual({ me: 1500, wife: 1500, mom: 0 });
    expect(s.net).toEqual({ me: 1500, wife: -1500, mom: 0 });
    expect(s.transfers).toEqual([{ from: 'wife', to: 'me', amountTWD: 1500 }]);
    expect(s.settled).toBe(false);
  });

  it('nets everyone back to zero after following the transfers', () => {
    const list = [
      ex({ amount: 9000, payer: 'me' }),
      ex({ amount: 4200, currency: 'JPY', payer: 'wife', splitAmong: ['wife', 'mom'] }),
      ex({ amount: 1234, payer: 'mom', splitAmong: ['me'] }),
      ex({ amount: 100, payer: 'me' }), // 100 / 3 除不盡
    ];
    const s = computeSettlement(list, 0.2137);
    expect(sumRecord(s.net)).toBe(0);
    expect(applyTransfers(s.net, s.transfers)).toEqual({ me: 0, wife: 0, mom: 0 });
    expect(s.transfers.length).toBeLessThanOrEqual(2);
  });

  it('keeps the sum at exactly zero when rounding drifts', () => {
    // 100 元三人均分：每人 33.33，淨額四捨五入會差 1 元，必須被補平
    const s = computeSettlement([ex({ amount: 100, payer: 'me' })], RATE);
    expect(sumRecord(s.net)).toBe(0);
    expect(applyTransfers(s.net, s.transfers)).toEqual({ me: 0, wife: 0, mom: 0 });
  });

  it('suggests no transfer when everyone already paid their share', () => {
    const list = [ex({ amount: 300, payer: 'me' }), ex({ amount: 300, payer: 'wife' }), ex({ amount: 300, payer: 'mom' })];
    const s = computeSettlement(list, RATE);
    expect(s.net).toEqual({ me: 0, wife: 0, mom: 0 });
    expect(s.transfers).toEqual([]);
    expect(s.settled).toBe(true);
  });

  it('is settled when there are no expenses at all', () => {
    expect(computeSettlement([], RATE).settled).toBe(true);
  });

  it('uses the fewest transfers for three people', () => {
    // 一人墊全部：兩筆
    const s1 = computeSettlement([ex({ amount: 3000, payer: 'me' })], RATE);
    expect(s1.transfers).toHaveLength(2);
    expect(s1.transfers.every((t) => t.to === 'me')).toBe(true);
    // 有一人剛好打平：只要一筆
    expect(minimalTransfers({ me: 500, wife: -500, mom: 0 })).toEqual([{ from: 'wife', to: 'me', amountTWD: 500 }]);
    // 欠最多的人付給收最多的人
    expect(minimalTransfers({ me: 700, wife: -300, mom: -400 })).toEqual([
      { from: 'mom', to: 'me', amountTWD: 400 },
      { from: 'wife', to: 'me', amountTWD: 300 },
    ]);
  });
});

describe('list grouping and filtering', () => {
  const a = ex({ amount: 100, payer: 'me', date: '2026-12-08', category: 'food', createdAt: 10 });
  const b = ex({ amount: 200, payer: 'wife', date: '2026-12-10', category: 'transport', createdAt: 20 });
  const c = ex({ amount: 300, payer: 'me', date: '2026-12-10', category: 'food', createdAt: 30 });
  const list = [a, b, c];

  it('groups by date newest first, latest entry first inside a day', () => {
    const groups = groupByDate(list, RATE);
    expect(groups.map((g) => g.date)).toEqual(['2026-12-10', '2026-12-08']);
    expect(groups[0].items.map((e) => e.id)).toEqual([c.id, b.id]);
    expect(groups[0].twd).toBe(500);
  });

  it('filters by category and payer', () => {
    expect(filterExpenses(list, { category: 'food', payer: 'all' }).map((e) => e.id)).toEqual([a.id, c.id]);
    expect(filterExpenses(list, { category: 'food', payer: 'me' })).toHaveLength(2);
    expect(filterExpenses(list, { category: 'transport', payer: 'me' })).toEqual([]);
    expect(filterExpenses(list, { category: 'all', payer: 'wife' }).map((e) => e.id)).toEqual([b.id]);
  });
});

describe('itinerary estimate', () => {
  it('treats the first variant as the default and sums every day', () => {
    const base = estimatedTotalJPY(SEED_DAYS, {});
    expect(base).toBeGreaterThan(0);
    expect(base).toBe(SEED_DAYS.reduce((s, d) => s + dayCostJPY(d), 0));
    const withVariants = SEED_DAYS.find((d) => d.variants?.length);
    expect(withVariants).toBeDefined();
    const first = withVariants?.variants?.[0].id ?? '';
    expect(estimatedTotalJPY(SEED_DAYS, { [withVariants?.id ?? '']: first })).toBe(base);
  });

  it('changes when another variant is chosen', () => {
    const day: DayPlan = {
      id: 'dx',
      date: '2026-12-14',
      dayNumber: 7,
      title: 't',
      summary: 's',
      city: 'osaka',
      walkLevel: 'easy',
      variants: [
        { id: 'A', label: 'A' },
        { id: 'B', label: 'B' },
      ],
      items: [
        { id: 'i1', title: 'shared', kind: 'food', costJPY: 1000, costBasis: 'group' },
        { id: 'i2', title: 'a', kind: 'shopping', costJPY: 2000, costBasis: 'group', variant: 'A' },
        { id: 'i3', title: 'b', kind: 'rest', costJPY: 500, costBasis: 'group', variant: 'B' },
      ],
    };
    expect(estimatedTotalJPY([day], {})).toBe(3000); // 預設第一個方案
    expect(estimatedTotalJPY([day], { dx: 'A' })).toBe(3000);
    expect(estimatedTotalJPY([day], { dx: 'B' })).toBe(1500);
  });
});

describe('rate description', () => {
  it('labels the three rate sources', () => {
    expect(describeRate({ rate: 0.2134, source: 'manual' }).sourceLabel).toBe('手動');
    expect(describeRate({ rate: 0.2134, source: 'fallback' }).sourceLabel).toBe('預設值');
    const live = describeRate({ rate: 0.2134, source: 'live', fetchedAt: Date.now(), provider: 'open.er-api.com' });
    expect(live.sourceLabel).toBe('即時');
    expect(live.rateText).toBe('1 JPY = 0.2134 TWD');
    expect(live.detail).toContain('open.er-api.com');
  });
});
