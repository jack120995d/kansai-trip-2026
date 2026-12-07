import { afterEach, describe, expect, it, vi } from 'vitest';
import { SEED_DAYS } from '@/data/itinerary';
import type { Expense } from '@/types';
import { STORE_KEY, useTripStore } from './useTripStore';

const historic: Expense = {
  id: 'old-wife', payer: 'wife', amount: 900, currency: 'JPY', category: 'food',
  date: '2026-12-08', createdAt: 1, updatedAt: 2,
};

afterEach(() => vi.unstubAllGlobals());

describe('trip persistence', () => {
  it.each([2, 3])('upgrades the six-day itinerary from version %s and archives edited items', async (version) => {
    const earlier = {
      ...SEED_DAYS[5],
      notes: '自訂備忘',
      items: [
        { id: 'd6-bags', time: '17:20', title: '使用者另約領行李時間', kind: 'hotel' },
        { id: 'it-custom', time: '11:00', title: '自訂景點', kind: 'sight' },
      ],
    };
    const legacyItinerary = { days: [SEED_DAYS[0]], variantByDay: {} };
    let raw = JSON.stringify({
      version,
      state: {
        days: [...SEED_DAYS.slice(0, 5), earlier],
        daysUpdatedAt: 5,
        expenses: [historic],
        legacyItinerary,
        variantByDay: { d4: 'retired' },
      },
    });
    vi.stubGlobal('window', { localStorage: {
      getItem: () => raw,
      setItem: (_name: string, value: string) => { raw = value; },
    } });
    await useTripStore.persist.rehydrate();
    const { days, expenses, buildExport, variantByDay } = useTripStore.getState();
    expect(expenses).toEqual([historic]);
    expect(variantByDay).toEqual({});
    expect(days[5].items.filter(({ id }) => id !== 'it-custom')).toEqual(SEED_DAYS[5].items);
    expect(days[5].items.find(({ id }) => id === 'it-custom')?.title).toBe('自訂景點');
    expect(buildExport().legacyItinerary).toEqual(legacyItinerary);
    expect(buildExport().previousItinerary?.days[5]).toEqual(earlier);
    expect(JSON.parse(raw).version).toBe(4);
  });

  it.each([1, undefined])('loads the old ledger (version %s) even when storage is full', async (version) => {
    const day = {
      ...SEED_DAYS[0],
      items: [
        { id: 'd1-01', title: 'old outbound', kind: 'flight', done: true },
        { id: 'it-custom', title: 'custom stop', kind: 'rest' },
      ],
    };
    let raw = JSON.stringify({ version, state: { days: [day], daysUpdatedAt: 5, expenses: [historic] } });
    const before = raw;
    let full = true;
    const setItem = vi.fn((_name: string, value: string) => {
      if (full) throw new DOMException('full', 'QuotaExceededError');
      raw = value;
    });
    vi.stubGlobal('window', { localStorage: { getItem: () => raw, setItem } });

    await useTripStore.persist.rehydrate();
    const hydrated = useTripStore.getState();
    expect(raw).toBe(before);
    expect(hydrated.expenses).toEqual([historic]);
    expect(hydrated.days[0].items.slice(0, -1)).toEqual(SEED_DAYS[0].items);
    expect(hydrated.days[0].items.at(-1)?.id).toBe('it-custom');
    expect(hydrated.buildExport().legacyItinerary?.days[0]).toEqual(day);

    const draft = { payer: 'me', amount: 200, currency: 'JPY', category: 'food', date: historic.date } as const;
    expect(() => hydrated.addExpense(draft)).toThrow();
    expect(() => hydrated.updateExpense(historic.id, { amount: 1 })).toThrow();
    expect(() => hydrated.deleteExpense(historic.id)).toThrow();
    expect(useTripStore.getState().expenses).toEqual([historic]);

    full = false;
    setItem.mockClear();
    const id = hydrated.addExpense(draft);
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(setItem.mock.calls[0]?.[0]).toBe(STORE_KEY);
    expect(JSON.parse(raw).state.expenses).toEqual(useTripStore.getState().expenses);
    expect(useTripStore.getState().expenses.find((e) => e.id === id)?.splitAmong).toEqual(['me', 'mom']);
    hydrated.deleteExpense(id);
    full = true;
    expect(() => hydrated.restoreExpense(id)).toThrow();
    expect(useTripStore.getState().expenses.find((e) => e.id === id)?.deleted).toBe(true);
    full = false;
    hydrated.restoreExpense(id);
    expect(useTripStore.getState().expenses.find((e) => e.id === id)?.deleted).toBe(false);
  });
});
