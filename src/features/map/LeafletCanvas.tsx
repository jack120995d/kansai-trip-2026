import { useEffect, useImperativeHandle, useRef, useState, type MutableRefObject, type Ref } from 'react';
import L from 'leaflet';
import type { Place, Stay } from '@/types';
import { KIND_COLOR, dayColor, type Pin } from './mapModel';
import { meIcon, placeIcon, stayIcon, stopIcon } from './markers';
import { mePopup, placePopup, stayPopup, stopPopup, type PopupLabels } from './popups';
import { tileSource } from './tiles';
import s from './MapPage.module.css';

// 直接用 Leaflet API 的地圖畫布：圖磚、標記、動線、彈出視窗都在這裡。
// 對外只有宣告式的 props（要顯示什麼）＋一個小小的指令介面（縮放、重新取景）。
// 任何 Leaflet 例外都會透過 onFatal 通知上層退回「清單＋導航」版本，不會讓畫面變白。

/** 京阪神的大致中心；有站點時會被 fitBounds 取代 */
const DEFAULT_CENTER: L.LatLngTuple = [34.85, 135.55];
/** 右側縮放／定位按鈕占的寬度：彈窗自動平移時要避開 */
const SIDE_INSET = 68;

export interface MapHandle {
  zoomIn(): void;
  zoomOut(): void;
  /** 重新取景到目前顯示的站點 */
  refit(): void;
}

export interface MapLine {
  key: string;
  dayNumber: number;
  /** 兵分兩路時是第幾條路線（0 起算）；一般的日子永遠是 0 */
  trackIndex: number;
  latlngs: L.LatLngTuple[];
}

export interface FocusRequest {
  /** pin.key、'me' 或 `place:${id}` */
  key: string;
  nonce: number;
}

export interface MapInsets {
  /** 浮在地圖上方的控制列高度（px） */
  top: number;
  /** 浮在地圖下方的清單面板高度（px） */
  bottom: number;
}

interface Props {
  pins: Pin[];
  lines: MapLine[];
  mode: 'day' | 'all';
  stays: Stay[];
  places: Place[];
  me: { lat: number; lng: number; accuracy: number } | null;
  dark: boolean;
  /** 日期或模式改變時換一個值，畫布會重新取景 */
  viewKey: string;
  focusReq: FocusRequest | null;
  insetsRef: MutableRefObject<MapInsets>;
  labels: PopupLabels;
  handleRef?: Ref<MapHandle>;
  onFocusDone(): void;
  onTilesTrouble(bad: boolean): void;
  onFatal(err: unknown): void;
}

interface Entry {
  latlng: L.LatLngTuple;
  open(): void;
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function LeafletCanvas(props: Props) {
  const { pins, lines, mode, stays, places, me, dark, viewKey, focusReq, insetsRef, labels, handleRef } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const popupRef = useRef<L.Popup | null>(null);
  const registry = useRef(new Map<string, Entry>());
  const pendingFocus = useRef<(() => void) | null>(null);

  // 最新的 props：effect 與事件處理器讀這裡，避免閉包抓到舊值
  const latest = useRef({ pins, stays, onFatal: props.onFatal, onFocusDone: props.onFocusDone, onTilesTrouble: props.onTilesTrouble });
  latest.current = { pins, stays, onFatal: props.onFatal, onFocusDone: props.onFocusDone, onTilesTrouble: props.onTilesTrouble };

  /** effect 本體的保護：Leaflet 丟出例外時通知上層退回備援畫面 */
  function guard(fn: () => void | (() => void)): void | (() => void) {
    try {
      const cleanup = fn();
      if (typeof cleanup !== 'function') return;
      // 卸載時的清理也不能丟例外（會讓整頁掉進 ErrorBoundary）
      return () => {
        try {
          cleanup();
        } catch (e) {
          console.error('Map layer cleanup failed', e);
        }
      };
    } catch (e) {
      console.error('Map layer error', e);
      latest.current.onFatal(e);
    }
  }

  function openPopup(m: L.Map, latlng: L.LatLngExpression, content: HTMLElement) {
    const popup = popupRef.current;
    if (!popup) return;
    const ins = insetsRef.current;
    // 彈窗自動平移時要避開浮在上下的控制列與清單面板
    popup.options.autoPanPaddingTopLeft = L.point(12, ins.top + 4);
    popup.options.autoPanPaddingBottomRight = L.point(SIDE_INSET, ins.bottom + 4);
    popup.setLatLng(latlng).setContent(content).openOn(m);
  }

  // 1. 建立／銷毀地圖
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let m: L.Map;
    try {
      m = L.map(el, { zoomControl: false, attributionControl: false, minZoom: 4, maxZoom: 19 });
      L.control.attribution({ prefix: false, position: 'bottomright' }).addTo(m);
      m.setView(DEFAULT_CENTER, 9);
      popupRef.current = L.popup({ offset: L.point(0, -18), maxWidth: 240, minWidth: 180, maxHeight: 300, className: s.popup });
    } catch (e) {
      console.error('Map init failed', e);
      latest.current.onFatal(e);
      return;
    }
    setMap(m);

    // 容器大小改變（旋轉螢幕、面板收合、分頁切回來）就重算地圖尺寸
    const resize = () => m.invalidateSize({ animate: false });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
    ro?.observe(el);
    const onVisible = () => document.visibilityState === 'visible' && resize();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', resize);
    const raf = requestAnimationFrame(resize);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', resize);
      ro?.disconnect();
      pendingFocus.current?.();
      pendingFocus.current = null;
      registry.current.clear();
      popupRef.current = null;
      try {
        m.remove();
      } catch (e) {
        console.error('Map cleanup failed', e);
      }
      setMap(null);
    };
  }, []);

  // 2. 圖磚（來源與深淺色對應見 tiles.ts）＋ 圖磚載入失敗偵測
  const tiles = tileSource(dark);
  useEffect(
    () =>
      guard(() => {
        if (!map) return;
        const layer = L.tileLayer(tiles.url, { subdomains: tiles.subdomains ?? 'abc', attribution: tiles.attribution, maxZoom: tiles.maxZoom }).addTo(map);
        // 看最近 10 個圖磚事件：失敗佔一半以上才提示（部分圖磚有快取時不要誤報）
        const recent: boolean[] = [];
        let bad = false;
        const push = (isError: boolean) => {
          recent.push(isError);
          if (recent.length > 10) recent.shift();
          const errors = recent.filter(Boolean).length;
          const nowBad = errors >= 4 && errors / recent.length >= 0.5;
          if (nowBad !== bad) {
            bad = nowBad;
            latest.current.onTilesTrouble(bad);
          }
        };
        layer.on('tileerror', () => push(true));
        layer.on('tileload', () => push(false));
        return () => {
          layer.remove();
          if (bad) latest.current.onTilesTrouble(false);
        };
      }),
    // 只有網址改變才重建圖磚層（OSM 的深色是 CSS 濾鏡，切換主題不必重新下載）
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map, tiles.url],
  );

  // 3. 站點標記與動線
  useEffect(
    () =>
      guard(() => {
        if (!map) return;
        const group = L.layerGroup().addTo(map);
        const keys: string[] = [];

        for (const line of lines) {
          if (line.latlngs.length < 2) continue;
          // 單日：第一條路線用主色實線，其他路線換色＋虛線；「全部」：每天一色，第二條起虛線
          const cls =
            mode === 'day' ? [s.lineSingle, s.lineTrack1, s.lineTrack2][Math.min(line.trackIndex, 2)] : s[`day${((line.dayNumber - 1) % 7) + 1}`];
          const dashed = line.trackIndex > 0 ? s.lineDashed : '';
          L.polyline(line.latlngs, { interactive: false, className: [s.line, cls, dashed].filter(Boolean).join(' ') }).addTo(group);
        }

        for (const pin of pins) {
          const first = pin.stops[0];
          const multi = pin.stops.length > 1;
          const bed = first.kind === 'hotel';
          const label = mode === 'day' ? String(first.order) : String(first.dayNumber);
          const latlng: L.LatLngTuple = [pin.lat, pin.lng];
          const marker = L.marker(latlng, {
            icon: stopIcon({
              label,
              color: mode === 'day' ? KIND_COLOR[first.kind] : dayColor(first.dayNumber),
              bed,
              tag: multi ? `×${pin.stops.length}` : bed ? label : undefined,
              done: pin.stops.every((st) => st.done),
              compact: mode === 'all',
            }),
            title: `${label}. ${first.title}`,
            zIndexOffset: 100 + first.order,
            keyboard: true,
            riseOnHover: true,
          }).addTo(group);
          marker.getElement()?.setAttribute('role', 'button');
          const open = () => openPopup(map, latlng, stopPopup(pin, mode, labels));
          marker.on('click', open);
          registry.current.set(pin.key, { latlng, open });
          keys.push(pin.key);
        }

        return () => {
          keys.forEach((k) => registry.current.delete(k));
          group.remove();
          map.closePopup();
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map, pins, lines, mode, labels],
  );

  // 4. 飯店（永遠顯示）
  useEffect(
    () =>
      guard(() => {
        if (!map) return;
        const group = L.layerGroup().addTo(map);
        const keys: string[] = [];
        for (const stay of stays) {
          const latlng: L.LatLngTuple = [stay.lat, stay.lng];
          const marker = L.marker(latlng, { icon: stayIcon(), title: stay.name, zIndexOffset: 50, keyboard: true }).addTo(group);
          marker.getElement()?.setAttribute('role', 'button');
          const open = () => openPopup(map, latlng, stayPopup(stay));
          marker.on('click', open);
          const key = `stay:${stay.id}`;
          registry.current.set(key, { latlng, open });
          keys.push(key);
        }
        return () => {
          keys.forEach((k) => registry.current.delete(k));
          group.remove();
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map, stays],
  );

  // 5. 收藏景點（星形）
  useEffect(
    () =>
      guard(() => {
        if (!map) return;
        const group = L.layerGroup().addTo(map);
        const keys: string[] = [];
        for (const place of places) {
          const latlng: L.LatLngTuple = [place.lat, place.lng];
          const marker = L.marker(latlng, { icon: placeIcon(), title: place.name, zIndexOffset: 30, keyboard: true }).addTo(group);
          marker.getElement()?.setAttribute('role', 'button');
          const open = () => openPopup(map, latlng, placePopup(place));
          marker.on('click', open);
          const key = `place:${place.id}`;
          registry.current.set(key, { latlng, open });
          keys.push(key);
        }
        return () => {
          keys.forEach((k) => registry.current.delete(k));
          group.remove();
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map, places],
  );

  // 6. 我的位置（藍點＋誤差範圍）
  useEffect(
    () =>
      guard(() => {
        if (!map || !me) return;
        const latlng: L.LatLngTuple = [me.lat, me.lng];
        const group = L.layerGroup().addTo(map);
        if (me.accuracy > 0 && me.accuracy < 3000) {
          L.circle(latlng, { radius: me.accuracy, interactive: false, className: s.accuracy }).addTo(group);
        }
        const marker = L.marker(latlng, { icon: meIcon(), title: '我的位置', zIndexOffset: 1000, keyboard: true }).addTo(group);
        const open = () => openPopup(map, latlng, mePopup(me.accuracy));
        marker.on('click', open);
        registry.current.set('me', { latlng, open });
        return () => {
          registry.current.delete('me');
          group.remove();
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map, me],
  );

  // 7. 取景：日期／模式改變時 fitBounds
  function fit(m: L.Map, animate: boolean) {
    const { pins: ps, stays: sts } = latest.current;
    // 取景時略過只有航班的圖釘（關西機場離市區 40 公里以上，會把當天市區景點縮成一團）；
    // 整天都是航班時才把機場算進來
    const ground = ps.filter((p) => p.stops.some((st) => st.kind !== 'flight'));
    const framed = ground.length ? ground : ps;
    const pts: L.LatLngTuple[] = framed.length ? framed.map((p) => [p.lat, p.lng]) : sts.map((st) => [st.lat, st.lng]);
    if (!pts.length) return;
    const size = m.getSize();
    if (size.x === 0 || size.y === 0) return;
    const ins = insetsRef.current;
    m.fitBounds(L.latLngBounds(pts), {
      paddingTopLeft: L.point(24, ins.top + 8),
      paddingBottomRight: L.point(24, ins.bottom + 8),
      maxZoom: 16,
      animate: animate && !prefersReducedMotion(),
    });
  }

  useEffect(
    () =>
      guard(() => {
        if (map) fit(map, false);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map, viewKey],
  );

  useImperativeHandle(
    handleRef,
    () => ({
      zoomIn: () => map?.zoomIn(),
      zoomOut: () => map?.zoomOut(),
      refit: () => {
        if (map) guard(() => fit(map, true));
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map],
  );

  // 8. 聚焦：飛到指定標記並打開彈窗
  useEffect(
    () =>
      guard(() => {
        if (!map || !focusReq) return;
        pendingFocus.current?.();
        pendingFocus.current = null;
        latest.current.onFocusDone();
        const entry = registry.current.get(focusReq.key);
        if (!entry) return;

        const animate = !prefersReducedMotion();
        let opened = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const cancel = () => {
          map.off('moveend', openOnce);
          clearTimeout(timer);
        };
        function openOnce() {
          if (opened) return;
          opened = true;
          cancel();
          pendingFocus.current = null;
          entry!.open();
        }
        pendingFocus.current = cancel;
        map.on('moveend', openOnce);
        timer = setTimeout(openOnce, 1200); // 保險：飛行動畫沒有觸發 moveend 時仍會開彈窗
        map.flyTo(entry.latlng, Math.max(map.getZoom(), 15), { duration: 0.6, animate });
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map, focusReq],
  );

  const invertTiles = dark && tiles.invertWhenDark;
  return <div ref={containerRef} className={[s.map, invertTiles && s.mapDarkTiles].filter(Boolean).join(' ')} role="region" aria-label="互動地圖" />;
}
