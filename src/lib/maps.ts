import type { GeoPoint, TransportMode } from '@/types';

// Google 地圖連結：用日文名搜尋目的地，比概略座標精準；手機上會直接開 Google 地圖 App

export type TravelMode = 'transit' | 'walking' | 'driving';

export function travelModeFor(mode?: TransportMode): TravelMode {
  switch (mode) {
    case 'walk':
      return 'walking';
    case 'taxi':
      return 'driving';
    default:
      return 'transit';
  }
}

function placeQuery(p: GeoPoint): string {
  return p.nameJa?.trim() || `${p.lat},${p.lng}`;
}

export function directionsUrl(destination: GeoPoint, mode: TravelMode = 'transit', origin?: GeoPoint): string {
  const params = new URLSearchParams({ api: '1', destination: placeQuery(destination), travelmode: mode });
  if (origin) params.set('origin', placeQuery(origin));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function searchUrl(p: GeoPoint): string {
  const params = new URLSearchParams({ api: '1', query: placeQuery(p) });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

/** 整天路線（Google 最多 9 個途經點；大眾運輸模式不支援途經點，所以用步行／開車） */
export function multiStopUrl(points: GeoPoint[], mode: Exclude<TravelMode, 'transit'> = 'walking'): string | null {
  if (points.length < 2) return null;
  const origin = points[0];
  const destination = points[points.length - 1];
  const waypoints = points.slice(1, -1).slice(0, 9).map(placeQuery).join('|');
  const params = new URLSearchParams({
    api: '1',
    origin: placeQuery(origin),
    destination: placeQuery(destination),
    travelmode: mode,
  });
  if (waypoints) params.set('waypoints', waypoints);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
