import { describe, expect, it } from 'vitest';
import type { ItineraryItem, Place } from '@/types';
import { KIND_BY_CATEGORY, RAW_FOOD_ALERT, buildItemFromPlace, insertIndexByTime } from './addToPlan';

const BASE: Place = {
  id: 'pl-test',
  name: '測試店',
  nameJa: 'テスト店',
  city: 'osaka',
  category: 'food',
  summary: '一句話介紹',
  tags: ['a', 'b'],
  lat: 34.67,
  lng: 135.5,
  walkLevel: 'easy',
  priceJPY: 1200,
  priceNote: '約 ¥1,200',
  wiki: 'テスト',
};

function it_(id: string, time?: string): ItineraryItem {
  return { id, title: id, kind: 'sight', time };
}

describe('buildItemFromPlace', () => {
  it('maps the place onto an itinerary item', () => {
    const item = buildItemFromPlace(BASE, '12:30');
    expect(item).toMatchObject({
      title: '測試店',
      kind: 'food',
      time: '12:30',
      location: { name: '測試店', nameJa: 'テスト店', lat: 34.67, lng: 135.5 },
      wiki: 'テスト',
      costJPY: 1200,
      costBasis: 'person',
      placeId: 'pl-test',
      flexible: true,
      tags: ['a', 'b'],
    });
    expect(item.alerts).toBeUndefined();
  });

  it('copies tags instead of sharing the array', () => {
    const item = buildItemFromPlace(BASE);
    expect(item.tags).not.toBe(BASE.tags);
  });

  it('maps every category to the matching item kind', () => {
    expect(KIND_BY_CATEGORY).toEqual({ sight: 'sight', food: 'food', shopping: 'shopping', experience: 'experience' });
    expect(buildItemFromPlace({ ...BASE, category: 'shopping' }).kind).toBe('shopping');
  });

  it('adds the raw-food alert only for rawFood places', () => {
    expect(buildItemFromPlace({ ...BASE, rawFood: true }).alerts).toEqual([RAW_FOOD_ALERT]);
    expect(buildItemFromPlace({ ...BASE, rawFood: false }).alerts).toBeUndefined();
  });

  it('omits time when empty or malformed, keeps 0 yen for free places', () => {
    expect('time' in buildItemFromPlace(BASE, '')).toBe(false);
    expect('time' in buildItemFromPlace(BASE, '25:99')).toBe(false);
    expect('time' in buildItemFromPlace(BASE, undefined)).toBe(false);
    expect(buildItemFromPlace({ ...BASE, priceJPY: 0 }).costJPY).toBe(0);
    expect('costJPY' in buildItemFromPlace({ ...BASE, priceJPY: undefined })).toBe(false);
  });
});

describe('insertIndexByTime', () => {
  const items = [it_('a', '09:00'), it_('b', '12:00'), it_('c'), it_('d', '15:30')];

  it('puts the new item before the first later item', () => {
    expect(insertIndexByTime(items, '10:00')).toBe(1);
    expect(insertIndexByTime(items, '08:00')).toBe(0);
    expect(insertIndexByTime(items, '13:00')).toBe(3);
  });

  it('puts an equal time after the existing item', () => {
    expect(insertIndexByTime(items, '12:00')).toBe(3);
  });

  it('appends when there is no later item, no time, or a bad time', () => {
    expect(insertIndexByTime(items, '18:00')).toBeUndefined();
    expect(insertIndexByTime(items, '')).toBeUndefined();
    expect(insertIndexByTime(items, undefined)).toBeUndefined();
    expect(insertIndexByTime(items, 'abc')).toBeUndefined();
    expect(insertIndexByTime([], '10:00')).toBeUndefined();
  });
});
