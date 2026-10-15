import { describe, expect, it } from 'vitest';
import type { DayPlan, Place } from '@/types';
import {
  DISCOVER_CITIES,
  EMPTY_FILTERS,
  filterPlaces,
  hasActiveFilters,
  plannedPlaceIds,
  type PlaceFilters,
} from './filterPlaces';

function mk(over: Partial<Place> & Pick<Place, 'id'>): Place {
  return {
    name: over.id,
    nameJa: `${over.id}-ja`,
    city: 'kyoto',
    category: 'sight',
    summary: '',
    tags: [],
    lat: 35,
    lng: 135.5,
    walkLevel: 'moderate',
    ...over,
  };
}

const P_SHRINE = mk({
  id: 'pl-shrine',
  name: '伏見稻荷',
  nameJa: '伏見稲荷大社',
  city: 'kyoto',
  category: 'sight',
  summary: '千本鳥居',
  tags: ['神社', '世界遺產'],
  walkLevel: 'hard',
  seasonal: '12 月初仍有殘楓',
});
const P_SUSHI = mk({
  id: 'pl-sushi',
  name: '道頓堀迴轉壽司',
  nameJa: '大起水産',
  city: 'osaka',
  category: 'food',
  summary: '新鮮握壽司',
  tags: ['壽司'],
  walkLevel: 'easy',
  rawFood: true,
});
const P_TOFU = mk({
  id: 'pl-tofu',
  name: '湯豆腐',
  nameJa: '順正',
  city: 'kyoto',
  category: 'food',
  summary: '熟食湯豆腐，媽媽可吃',
  tags: ['豆腐', '熟食'],
  walkLevel: 'easy',
  rawFood: false,
});
const P_PARK = mk({
  id: 'pl-park',
  name: '奈良公園',
  nameJa: '奈良公園',
  city: 'nara',
  category: 'sight',
  summary: '小鹿',
  tags: ['自然景觀'],
  walkLevel: 'easy',
  seasonal: '冬季鹿群較活躍',
});
const P_OUTLET = mk({
  id: 'pl-outlet',
  name: '臨空城 Outlet',
  nameJa: 'りんくうプレミアム・アウトレット',
  city: 'osaka',
  category: 'shopping',
  summary: 'ＵＳＪ 附近購物',
  tags: ['Outlet'],
  walkLevel: 'moderate',
});
const ALL = [P_SHRINE, P_SUSHI, P_TOFU, P_PARK, P_OUTLET];

function day(id: string, items: DayPlan['items']): DayPlan {
  return { id, date: '2026-12-08', dayNumber: 1, title: id, summary: '', city: 'kyoto', walkLevel: 'easy', items };
}

const NO_DAYS: DayPlan[] = [];

function run(filters: Partial<PlaceFilters>, favorites: string[] = [], days: DayPlan[] = NO_DAYS, places = ALL) {
  return filterPlaces({ places, filters: { ...EMPTY_FILTERS, ...filters }, favorites, days });
}
const ids = (r: ReturnType<typeof run>) => r.places.map((p) => p.id);

describe('filterPlaces: basic conditions', () => {
  it('returns everything in the original order when no filter is active', () => {
    expect(ids(run({}))).toEqual(ALL.map((p) => p.id));
  });

  it('filters by city', () => {
    expect(ids(run({ city: 'osaka' }))).toEqual(['pl-sushi', 'pl-outlet']);
    expect(ids(run({ city: 'kobe' }))).toEqual([]);
  });

  it('filters by category', () => {
    expect(ids(run({ category: 'food' }))).toEqual(['pl-sushi', 'pl-tofu']);
    expect(ids(run({ category: 'experience' }))).toEqual([]);
  });

  it('easyOnly keeps only walkLevel easy', () => {
    expect(ids(run({ easyOnly: true }))).toEqual(['pl-sushi', 'pl-tofu', 'pl-park']);
  });

  it('momOk drops rawFood places but keeps unset and false', () => {
    const r = run({ momOk: true });
    expect(ids(r)).not.toContain('pl-sushi');
    expect(ids(r)).toContain('pl-tofu'); // rawFood: false
    expect(ids(r)).toContain('pl-shrine'); // rawFood 未設定
    expect(ids(r)).toHaveLength(4);
  });

  it('favoritesOnly keeps only favorited ids and ignores unknown ids', () => {
    expect(ids(run({ favoritesOnly: true }, ['pl-park', 'pl-ghost']))).toEqual(['pl-park']);
    expect(ids(run({ favoritesOnly: true }, []))).toEqual([]);
  });

  it('combines every condition with AND', () => {
    const r = run({ city: 'osaka', category: 'food', easyOnly: true, momOk: true });
    expect(ids(r)).toEqual([]); // 大阪的 food 只有 sushi，但它是生食
    const r2 = run({ city: 'kyoto', category: 'food', easyOnly: true, momOk: true, favoritesOnly: true }, ['pl-tofu']);
    expect(ids(r2)).toEqual(['pl-tofu']);
  });
});

describe('filterPlaces: text search', () => {
  it('matches name, Japanese name, summary, tags and city name', () => {
    expect(ids(run({ query: '伏見' }))).toEqual(['pl-shrine']);
    expect(ids(run({ query: '稲荷' }))).toEqual(['pl-shrine']);
    expect(ids(run({ query: '小鹿' }))).toEqual(['pl-park']);
    expect(ids(run({ query: '壽司' }))).toEqual(['pl-sushi']);
    expect(ids(run({ query: '奈良' }))).toEqual(['pl-park']);
  });

  it('matches category synonyms', () => {
    expect(ids(run({ query: '餐廳' }))).toEqual(['pl-sushi', 'pl-tofu']);
  });

  it('requires every whitespace-separated term to match', () => {
    expect(ids(run({ query: '京都 豆腐' }))).toEqual(['pl-tofu']);
    expect(ids(run({ query: '京都 壽司' }))).toEqual([]);
    expect(ids(run({ query: '京都　豆腐' }))).toEqual(['pl-tofu']); // 全形空白
  });

  it('ignores case and full/half width differences', () => {
    expect(ids(run({ query: 'usj' }))).toEqual(['pl-outlet']);
    expect(ids(run({ query: 'OUTLET' }))).toEqual(['pl-outlet']);
  });

  it('treats blank query as no query', () => {
    expect(ids(run({ query: '   ' }))).toHaveLength(ALL.length);
  });

  it('applies the query on top of other filters', () => {
    expect(ids(run({ query: '京都', category: 'sight' }))).toEqual(['pl-shrine']);
  });
});

describe('filterPlaces: seasonal and planned', () => {
  it('seasonal list follows the filtered result, not the whole database', () => {
    expect(run({}).seasonal.map((p) => p.id)).toEqual(['pl-shrine', 'pl-park']);
    expect(run({ city: 'nara' }).seasonal.map((p) => p.id)).toEqual(['pl-park']);
    expect(run({ city: 'osaka' }).seasonal).toEqual([]);
  });

  it('marks places already in the itinerary by placeId', () => {
    const days = [day('d1', [{ id: 'i1', title: 'x', kind: 'food', placeId: 'pl-tofu' }])];
    expect(run({}, [], days).plannedIds).toEqual(new Set(['pl-tofu']));
  });

  it('marks places already in the itinerary by Japanese name', () => {
    const days = [
      day('d1', [{ id: 'i1', title: '奈良公園', kind: 'sight', location: { name: '奈良公園', nameJa: '奈良公園', lat: 1, lng: 1 } }]),
      day('d2', [{ id: 'i2', title: 'x', kind: 'sight', location: { name: 'x', nameJa: '別的地方', lat: 1, lng: 1 } }]),
    ];
    expect(plannedPlaceIds(ALL, days)).toEqual(new Set(['pl-park']));
  });

  it('plannedIds is not affected by the active filters', () => {
    const days = [day('d1', [{ id: 'i1', title: 'x', kind: 'food', placeId: 'pl-tofu' }])];
    expect(run({ city: 'osaka' }, [], days).plannedIds.has('pl-tofu')).toBe(true);
  });

  it('does not mutate its inputs', () => {
    const before = JSON.stringify(ALL);
    const filters = { ...EMPTY_FILTERS, query: '京都', momOk: true };
    const filtersBefore = JSON.stringify(filters);
    filterPlaces({ places: ALL, filters, favorites: ['pl-park'], days: NO_DAYS });
    expect(JSON.stringify(ALL)).toBe(before);
    expect(JSON.stringify(filters)).toBe(filtersBefore);
  });
});

describe('hasActiveFilters', () => {
  it('is false for the default filters and for whitespace-only query', () => {
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, query: '  ' })).toBe(false);
  });

  it('is true when any single condition is set', () => {
    const cases: Partial<PlaceFilters>[] = [
      { query: 'a' },
      { city: 'nara' },
      { category: 'food' },
      { easyOnly: true },
      { momOk: true },
      { favoritesOnly: true },
    ];
    for (const c of cases) expect(hasActiveFilters({ ...EMPTY_FILTERS, ...c })).toBe(true);
  });
});

describe('DISCOVER_CITIES', () => {
  it('lists the six cities without the airport', () => {
    expect(DISCOVER_CITIES).toHaveLength(6);
    expect(DISCOVER_CITIES).not.toContain('kix');
  });
});
