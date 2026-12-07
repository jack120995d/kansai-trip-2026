import { describe, expect, it } from 'vitest';
import { SEED_DAYS } from '@/data/itinerary';
import { activeItems } from '@/lib/money';
import type { ItineraryItem } from '@/types';
import { buildSections, buildStops, canWalkWholeDay, groupPins, legBetween, pinKey, sectionKm, sectionPaths, totalKm } from './mapModel';

const mk = (id: string, lat: number | null, lng = 135.0, extra: Partial<ItineraryItem> = {}): ItineraryItem => ({
  id,
  title: id,
  kind: 'sight',
  ...(lat == null ? {} : { location: { name: id, lat, lng } }),
  ...extra,
});

const day = { id: 'dx', dayNumber: 2 };

describe('whole-day walking links', () => {
  it('supports short walks and excludes cross-city legs or planned transit, even without a mapped station', () => {
    const nearby = [mk('a', 35), mk('b', 35.005)];
    expect(canWalkWholeDay(nearby, buildStops(day, nearby))).toBe(true);
    const far = [nearby[0], mk('c', 34.66)];
    expect(canWalkWholeDay(far, buildStops(day, far))).toBe(false);
    const rail = [nearby[0], mk('train', null, 135, { kind: 'transport', transport: { mode: 'train' } }), nearby[1]];
    expect(canWalkWholeDay(rail, buildStops(day, rail))).toBe(false);
  });
});

describe('buildStops', () => {
  it('skips items without coordinates', () => {
    const stops = buildStops(day, [mk('a', 35.0), mk('b', null), mk('c', 35.1)]);
    expect(stops.map((s) => s.items[0].id)).toEqual(['a', 'c']);
    expect(stops.map((s) => s.order)).toEqual([1, 2]);
  });

  it('merges consecutive items that share a coordinate into one stop', () => {
    const stops = buildStops(day, [
      mk('train', 35.0, 135.0, { kind: 'transport', time: '09:00' }),
      mk('shop', 35.0, 135.0, { kind: 'shopping', time: '09:20', endTime: '10:00', done: true }),
      mk('walk', 35.1),
    ]);
    expect(stops).toHaveLength(2);
    expect(stops[0].items.map((i) => i.id)).toEqual(['train', 'shop']);
    expect(stops[0].kind).toBe('shopping'); // 非交通項目代表這一站
    expect(stops[0].title).toBe('shop');
    expect(stops[0].time).toBe('09:00');
    expect(stops[0].endTime).toBe('10:00');
    expect(stops[0].done).toBe(false); // 並非所有合併項目都完成
    expect(stops[1].order).toBe(2);
  });

  it('does not merge the same place when it is visited again later', () => {
    const stops = buildStops(day, [mk('hotel1', 35.0), mk('out', 35.1), mk('hotel2', 35.0)]);
    expect(stops).toHaveLength(3);
    const pins = groupPins(stops);
    expect(pins).toHaveLength(2);
    expect(pins[0].stops.map((s) => s.order)).toEqual([1, 3]);
    expect(pins[0].key).toBe(pinKey({ lat: 35.0, lng: 135.0 }));
  });
});

describe('distances', () => {
  it('computes leg and total distances in order', () => {
    const stops = buildStops(day, [mk('a', 35.0), mk('b', 35.01), mk('c', 35.02)]);
    const leg = legBetween(stops[0].location, stops[1].location);
    expect(leg.km).toBeGreaterThan(1.0);
    expect(leg.km).toBeLessThan(1.2);
    expect(leg.walkMin).toBeGreaterThan(15);
    expect(totalKm(stops)).toBeCloseTo(legBetween(stops[0].location, stops[1].location).km + legBetween(stops[1].location, stops[2].location).km, 9);
  });
});

describe('real seed data', () => {
  it('builds stops for every day without losing located items', () => {
    for (const d of SEED_DAYS) {
      for (const variantId of d.variants?.map((v) => v.id) ?? [undefined]) {
        const items = activeItems(d, variantId);
        const stops = buildStops(d, items);
        const located = items.filter((i) => i.location);
        const label = variantId ? `${d.id} ${variantId}` : d.id;
        expect(stops.flatMap((s) => s.items).map((i) => i.id), label).toEqual(located.map((i) => i.id));
        const mapped = stops.filter((s) => !s.approx);
        expect(mapped.map((s) => s.order), label).toEqual(mapped.map((_, i) => i + 1));
      }
    }
  });
});

describe('兵分兩路 (tracks)', () => {
  const stops2 = buildStops(day, [
    mk('start', 35),
    mk('museum', 34.94, 135.03, { participants: ['me', 'wife'] }),
    mk('far-stop', 35.6, 134.3, { participants: ['mom'] }),
    mk('end', 34.98),
  ]);

  it('does not merge same-coordinate items that belong to different tracks', () => {
    const stops = buildStops(day, [
      mk('a', 35.0, 135.0, { participants: ['mom'] }),
      mk('b', 35.0, 135.0, { participants: ['me', 'wife'] }),
      mk('c', 35.0, 135.0, { participants: ['me', 'wife'] }),
    ]);
    expect(stops.map((s) => s.items.map((i) => i.id))).toEqual([['a'], ['b', 'c']]);
    expect(stops.map((s) => s.track)).toEqual(['mom', 'me,wife']);
  });

  it('treats an all-three-travelers participant list as shared', () => {
    const stops = buildStops(day, [mk('a', 35.0, 135.0, { participants: ['me', 'wife', 'mom'] }), mk('b', 35.1)]);
    expect(stops.map((s) => s.track)).toEqual(['all', 'all']);
    expect(buildSections(stops)).toHaveLength(1);
  });

  it('splits a legacy day into before / two tracks / after, and keeps tracks apart', () => {
    const sections = buildSections(stops2);
    expect(sections.map((s) => s.key)).toEqual(['before', 'track:me,wife', 'track:mom', 'after']);
    for (const sec of sections) {
      if (sec.key.startsWith('track:')) {
        expect(sec.stops.every((s) => s.track === 'all' || s.track === sec.track)).toBe(true);
        expect(sec.from?.key).toBe(sections[0].stops[sections[0].stops.length - 1].key);
      }
    }
    // 媽媽去天橋立（直線約 100 公里外），夫妻留在宇治：兩條路線各自計算，不會接在一起
    const couple = sectionKm(sections[1]);
    const mom = sectionKm(sections[2]);
    expect(couple).toBeLessThan(40);
    expect(mom).toBeGreaterThan(80);
    // 舊算法（把整天站點一路接起來）會大很多
    const naive = stops2.slice(1).reduce((sum, s, i) => sum + legBetween(stops2[i].location, s.location).km, 0);
    expect(totalKm(stops2)).toBeLessThan(naive);
  });

  it('draws one path per track for a split day and one path otherwise', () => {
    const paths = sectionPaths(buildSections(stops2));
    expect(paths).toHaveLength(2);
    expect(paths[0].every((s) => s.track === 'all' || s.track === 'me,wife')).toBe(true);
    expect(paths[1].every((s) => s.track === 'all' || s.track === 'mom')).toBe(true);
    const shared = buildStops(day, [mk('start', 35), mk('end', 35.01)]);
    expect(sectionPaths(buildSections(shared))).toEqual([shared]);
  });
});

describe('approximate locations (位置未定)', () => {
  const ap = (id: string, lat = 35.0, lng = 135.0, extra: Partial<ItineraryItem> = {}): ItineraryItem =>
    ({ id, title: id, kind: 'food', location: { name: id, lat, lng, approx: true }, ...extra }) as ItineraryItem;

  it('keeps approx items as stops but gives them no map number and never merges them', () => {
    const stops = buildStops(day, [mk('a', 35.0), ap('x', 35.5, 135.5), ap('y', 35.5, 135.5), mk('b', 35.1)]);
    expect(stops.map((s) => s.items[0].id)).toEqual(['a', 'x', 'y', 'b']);
    expect(stops.map((s) => s.approx)).toEqual([false, true, true, false]);
    expect(stops.map((s) => s.order)).toEqual([1, 0, 0, 2]); // 地圖編號只算有位置的站
  });

  it('does not merge a real item into a neighbouring approx item at the same coordinates', () => {
    const stops = buildStops(day, [ap('x', 35.0, 135.0), mk('a', 35.0, 135.0)]);
    expect(stops).toHaveLength(2);
  });

  it('leaves approx stops out of pins, distances and drawn paths', () => {
    const stops = buildStops(day, [mk('a', 35.0), ap('x', 36.0, 136.0), mk('b', 35.01)]);
    expect(groupPins(stops).map((p) => p.stops[0].items[0].id)).toEqual(['a', 'b']);
    // 距離只有 a→b，不會繞到遠方的 x
    expect(totalKm(stops)).toBeCloseTo(legBetween(stops[0].location, stops[2].location).km, 9);
    const paths = sectionPaths(buildSections(stops));
    expect(paths).toHaveLength(1);
    expect(paths[0].map((s) => s.items[0].id)).toEqual(['a', 'b']);
  });

  it('keeps approx stops in split-day sections without using them as the fork point', () => {
    const stops = buildStops(day, [
      mk('s', 35.0),
      ap('x', 36.0, 136.0),
      mk('c1', 35.1, 135.1, { participants: ['me', 'wife'] }),
      mk('m1', 35.5, 135.5, { participants: ['mom'] }),
    ]);
    const sections = buildSections(stops);
    expect(sections.map((s) => s.key)).toEqual(['before', 'track:me,wife', 'track:mom']);
    expect(sections[1].from?.items[0].id).toBe('s'); // 分岔點是最後一個「有位置」的共同站，不是 x
    expect(sections[0].stops.map((s) => s.items[0].id)).toEqual(['s', 'x']);
  });
});
