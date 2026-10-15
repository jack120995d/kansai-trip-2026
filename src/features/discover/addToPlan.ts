import type { ItemKind, ItineraryItem, Place, PlaceCategory } from '@/types';
import type { NewItem } from '@/store/useTripStore';
import { hhmmToMinutes } from '@/lib/date';

// 把探索資料庫的地點轉成行程項目：純函式，方便測試。

export const KIND_BY_CATEGORY: Record<PlaceCategory, ItemKind> = {
  sight: 'sight',
  food: 'food',
  shopping: 'shopping',
  experience: 'experience',
};

export const RAW_FOOD_ALERT = '以生食為主：媽媽不吃生食，請先確認有熟食選項';

/** time：HH:mm；空字串或格式錯誤視為沒填 */
export function buildItemFromPlace(place: Place, time?: string): NewItem {
  const t = time && hhmmToMinutes(time) != null ? time.trim() : undefined;
  const item: NewItem = {
    title: place.name,
    kind: KIND_BY_CATEGORY[place.category],
    description: place.summary,
    location: { name: place.name, nameJa: place.nameJa, lat: place.lat, lng: place.lng },
    costBasis: 'person',
    placeId: place.id,
    flexible: true,
    tags: [...place.tags],
  };
  if (t) item.time = t;
  if (place.wiki) item.wiki = place.wiki;
  if (place.priceJPY != null) item.costJPY = place.priceJPY;
  if (place.priceNote) item.costNote = place.priceNote;
  if (place.rawFood) item.alerts = [RAW_FOOD_ALERT];
  return item;
}

/**
 * 依時間決定插入位置：放在第一個「時間比它晚」的項目前面。
 * 沒填時間（或格式錯誤）回傳 undefined，代表接在當天最後面。
 */
export function insertIndexByTime(items: ItineraryItem[], time?: string): number | undefined {
  const t = hhmmToMinutes(time);
  if (t == null) return undefined;
  const idx = items.findIndex((it) => {
    const m = hhmmToMinutes(it.time);
    return m != null && m > t;
  });
  return idx < 0 ? undefined : idx;
}
