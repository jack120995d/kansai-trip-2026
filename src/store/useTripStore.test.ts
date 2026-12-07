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
  it('brings the final schedule to phones that installed the first six-day release', async () => {
    const lastDay = SEED_DAYS[5];
    const missing = new Set(['d6-kuromon', 'd6-lunch', 'd6-yasaka', 'd6-dinner']);
    const items = lastDay.items.filter((item) => !missing.has(item.id)).map((item) => {
      if (item.id === 'd6-checkout') return { ...item, time: '09:30', done: true };
      if (item.id === 'd6-bags') return { ...item, time: '17:20', description: '使用者另約領行李時間' };
      if (item.id === 'd6-nankai') return { ...item, time: '18:15' };
      return item;
    });
    let raw = JSON.stringify({
      version: 2,
      state: {
        days: [...SEED_DAYS.slice(0, 5), { ...lastDay, items, notes: '自訂備忘' }],
        daysUpdatedAt: 5,
        expenses: [historic],
      },
    });
    vi.stubGlobal('window', { localStorage: {
      getItem: () => raw,
      setItem: (_name: string, value: string) => { raw = value; },
    } });
    await useTripStore.persist.rehydrate();
    const { days, expenses } = useTripStore.getState();
    expect(expenses).toEqual([historic]);
    const updated = days[5];
    expect(updated.notes).toBe('自訂備忘');
    expect(updated.items.map(({ id }) => id)).toEqual(lastDay.items.map(({ id }) => id));
    expect(updated.items.find(({ id }) => id === 'd6-checkout')).toMatchObject({ time: '10:00', done: true });
    expect(updated.items.find(({ id }) => id === 'd6-nankai')).toMatchObject({ time: '18:00' });
    expect(updated.items.find(({ id }) => id === 'd6-bags')).toMatchObject({ time: '17:20', description: '使用者另約領行李時間' });
    expect(JSON.parse(raw).version).toBe(3);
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
