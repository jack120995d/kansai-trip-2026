import L from 'leaflet';
import s from './MapPage.module.css';

// 地圖標記的 HTML。圖示路徑取自 lucide（ISC 授權），因為 divIcon 吃的是 HTML 字串而不是 React 元件。
const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
export const ICON_BED =
  SVG_OPEN +
  '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6"/><path d="M2 18h20"/></svg>';
export const ICON_STAR =
  SVG_OPEN +
  '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/></svg>';
export const ICON_NAVIGATION = SVG_OPEN + '<polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>';

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

/** 標記本身 44px（觸控目標），圖形在中間 */
const HIT = 44;

export interface StopIconOptions {
  /** 圓圈裡的文字：單日模式是當日順序，「全部」模式是第幾天 */
  label: string;
  /** CSS 顏色（var(--*)） */
  color: string;
  bed: boolean;
  /** 住宿標記的順序、或同座標有多站時的「×N」 */
  tag?: string;
  done: boolean;
  /** 「全部」模式用較小的圓 */
  compact: boolean;
}

export function stopIcon(o: StopIconOptions): L.DivIcon {
  const cls = [s.pin, o.compact && s.pinSm, o.done && s.pinDone].filter(Boolean).join(' ');
  const inner = o.bed ? ICON_BED : `<span class="num">${escapeHtml(o.label)}</span>`;
  const tag = o.tag ? `<span class="${s.pinTag} num">${escapeHtml(o.tag)}</span>` : '';
  return L.divIcon({
    className: s.pinIcon,
    html: `<span class="${cls}" style="--pin-c:${o.color}">${inner}${tag}</span>`,
    iconSize: [HIT, HIT],
    iconAnchor: [HIT / 2, HIT / 2],
  });
}

export function stayIcon(): L.DivIcon {
  return L.divIcon({
    className: s.pinIcon,
    html: `<span class="${s.stay}">${ICON_BED}</span>`,
    iconSize: [HIT, HIT],
    iconAnchor: [HIT / 2, HIT / 2],
  });
}

export function placeIcon(): L.DivIcon {
  return L.divIcon({
    className: s.pinIcon,
    html: `<span class="${s.fav}">${ICON_STAR}</span>`,
    iconSize: [HIT, HIT],
    iconAnchor: [HIT / 2, HIT / 2],
  });
}

export function meIcon(): L.DivIcon {
  return L.divIcon({
    className: s.pinIcon,
    html: `<span class="${s.meDot}"></span>`,
    iconSize: [HIT, HIT],
    iconAnchor: [HIT / 2, HIT / 2],
  });
}
