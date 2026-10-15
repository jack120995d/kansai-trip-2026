import type { DayPlan } from '@/types';
import type { NewItem } from '@/store/useTripStore';
import { typicalPeakLabel } from './koyo';
import type { KoyoSpot } from './types';

// 把紅葉景點排進行程：純函式，方便測試。

export const KOYO_TAG = '紅葉';
export const HARD_WALK_ALERT = '步行負擔較大（階梯或坡道多），請先評估媽媽的體力';

/** 紅葉景點 → 行程項目（kind 一律是景點；placeId 記 koyo id，探索頁就能標示「已在行程」） */
export function buildKoyoItem(spot: KoyoSpot): NewItem {
  const item: NewItem = {
    title: spot.name,
    kind: 'sight',
    description: `${spot.summary}（例年見頃 ${typicalPeakLabel(spot)}，實際請看即時情報）`,
    location: { name: spot.name, nameJa: spot.nameJa, lat: spot.lat, lng: spot.lng },
    costBasis: 'person',
    placeId: spot.id,
    flexible: true,
    tags: [KOYO_TAG],
  };
  if (spot.priceJPY != null) item.costJPY = spot.priceJPY;
  if (spot.priceNote) item.costNote = spot.priceNote;
  if (spot.walkLevel === 'hard') item.alerts = [HARD_WALK_ALERT];
  return item;
}

/**
 * 「加入行程」預設選哪一天：查詢區間內第一個見頃日若剛好是行程的某一天就用那天，否則用第一天。
 * 行程沒有任何一天時回傳空字串。
 */
export function defaultAddDayId(peakDates: string[], days: DayPlan[]): string {
  const first = peakDates[0];
  const hit = first ? days.find((d) => d.date === first) : undefined;
  return (hit ?? days[0])?.id ?? '';
}

/**
 * 已排進行程的紅葉景點 id：項目的 placeId 等於 koyo id 或對應的探索 id，
 * 或項目的日文地名與景點日文名相同（行程種子資料沒有 placeId，靠日文名對應）。
 */
export function plannedKoyoIds(spots: KoyoSpot[], days: DayPlan[]): Set<string> {
  const placeIds = new Set<string>();
  const nameJas = new Set<string>();
  for (const d of days) {
    for (const it of d.items) {
      if (it.placeId) placeIds.add(it.placeId);
      const ja = it.location?.nameJa?.trim();
      if (ja) nameJas.add(ja);
    }
  }
  const planned = new Set<string>();
  for (const s of spots) {
    if (placeIds.has(s.id) || (s.placeId && placeIds.has(s.placeId)) || nameJas.has(s.nameJa.trim())) planned.add(s.id);
  }
  return planned;
}
