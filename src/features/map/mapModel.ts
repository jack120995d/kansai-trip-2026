import type { DayPlan, GeoPoint, ItemKind, ItineraryItem } from '@/types';
import { haversineKm, walkMinutes, type LatLng } from '@/lib/geo';
import { SHARED, distinctTracks, trackOf } from './tracks';

// 地圖頁的純資料層：把行程項目整理成「站點」與「圖釘」，不依賴 Leaflet／DOM，方便單元測試。

/** 一個停留點。連續相同座標（且同一路線）的項目，例如到站＋出站，合併成同一站 */
export interface Stop {
  key: string;
  dayId: string;
  dayNumber: number;
  /** 地圖上的第幾站（從 1 起算，合併後重新編號）；位置未定的站點不上地圖，order 為 0 */
  order: number;
  items: ItineraryItem[];
  location: GeoPoint;
  kind: ItemKind;
  title: string;
  time?: string;
  endTime?: string;
  /** 合併的項目全部完成才算完成 */
  done: boolean;
  /** 兵分兩路時所屬的路線；全員一起是 SHARED（見 tracks.ts） */
  track: string;
  /** 座標只是概略（location.approx）：清單照常列出、導航照常，但不畫標記、不連線、不算距離 */
  approx: boolean;
}

/** 地圖上的一個標記；同座標的站點（例如當天回到飯店兩次）共用一個圖釘 */
export interface Pin {
  key: string;
  lat: number;
  lng: number;
  stops: Stop[];
}

export interface Leg {
  km: number;
  walkMin: number;
}

const SAME_COORD = 1e-6; // 約 0.1 公尺

function sameCoord(a: LatLng, b: LatLng): boolean {
  return Math.abs(a.lat - b.lat) < SAME_COORD && Math.abs(a.lng - b.lng) < SAME_COORD;
}

/** 合併後的站點以哪個項目的類型代表：優先挑非交通項目（到站的交通只是過路） */
function representative(items: ItineraryItem[]): ItineraryItem {
  return items.find((it) => it.kind !== 'transport') ?? items[0];
}

/**
 * 把一天（已依方案過濾）的項目轉成站點：略過沒有座標的項目，
 * 連續（略過無座標項目後相鄰）、座標相同、且同一路線的項目合併成一站。
 */
export function buildStops(day: Pick<DayPlan, 'id' | 'dayNumber'>, items: ItineraryItem[]): Stop[] {
  const groups: ItineraryItem[][] = [];
  for (const it of items) {
    if (!it.location) continue;
    const last = groups[groups.length - 1];
    // 概略座標（approx）的項目彼此位置不明，不合併
    const mergeable = last && !last[0].location!.approx && !it.location.approx;
    if (mergeable && sameCoord(last[0].location!, it.location) && trackOf(last[0]) === trackOf(it)) last.push(it);
    else groups.push([it]);
  }
  let mapped = 0;
  return groups.map((group) => {
    const rep = representative(group);
    const approx = !!group[0].location!.approx;
    return {
      key: `${day.id}:${group[0].id}`,
      dayId: day.id,
      dayNumber: day.dayNumber,
      order: approx ? 0 : ++mapped,
      approx,
      items: group,
      location: group[0].location!,
      kind: rep.kind,
      title: rep.title,
      time: group[0].time,
      endTime: group[group.length - 1].endTime,
      done: group.every((it) => !!it.done),
      track: trackOf(group[0]),
    };
  });
}

export function pinKey(p: LatLng): string {
  return `pin:${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
}

/** 依座標把站點分組成圖釘，保留第一次出現的順序 */
export function groupPins(stops: Stop[]): Pin[] {
  const map = new Map<string, Pin>();
  for (const s of stops) {
    if (s.approx) continue; // 位置未定：不畫標記
    const key = pinKey(s.location);
    const hit = map.get(key);
    if (hit) hit.stops.push(s);
    else map.set(key, { key, lat: s.location.lat, lng: s.location.lng, stops: [s] });
  }
  return [...map.values()];
}

// ───────── 兵分兩路 ─────────

/** 一條連續的動線：站點依序相連，才能算距離、畫線、串成 Google 地圖路線 */
export interface Section {
  key: string;
  /** SHARED 或某條路線 */
  track: string;
  stops: Stop[];
  /** 分岔前的最後一站：路線第一站的距離從這裡算起 */
  from?: Stop;
}

/**
 * 把一天的站點切成可以各自連線的區段。
 * 沒有兵分兩路（路線少於 2 條）就是單一區段；
 * 兵分兩路時：分岔前（共同）→ 每條路線各一段（含中途的共同站）→ 會合後（共同）。
 */
export function buildSections(stops: Stop[]): Section[] {
  const tracks = distinctTracks(stops.map((s) => s.items[0]));
  if (tracks.length < 2) return [{ key: 'all', track: SHARED, stops }];

  const first = stops.findIndex((s) => s.track !== SHARED);
  let last = first;
  stops.forEach((s, i) => {
    if (s.track !== SHARED) last = i;
  });
  const before = stops.slice(0, first);
  const mid = stops.slice(first, last + 1);
  const after = stops.slice(last + 1);
  const fork = [...before].reverse().find((s) => !s.approx); // 分岔點要是地圖上真的有位置的站

  const sections: Section[] = [];
  if (before.length) sections.push({ key: 'before', track: SHARED, stops: before });
  for (const t of tracks) {
    sections.push({ key: `track:${t}`, track: t, stops: mid.filter((s) => s.track === SHARED || s.track === t), from: fork });
  }
  if (after.length) sections.push({ key: 'after', track: SHARED, stops: after });
  return sections;
}

export function legBetween(a: LatLng, b: LatLng): Leg {
  const km = haversineKm(a, b);
  return { km, walkMin: walkMinutes(km) };
}

/** 一個區段的直線距離（含從分岔點過來的那一段） */
export function sectionKm(sec: Section): number {
  const pts: LatLng[] = [...(sec.from ? [sec.from.location] : []), ...sec.stops.filter((s) => !s.approx).map((s) => s.location)];
  let sum = 0;
  for (let i = 1; i < pts.length; i++) sum += haversineKm(pts[i - 1], pts[i]);
  return sum;
}

/** 一天的總直線距離：各區段加總（兵分兩路時是兩條路線的合計） */
export function totalKm(stops: Stop[]): number {
  return buildSections(stops).reduce((sum, sec) => sum + sectionKm(sec), 0);
}

/** 整天步行僅開放給短程、位置已確認且沒有安排搭車的路線。 */
export function canWalkWholeDay(items: readonly ItineraryItem[], stops: readonly Stop[]): boolean {
  if (stops.length < 2 || stops.some((stop) => stop.approx)) return false;
  if (items.some((item) => item.kind === 'flight' || item.kind === 'tour' || (item.transport && item.transport.mode !== 'walk'))) {
    return false;
  }
  let total = 0;
  for (let i = 1; i < stops.length; i++) {
    const km = haversineKm(stops[i - 1].location, stops[i].location);
    if (km > 3) return false;
    total += km;
  }
  return total <= 6;
}

/** 距離顯示：一位小數；太短的距離寫「<0.1」避免出現 0.0 */
export function formatKm(km: number): string {
  return km > 0 && km < 0.1 ? '<0.1' : km.toFixed(1);
}

/** 兩點相距不超過 meters 公尺 */
export function isNear(a: LatLng, b: LatLng, meters: number): boolean {
  return haversineKm(a, b) * 1000 <= meters;
}

/** 單日模式：標記顏色依項目類型（用 design token） */
export const KIND_COLOR: Record<ItemKind, string> = {
  flight: 'var(--mode-flight)',
  transport: 'var(--mode-train)',
  sight: 'var(--accent)',
  food: 'var(--maple)',
  shopping: 'var(--gold)',
  tour: 'var(--mode-tour)',
  hotel: 'var(--moss)',
  rest: 'var(--mode-walk)',
  experience: 'var(--mode-ropeway)',
};

/** 「全部」模式：每天一個顏色（Day 1–7，超過就循環） */
export const DAY_COLORS = [
  'var(--accent)',
  'var(--maple)',
  'var(--moss)',
  'var(--mode-tour)',
  'var(--gold)',
  'var(--mode-ropeway)',
  'var(--traveler-wife)',
];

export function dayColor(dayNumber: number): string {
  const n = Math.max(1, Math.floor(dayNumber));
  return DAY_COLORS[(n - 1) % DAY_COLORS.length];
}

/**
 * 地圖上要畫的線（每條是一串站點）：
 * 沒有兵分兩路就一條；兵分兩路時，第一條路線畫完整的一天（分岔前＋該路線＋會合後），
 * 其他路線只畫從分岔點到會合點的那一段。
 */
export function sectionPaths(sections: Section[]): Stop[][] {
  const mapped = (stops: Stop[]) => stops.filter((s) => !s.approx); // 位置未定的站不連線
  const tracks = sections.filter((sec) => sec.track !== SHARED);
  if (!tracks.length) return sections.map((sec) => mapped(sec.stops));
  const before = mapped(sections.find((sec) => sec.key === 'before')?.stops ?? []);
  const after = mapped(sections.find((sec) => sec.key === 'after')?.stops ?? []);
  return tracks.map((sec, k) =>
    k === 0
      ? [...before, ...mapped(sec.stops), ...after]
      : [...(sec.from ? [sec.from] : []), ...mapped(sec.stops), ...(after.length ? [after[0]] : [])],
  );
}
