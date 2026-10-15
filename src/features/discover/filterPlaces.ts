import type { CityId, DayPlan, Place, PlaceCategory } from '@/types';
import { CITIES } from '@/data/trip';

// 探索頁的篩選邏輯：純函式，不碰 React 與 store，方便單元測試。

export type CityFilter = CityId | 'all';
export type CategoryFilter = PlaceCategory | 'all';

export interface PlaceFilters {
  /** 搜尋框文字：空白分隔的關鍵字全部命中才算符合 */
  query: string;
  city: CityFilter;
  category: CategoryFilter;
  /** 長輩輕鬆：只留 walkLevel === 'easy' */
  easyOnly: boolean;
  /** 媽媽可吃：排除以生食為主的店家 */
  momOk: boolean;
  /** 只看已收藏 */
  favoritesOnly: boolean;
}

export const EMPTY_FILTERS: PlaceFilters = {
  query: '',
  city: 'all',
  category: 'all',
  easyOnly: false,
  momOk: false,
  favoritesOnly: false,
};

/** 探索頁提供的城市篩選（關西機場不放景點，所以不列） */
export const DISCOVER_CITIES: CityId[] = ['kyoto', 'uji', 'nara', 'osaka', 'kobe', 'amanohashidate'];

/** 類別的搜尋同義詞：搜「餐廳」「美食」也要找得到 food */
const CATEGORY_WORDS: Record<PlaceCategory, string> = {
  sight: '景點 景色 參觀',
  food: '美食 餐廳 餐飲 吃',
  shopping: '購物 買 伴手禮',
  experience: '體驗 活動',
};

export function hasActiveFilters(f: PlaceFilters): boolean {
  return (
    f.query.trim() !== '' ||
    f.city !== 'all' ||
    f.category !== 'all' ||
    f.easyOnly ||
    f.momOk ||
    f.favoritesOnly
  );
}

/** 全形半形、大小寫一律抹平，讓「ＵＳＪ」「usj」「USJ」互相找得到 */
function norm(s: string): string {
  return s.normalize('NFKC').toLowerCase();
}

function searchText(p: Place): string {
  const city = CITIES[p.city];
  return norm(
    [
      p.name,
      p.nameJa,
      p.summary,
      p.description ?? '',
      p.tags.join(' '),
      city?.name ?? '',
      city?.nameJa ?? '',
      CATEGORY_WORDS[p.category],
      p.seasonal ?? '',
    ].join(' '),
  );
}

function matchesQuery(p: Place, terms: string[]): boolean {
  if (!terms.length) return true;
  const hay = searchText(p);
  return terms.every((t) => hay.includes(t));
}

/**
 * 已排進行程的地點 id：任一天的項目 placeId 相同，
 * 或項目的日文地名與地點的日文名稱相同（行程種子資料沒有 placeId，靠日文名對應）。
 */
export function plannedPlaceIds(places: Place[], days: DayPlan[]): Set<string> {
  const ids = new Set<string>();
  const nameJas = new Set<string>();
  for (const d of days) {
    for (const it of d.items) {
      if (it.placeId) ids.add(it.placeId);
      const ja = it.location?.nameJa?.trim();
      if (ja) nameJas.add(ja);
    }
  }
  const planned = new Set<string>();
  for (const p of places) {
    if (ids.has(p.id) || nameJas.has(p.nameJa.trim())) planned.add(p.id);
  }
  return planned;
}

export interface FilterInput {
  places: Place[];
  filters: PlaceFilters;
  favorites: string[];
  days: DayPlan[];
}

export interface FilterResult {
  /** 符合條件的地點（維持原資料順序） */
  places: Place[];
  /** 符合條件且有 12 月季節亮點的地點 */
  seasonal: Place[];
  /** 已排進行程的地點 id（針對全部地點計算，不受篩選影響） */
  plannedIds: Set<string>;
}

export function filterPlaces({ places, filters, favorites, days }: FilterInput): FilterResult {
  const terms = norm(filters.query)
    .split(/\s+/)
    .filter(Boolean);
  const fav = new Set(favorites);

  const matched = places.filter((p) => {
    if (filters.city !== 'all' && p.city !== filters.city) return false;
    if (filters.category !== 'all' && p.category !== filters.category) return false;
    if (filters.easyOnly && p.walkLevel !== 'easy') return false;
    if (filters.momOk && p.rawFood) return false;
    if (filters.favoritesOnly && !fav.has(p.id)) return false;
    return matchesQuery(p, terms);
  });

  return {
    places: matched,
    seasonal: matched.filter((p) => !!p.seasonal),
    plannedIds: plannedPlaceIds(places, days),
  };
}
