import type { ItineraryItem, TravelerId } from '@/types';
import { TRAVELER_IDS } from '@/data/trip';

// 「兵分兩路」的日子（例如 Day 2）：同一天有不同人各走各的行程。
// 每個項目依參加者歸入一條「路線（track）」；全員參加的項目（沒設 participants，或三人都在）屬於 SHARED。
// 地圖上不能把不同路線的站點接成同一條線，否則會畫出來回跳動的假路徑與誇張的距離。

export const SHARED = 'all';

/** 項目所屬的路線：SHARED，或排序後的參加者 id（例如 'mom'、'me,wife'） */
export function trackOf(item: Pick<ItineraryItem, 'participants'>): string {
  const p = item.participants;
  if (!p || p.length === 0) return SHARED;
  const set = new Set(p);
  if (TRAVELER_IDS.every((id) => set.has(id))) return SHARED;
  return [...set].sort().join(',');
}

/** 非 SHARED 的路線，依第一次出現的順序 */
export function distinctTracks(items: Pick<ItineraryItem, 'participants'>[]): string[] {
  const out: string[] = [];
  for (const it of items) {
    const t = trackOf(it);
    if (t !== SHARED && !out.includes(t)) out.push(t);
  }
  return out;
}

/** 顯示名稱：'mom' → 媽媽、'me,wife' → 我和太太 */
export function trackLabel(key: string, nameOf: (id: TravelerId) => string): string {
  if (key === SHARED) return '全員一起';
  const names = key.split(',').map((id) => nameOf(id as TravelerId));
  return names.length === 2 ? names.join('和') : names.join('、');
}
