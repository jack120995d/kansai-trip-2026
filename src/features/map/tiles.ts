// 圖磚來源：集中在這一個檔案，換來源只要改 TILE_PROVIDER。
//
// 2026-10-15 實測：CARTO 的免費圖磚網址（basemaps.cartocdn.com 的 voyager／dark_all 等）
// 現在每一塊都回傳「API KEY REQUIRED carto.com/basemaps/apikey」浮水印圖（約 2 KB），
// 加 Referer 也一樣，所以預設改用 OpenStreetMap 標準圖磚。
// 若之後有 CARTO 的 API key 或服務恢復免費，把 TILE_PROVIDER 改成 'carto' 即可（網址保留在下方）。
// 改來源時，vite.config.ts 的 PWA runtimeCaching 網址規則也要一起改，離線快取才會生效。

export interface TileSource {
  url: string;
  subdomains?: string;
  attribution: string;
  maxZoom: number;
  /** 沒有專用深色圖磚時，用 CSS 濾鏡把淺色圖磚反相成深色 */
  invertWhenDark: boolean;
}

export type TileProvider = 'osm' | 'carto';

export const TILE_PROVIDER: TileProvider = 'osm';

const OSM: TileSource = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
  maxZoom: 19,
  invertWhenDark: true,
};

const CARTO_LIGHT: TileSource = {
  url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
  subdomains: 'abcd',
  attribution: '© OpenStreetMap contributors © CARTO',
  maxZoom: 19,
  invertWhenDark: false,
};

const CARTO_DARK: TileSource = {
  url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
  subdomains: 'abcd',
  attribution: '© OpenStreetMap contributors © CARTO',
  maxZoom: 19,
  invertWhenDark: false,
};

export function tileSource(dark: boolean, provider: TileProvider = TILE_PROVIDER): TileSource {
  if (provider === 'carto') return dark ? CARTO_DARK : CARTO_LIGHT;
  return OSM;
}
