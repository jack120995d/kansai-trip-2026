import type { ItineraryItem } from '@/types';
import { optimizeOrder, pathLengthKm } from '@/lib/geo';
import { mappedPoint } from './points';
import { SHARED, distinctTracks, trackOf } from './tracks';

/** 動線優化需要的欄位，測試時不必造完整的 ItineraryItem */
export type RouteItem = Pick<ItineraryItem, 'id' | 'location' | 'flexible' | 'participants'>;

export interface RouteOptimizeResult {
  /** 與輸入同長度、同一批 id；沒有座標與固定錨點的項目留在原本的位置 */
  orderedIds: string[];
  /** 優化前，依序經過所有有座標項目的直線總距離（km）；兵分兩路時是各路線的合計 */
  beforeKm: number;
  /** 優化後的直線總距離（km）；沒有改善時等於 beforeKm */
  afterKm: number;
  changed: boolean;
}

/** 至少要省這麼多（km）才算有改善 */
export const MIN_SAVING_KM = 0.1;

interface Located {
  /** 在輸入陣列中的位置 */
  index: number;
  item: RouteItem;
  track: string;
}

/** 一條「連續走下去的動線」：成員依輸入順序相連，movable 的才可以換順序 */
interface View {
  members: Located[];
  movable(l: Located): boolean;
}

/**
 * 動線優化規則：
 * - 有座標且 flexible=true 的項目才可以換順序；其餘有座標的項目是「固定錨點」
 * - 沒有座標的項目（含 location.approx 的概略座標）完全不動（留在原本的位置，不參與距離計算）
 * - 每一段「連續的可調整項目」以前一個錨點為固定起點、下一個錨點為固定終點
 *   （前後沒有錨點就不固定該端），各自用 optimizeOrder 計算
 * - 一段內的新順序填回這一段原本佔用的位置，所以錨點與無座標項目的位置都不變
 *
 * 兵分兩路（有 2 條以上不同的參加者路線）的日子：每條路線自己算一條動線，
 * 成員是「全員項目＋該路線項目」；全員項目一律當固定錨點，只有該路線自己的 flexible 項目能動。
 * 這樣不會把兩組人各走各的站點當成同一條路徑來量距離。
 */
export function optimizeRoute(items: RouteItem[]): RouteOptimizeResult {
  const ids = items.map((it) => it.id);
  const located: Located[] = [];
  items.forEach((item, index) => {
    if (mappedPoint(item.location)) located.push({ index, item, track: trackOf(item) });
  });

  const tracks = distinctTracks(located.map((l) => l.item));
  const views: View[] =
    tracks.length < 2
      ? [{ members: located, movable: (l) => !!l.item.flexible }]
      : tracks.map((t) => ({
          members: located.filter((l) => l.track === SHARED || l.track === t),
          movable: (l: Located) => !!l.item.flexible && l.track === t,
        }));

  const byId = new Map(items.map((it) => [it.id, it]));
  const lengthOf = (order: string[]) =>
    views.reduce((sum, v) => {
      const member = new Set(v.members.map((m) => m.item.id));
      const pts = order.filter((id) => member.has(id)).map((id) => byId.get(id)!.location!);
      return sum + pathLengthKm(pts);
    }, 0);
  const beforeKm = lengthOf(ids);

  const next = ids.slice();
  for (const view of views) {
    const m = view.members;
    let i = 0;
    while (i < m.length) {
      if (!view.movable(m[i])) {
        i++;
        continue;
      }
      // 找出這一段連續的可調整項目 [i, j)
      let j = i;
      while (j < m.length && view.movable(m[j])) j++;

      const start = i > 0 ? m[i - 1] : undefined;
      const end = j < m.length ? m[j] : undefined;
      const segment = m.slice(i, j);

      const pts = [...(start ? [start.item.location!] : []), ...segment.map((l) => l.item.location!), ...(end ? [end.item.location!] : [])];
      const order = optimizeOrder(pts, { fixedStart: !!start, fixedEnd: !!end });

      const offset = start ? 1 : 0;
      const inner = order.filter((k) => k >= offset && k < offset + segment.length).map((k) => k - offset);
      // 防呆：optimizeOrder 回傳的必須是這一段的一個排列，否則保留原順序
      const valid = inner.length === segment.length && new Set(inner).size === segment.length;
      if (valid) {
        segment.forEach((slot, n) => {
          next[slot.index] = segment[inner[n]].item.id;
        });
      }
      i = j;
    }
  }

  const changed = next.some((id, k) => id !== ids[k]);
  if (!changed) return { orderedIds: ids, beforeKm, afterKm: beforeKm, changed: false };
  const afterKm = lengthOf(next);
  // 省不到 MIN_SAVING_KM 的「改善」只是雜訊（直線距離本來就是粗估），不值得讓使用者重排行程
  if (beforeKm - afterKm < MIN_SAVING_KM) return { orderedIds: ids, beforeKm, afterKm: beforeKm, changed: false };
  return { orderedIds: next, beforeKm, afterKm, changed: true };
}

/**
 * 地圖只看到「目前方案」的項目；套用順序時要把完整的 day.items 一起帶上，
 * 避免另一個方案的項目被 reorderItems 擠到最後面。
 * 做法：把新順序填回「目前方案項目」原本佔用的位置，其他項目留在原位。
 */
export function expandOrder(allIds: string[], activeOrderedIds: string[]): string[] {
  const active = new Set(activeOrderedIds);
  let n = 0;
  return allIds.map((id) => (active.has(id) ? (activeOrderedIds[n++] ?? id) : id));
}
