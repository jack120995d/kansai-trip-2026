export interface LatLng {
  lat: number;
  lng: number;
}

const R_KM = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function pathLengthKm(points: LatLng[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += haversineKm(points[i - 1], points[i]);
  return sum;
}

export interface OptimizeOptions {
  /** 第一個點固定不動（通常是飯店或上一個固定行程） */
  fixedStart?: boolean;
  /** 最後一個點固定不動 */
  fixedEnd?: boolean;
}

/**
 * 動線優化：最近鄰居法起手＋2-opt 改善。
 * 回傳原陣列的索引順序；點數 ≤ 3 或沒有改善空間時回傳原順序。
 */
export function optimizeOrder(points: LatLng[], opts: OptimizeOptions = {}): number[] {
  const n = points.length;
  const identity = points.map((_, i) => i);
  if (n <= 3) return identity;
  const { fixedStart = true, fixedEnd = false } = opts;

  const dist = (i: number, j: number) => haversineKm(points[i], points[j]);
  const lengthOf = (order: number[]) => {
    let s = 0;
    for (let i = 1; i < order.length; i++) s += dist(order[i - 1], order[i]);
    return s;
  };

  // 最近鄰居起手（從第一個點出發；fixedStart=false 時 2-opt 仍可能換掉起點）
  const start = 0;
  const end = fixedEnd ? n - 1 : -1;
  const remaining = new Set(identity.filter((i) => i !== start && i !== end));
  const order = [start];
  while (remaining.size) {
    const last = order[order.length - 1];
    let best = -1;
    let bestD = Infinity;
    for (const c of remaining) {
      const d = dist(last, c);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    order.push(best);
    remaining.delete(best);
  }
  if (fixedEnd) order.push(end);

  // 2-opt：反轉中段，固定端點不參與
  const lo = fixedStart ? 1 : 0;
  const hi = fixedEnd ? order.length - 2 : order.length - 1;
  let improved = true;
  let guard = 0;
  while (improved && guard++ < 200) {
    improved = false;
    for (let i = lo; i < hi; i++) {
      for (let k = i + 1; k <= hi; k++) {
        const candidate = order.slice(0, i).concat(order.slice(i, k + 1).reverse(), order.slice(k + 1));
        if (lengthOf(candidate) + 1e-9 < lengthOf(order)) {
          order.splice(0, order.length, ...candidate);
          improved = true;
        }
      }
    }
  }

  // 沒有實質改善就保留使用者原本的順序
  return lengthOf(order) + 0.05 < lengthOf(identity) ? order : identity;
}

/** 步行時間粗估（分鐘）：直線距離 × 1.3 繞路係數，長輩步速約 4 km/h */
export function walkMinutes(km: number): number {
  return Math.round(((km * 1.3) / 4) * 60);
}
