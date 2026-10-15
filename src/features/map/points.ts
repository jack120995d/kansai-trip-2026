import type { GeoPoint } from '@/types';

/**
 * 地圖上「真的有位置」的座標。
 * 手動新增、只有城市中心近似座標的項目會標 approx=true：它們在清單裡照常列出、導航照常（用名稱搜尋），
 * 但地圖不畫標記、不連線、不算距離、不參與動線優化——視同沒有座標。
 */
export function mappedPoint(p: GeoPoint | undefined): GeoPoint | undefined {
  return p && !p.approx ? p : undefined;
}
