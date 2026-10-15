import { describe, expect, it } from 'vitest';
import type { ItineraryItem } from '@/types';
import {
  buildItem,
  emptyForm,
  formFromItem,
  insertIndexByTime,
  normalizeTime,
  parseCost,
  validateItemForm,
  type BuildContext,
  type ItemFormValues,
} from './itemForm';

const CTX: BuildContext = { hasVariants: false, fallbackPoint: { lat: 35, lng: 135 } };

function form(patch: Partial<ItemFormValues> = {}): ItemFormValues {
  return { ...emptyForm(), title: '測試項目', ...patch };
}

describe('normalizeTime', () => {
  it('normalizes common ways of typing a time', () => {
    expect(normalizeTime('09:30')).toBe('09:30');
    expect(normalizeTime('9:30')).toBe('09:30');
    expect(normalizeTime('0930')).toBe('09:30');
    expect(normalizeTime('930')).toBe('09:30');
    expect(normalizeTime('９：３０')).toBe('09:30');
    expect(normalizeTime(' 23:59 ')).toBe('23:59');
  });

  it('returns empty string for blank and null for invalid', () => {
    expect(normalizeTime('')).toBe('');
    expect(normalizeTime('   ')).toBe('');
    expect(normalizeTime('24:00')).toBeNull();
    expect(normalizeTime('12:60')).toBeNull();
    expect(normalizeTime('abc')).toBeNull();
    expect(normalizeTime('9')).toBeNull();
    expect(normalizeTime('12:3')).toBeNull();
  });
});

describe('parseCost', () => {
  it('parses amounts and distinguishes blank from invalid', () => {
    expect(parseCost('2000')).toBe(2000);
    expect(parseCost('1,200')).toBe(1200);
    expect(parseCost('０')).toBe(0);
    expect(parseCost('')).toBeUndefined();
    expect(parseCost('abc')).toBeNull();
    expect(parseCost('-5')).toBeNull();
  });
});

describe('validateItemForm', () => {
  it('accepts a minimal valid form', () => {
    expect(validateItemForm(form())).toEqual({});
  });

  it('requires a title', () => {
    expect(validateItemForm(form({ title: '   ' })).title).toBeTruthy();
  });

  it('rejects malformed times', () => {
    const e = validateItemForm(form({ time: '25:00', endTime: 'xx' }));
    expect(e.time).toBeTruthy();
    expect(e.endTime).toBeTruthy();
  });

  it('requires the end time to be later than the start time', () => {
    expect(validateItemForm(form({ time: '10:00', endTime: '09:00' })).endTime).toBeTruthy();
    expect(validateItemForm(form({ time: '10:00', endTime: '10:00' })).endTime).toBeTruthy();
    expect(validateItemForm(form({ time: '10:00', endTime: '10:01' })).endTime).toBeUndefined();
    expect(validateItemForm(form({ time: '', endTime: '10:00' })).endTime).toBeTruthy();
  });

  it('rejects a bad cost and an empty participant list', () => {
    expect(validateItemForm(form({ cost: '很貴' })).cost).toBeTruthy();
    expect(validateItemForm(form({ participants: [] })).participants).toBeTruthy();
  });
});

describe('buildItem', () => {
  const base: ItineraryItem = {
    id: 'it-1',
    title: '舊標題',
    kind: 'food',
    time: '12:00',
    location: { name: '舊店', nameJa: '旧店', lat: 34.5, lng: 135.5 },
    alerts: ['媽媽不吃生食'],
    booking: { provider: 'X', status: 'booked' },
    wiki: '某條目',
    done: true,
    tags: ['t1'],
    transport: { mode: 'walk', minutes: 5 },
  };

  it('keeps existing coordinates and untouched fields when editing', () => {
    const out = buildItem({ ...formFromItem(base), title: '新標題', locationName: '新店' }, base, CTX);
    expect(out.title).toBe('新標題');
    expect(out.location).toEqual({ name: '新店', nameJa: '旧店', lat: 34.5, lng: 135.5 });
    expect(out.alerts).toEqual(['媽媽不吃生食']);
    expect(out.booking).toEqual({ provider: 'X', status: 'booked' });
    expect(out.wiki).toBe('某條目');
    expect(out.done).toBe(true);
    expect(out.tags).toEqual(['t1']);
    expect(out.transport).toEqual({ mode: 'walk', minutes: 5 });
    expect('id' in out).toBe(false);
  });

  it('removes the location when both names are cleared', () => {
    const out = buildItem({ ...formFromItem(base), locationName: '', locationNameJa: '' }, base, CTX);
    expect(out.location).toBeUndefined();
  });

  it('uses the fallback point for a new item with a place name, marks it approximate and searches by name', () => {
    const out = buildItem(form({ locationName: '咖啡店' }), undefined, CTX);
    expect(out.location).toEqual({ name: '咖啡店', nameJa: '咖啡店', lat: 35, lng: 135, approx: true });
    expect(buildItem(form(), undefined, CTX).location).toBeUndefined();
  });

  it('stores all-travelers as no participants and a subset as a list', () => {
    expect(buildItem(form(), undefined, CTX).participants).toBeUndefined();
    expect(buildItem(form({ participants: ['mom'] }), undefined, CTX).participants).toEqual(['mom']);
    expect(buildItem(form({ participants: ['wife', 'me'] }), undefined, CTX).participants).toEqual(['me', 'wife']);
  });

  it('converts tips lines, cost and times', () => {
    const out = buildItem(
      form({ tips: ' 帶現金 \n\n  早點到\n', cost: '1,200', costBasis: 'group', time: '930', endTime: '10:45' }),
      undefined,
      CTX,
    );
    expect(out.tips).toEqual(['帶現金', '早點到']);
    expect(out.costJPY).toBe(1200);
    expect(out.costBasis).toBe('group');
    expect(out.time).toBe('09:30');
    expect(out.endTime).toBe('10:45');
  });

  it('drops cost fields when the cost is blank, keeps 0 as free', () => {
    const blank = buildItem(form({ cost: '' }), undefined, CTX);
    expect(blank.costJPY).toBeUndefined();
    expect(blank.costBasis).toBeUndefined();
    expect(buildItem(form({ cost: '0' }), undefined, CTX).costJPY).toBe(0);
  });

  it('only touches the variant when the day has variants', () => {
    const withVariant: ItineraryItem = { ...base, variant: 'A' };
    expect(buildItem({ ...formFromItem(withVariant), variant: '' }, withVariant, CTX).variant).toBe('A');
    expect(buildItem({ ...formFromItem(withVariant), variant: '' }, withVariant, { ...CTX, hasVariants: true }).variant).toBeUndefined();
    expect(buildItem(form({ variant: 'B' }), undefined, { ...CTX, hasVariants: true }).variant).toBe('B');
  });
});

describe('insertIndexByTime', () => {
  const mk = (id: string, time?: string): ItineraryItem => ({ id, title: id, kind: 'sight', time });
  const all = [mk('a', '09:00'), mk('b', '10:00'), mk('hidden', '10:30'), mk('c', '11:00'), mk('d')];

  it('inserts before the first later visible item', () => {
    const active = all.filter((i) => i.id !== 'hidden');
    expect(insertIndexByTime(all, active, '09:30')).toBe(1);
    expect(insertIndexByTime(all, active, '10:15')).toBe(3); // 在 c 前面（c 在完整陣列的索引 3）
    expect(insertIndexByTime(all, active, '08:00')).toBe(0);
  });

  it('appends when nothing is later or no time is given', () => {
    expect(insertIndexByTime(all, all, '23:00')).toBeUndefined();
    expect(insertIndexByTime(all, all, undefined)).toBeUndefined();
    expect(insertIndexByTime(all, all, '')).toBeUndefined();
  });
});
