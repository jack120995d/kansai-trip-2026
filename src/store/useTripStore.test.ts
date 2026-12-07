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
