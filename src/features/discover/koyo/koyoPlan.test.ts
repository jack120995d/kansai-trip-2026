import { describe, expect, it } from 'vitest';
import type { DayPlan, ItineraryItem } from '@/types';
import { HARD_WALK_ALERT, KOYO_TAG, buildKoyoItem, defaultAddDayId, plannedKoyoIds } from './koyoPlan';
import type { KoyoSpot } from './types';

const SPOT: KoyoSpot = {
  id: 'ky-test',
  name: '測試寺',
  nameJa: 'テスト寺',
  pref: 'kyoto',
  area: '京都・東山',
  lat: 35.01,
  lng: 135.78,
  colorStart: '11-10',
  peakStart: '11-20',
  peakEnd: '12-05',
  fallEnd: '12-12',
  leaf: 'momiji',
  tags: ['夜楓'],
  walkLevel: 'easy',
  summary: '一句話介紹',
  priceJPY: 500,
  priceNote: '約 ¥500／人',
};

function day(id: string, date: string, items: ItineraryItem[] = []): DayPlan {
  return { id, date, dayNumber: 1, title: id, summary: '', city: 'kyoto', walkLevel: 'easy', items };
}

describe('buildKoyoItem', () => {
  it('maps the spot onto a flexible sightseeing item tagged 紅葉', () => {
    const item = buildKoyoItem(SPOT);
    expect(item).toMatchObject({
      title: '測試寺',
      kind: 'sight',
      location: { name: '測試寺', nameJa: 'テスト寺', lat: 35.01, lng: 135.78 },
      costJPY: 500,
      costNote: '約 ¥500／人',
      costBasis: 'person',
      placeId: 'ky-test',
      flexible: true,
      tags: [KOYO_TAG],
    });
    expect(item.description).toContain('一句話介紹');
    expect(item.description).toContain('11/20–12/5');
    expect(item.alerts).toBeUndefined();
  });

  it('omits cost fields when the spot has no price, keeps 0 yen for free spots', () => {
    const noPrice = buildKoyoItem({ ...SPOT, priceJPY: undefined, priceNote: undefined });
    expect('costJPY' in noPrice).toBe(false);
    expect('costNote' in noPrice).toBe(false);
    expect(buildKoyoItem({ ...SPOT, priceJPY: 0 }).costJPY).toBe(0);
  });

  it('warns about hard walking only for hard spots', () => {
    expect(buildKoyoItem({ ...SPOT, walkLevel: 'hard' }).alerts).toEqual([HARD_WALK_ALERT]);
    expect(buildKoyoItem({ ...SPOT, walkLevel: 'moderate' }).alerts).toBeUndefined();
  });
});

describe('defaultAddDayId', () => {
  const days = [day('d1', '2026-12-08'), day('d2', '2026-12-09'), day('d3', '2026-12-10')];

  it('uses the trip day matching the first peak date', () => {
    expect(defaultAddDayId(['2026-12-09', '2026-12-10'], days)).toBe('d2');
  });

  it('falls back to Day 1 when the first peak date is not a trip day', () => {
    expect(defaultAddDayId(['2026-11-25'], days)).toBe('d1');
  });

  it('falls back to Day 1 when there is no peak date', () => {
    expect(defaultAddDayId([], days)).toBe('d1');
  });

  it('returns an empty id when the itinerary has no days', () => {
    expect(defaultAddDayId(['2026-12-09'], [])).toBe('');
  });
});

describe('plannedKoyoIds', () => {
  const other: KoyoSpot = { ...SPOT, id: 'ky-other', nameJa: '別の寺', placeId: 'pl-other' };
  const item = (over: Partial<ItineraryItem>): ItineraryItem => ({ id: 'it', title: 't', kind: 'sight', ...over });

  it('matches by koyo id, by linked places id, or by Japanese name', () => {
    const third: KoyoSpot = { ...SPOT, id: 'ky-third', nameJa: '三つ目寺' };
    const days = [
      day('d1', '2026-12-08', [
        item({ placeId: 'ky-test' }),
        item({ placeId: 'pl-other' }),
        item({ location: { name: 'x', nameJa: ' 三つ目寺 ', lat: 0, lng: 0 } }),
      ]),
    ];
    expect([...plannedKoyoIds([SPOT, other, third], days)].sort()).toEqual(['ky-other', 'ky-test', 'ky-third']);
  });

  it('is empty when nothing matches', () => {
    expect(plannedKoyoIds([SPOT], [day('d1', '2026-12-08', [item({ title: '別的' })])]).size).toBe(0);
  });
});
