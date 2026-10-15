import type { Place, Stay } from '@/types';
import { dateLabel } from '@/lib/date';
import { directionsUrl, travelModeFor } from '@/lib/maps';
import { useUI } from '@/store/useUI';
import { KIND_META, PLACE_CATEGORY_META } from '@/ui';
import { SHARED } from './tracks';
import type { Pin, Stop } from './mapModel';
import { ICON_NAVIGATION } from './markers';
import s from './MapPage.module.css';

export interface PopupLabels {
  /** dayId → 「Day 3・12/10（四）」 */
  days: Record<string, string>;
  /** 兵分兩路的路線名稱，例如「媽媽」「我和太太」 */
  track(key: string): string;
}

// 彈出視窗用 DOM 元素建立（用 textContent，不會有 HTML 注入問題）；
// 視窗關閉時 Leaflet 會移除整個節點，事件監聽跟著釋放，不需要另外清理。

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function navLink(href: string, label: string): HTMLAnchorElement {
  const a = el('a', s.popupLink);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noreferrer';
  a.setAttribute('aria-label', label);
  a.innerHTML = ICON_NAVIGATION; // 固定字串，不含使用者資料
  a.append('導航');
  return a;
}

function stopBlock(stop: Stop, showDay: boolean, labels: PopupLabels, showOrder: boolean): HTMLElement {
  const box = el('div', s.popupBlock);
  if (showDay) box.append(el('div', s.popupDay, labels.days[stop.dayId] ?? `Day ${stop.dayNumber}`));

  const first = stop.items[0];
  box.append(el('div', s.popupTitle, showOrder ? `${stop.order}. ${stop.title}` : stop.title));

  const meta = [stop.time ? (stop.endTime ? `${stop.time}–${stop.endTime}` : stop.time) : '', KIND_META[stop.kind].label].filter(Boolean).join(' · ');
  box.append(el('div', `${s.popupMeta} num`, meta));
  if (stop.track !== SHARED) box.append(el('div', s.popupTrack, `只有${labels.track(stop.track)}參加`));

  // 同地點合併的其他項目
  const others = stop.items.filter((it) => it.title !== stop.title);
  for (const it of others) {
    box.append(el('div', s.popupSub, `${it.time ? `${it.time} ` : ''}${it.title}`));
  }

  const actions = el('div', s.popupActions);
  actions.append(navLink(directionsUrl(stop.location, travelModeFor(first.transport?.mode)), `導航到${stop.title}`));
  const see = el('button', s.popupBtn, '看行程');
  see.type = 'button';
  see.addEventListener('click', () => useUI.getState().go('plan', { dayId: stop.dayId, itemId: first.id }));
  actions.append(see);
  box.append(actions);
  return box;
}

export function stopPopup(pin: Pin, mode: 'day' | 'all', labels: PopupLabels): HTMLElement {
  const root = el('div', s.popupRoot);
  pin.stops.forEach((stop, i) => {
    if (i > 0) root.append(el('hr', s.popupSep));
    // 單日模式才有「第 N 站」的意義；「全部」模式要標示是哪一天
    root.append(stopBlock(stop, mode === 'all', labels, mode === 'day'));
  });
  return root;
}

export function stayPopup(stay: Stay): HTMLElement {
  const root = el('div', s.popupRoot);
  const box = el('div', s.popupBlock);
  box.append(el('div', s.popupDay, '住宿'));
  box.append(el('div', s.popupTitle, stay.name));
  box.append(el('div', `${s.popupMeta} num`, `${dateLabel(stay.checkIn)} 入住 – ${dateLabel(stay.checkOut)} 退房`));
  box.append(el('div', s.popupSub, stay.access));
  const actions = el('div', s.popupActions);
  actions.append(navLink(directionsUrl({ name: stay.name, nameJa: stay.nameJa, lat: stay.lat, lng: stay.lng }), `導航到${stay.name}`));
  box.append(actions);
  root.append(box);
  return root;
}

export function placePopup(place: Place): HTMLElement {
  const root = el('div', s.popupRoot);
  const box = el('div', s.popupBlock);
  box.append(el('div', s.popupDay, PLACE_CATEGORY_META[place.category].label));
  box.append(el('div', s.popupTitle, place.name));
  if (place.nameJa) box.append(el('div', s.popupMeta, place.nameJa));
  box.append(el('div', s.popupSub, place.summary));
  const actions = el('div', s.popupActions);
  actions.append(navLink(directionsUrl({ name: place.name, nameJa: place.nameJa, lat: place.lat, lng: place.lng }), `導航到${place.name}`));
  box.append(actions);
  root.append(box);
  return root;
}

export function mePopup(accuracyM: number): HTMLElement {
  const root = el('div', s.popupRoot);
  const box = el('div', s.popupBlock);
  box.append(el('div', s.popupTitle, '你的位置'));
  box.append(el('div', `${s.popupMeta} num`, `定位誤差約 ${Math.max(1, Math.round(accuracyM))} 公尺`));
  root.append(box);
  return root;
}
