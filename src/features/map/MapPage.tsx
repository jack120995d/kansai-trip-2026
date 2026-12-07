import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, Maximize, Minus, Plus, Star, WifiOff } from 'lucide-react';
import type { Place } from '@/types';
import { STAYS } from '@/data/trip';
import { PLACES } from '@/data/places';
import { dateLabel, shortDate } from '@/lib/date';
import { useMediaQuery } from '@/lib/hooks';
import { activeItems } from '@/lib/money';
import { useActiveItems } from '@/store/selectors';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { Chip, EmptyState, IconButton, toast } from '@/ui';
import { LeafletCanvas, type FocusRequest, type MapHandle, type MapInsets, type MapLine } from './LeafletCanvas';
import { buildSections, buildStops, formatKm, groupPins, isNear, pinKey, sectionPaths, type Stop } from './mapModel';
import type { PopupLabels } from './popups';
import { trackLabel } from './tracks';
import { expandOrder, optimizeRoute, type RouteOptimizeResult } from './routeOptimize';
import { StopPanel, type DayGroup, type OptPreview } from './StopPanel';
import s from './MapPage.module.css';

/** 目前的深淺色：<html data-theme> 優先，沒有就看系統設定 */
function readDark(): boolean {
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'dark') return true;
  if (attr === 'light') return false;
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

function useIsDark(): boolean {
  const [dark, setDark] = useState(readDark);
  useEffect(() => {
    const update = () => setDark(readDark());
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    let mq: MediaQueryList | null = null;
    try {
      mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', update);
    } catch {
      /* 舊瀏覽器沒有 matchMedia 事件：只靠 data-theme */
    }
    update();
    return () => {
      mo.disconnect();
      mq?.removeEventListener('change', update);
    };
  }, []);
  return dark;
}

function geoErrorMessage(err: GeolocationPositionError): string {
  switch (err.code) {
    case err.PERMISSION_DENIED:
      return '無法使用定位：權限被拒絕，或這個環境不允許網頁定位。請在瀏覽器／系統設定開啟定位後再試。';
    case err.POSITION_UNAVAILABLE:
      return '目前抓不到定位訊號，請移到收訊較好的地方再試一次。';
    case err.TIMEOUT:
      return '定位逾時，請確認已開啟 GPS 後再試一次。';
    default:
      return '定位失敗，請稍後再試。';
  }
}

interface OptState {
  dayId: string;
  /** 計算當下的項目順序；之後行程被改過就視為過期 */
  baseIds: string[];
  result: RouteOptimizeResult;
}

export function MapPage() {
  const days = useTripStore((st) => st.days);
  const variantByDay = useTripStore((st) => st.variantByDay);
  const favorites = useTripStore((st) => st.favorites);
  const travelerNames = useTripStore((st) => st.settings.travelerNames);
  const selectedDayId = useUI((st) => st.selectedDayId);
  const focus = useUI((st) => st.focus);
  const selectDay = useUI((st) => st.selectDay);
  const clearFocus = useUI((st) => st.clearFocus);
  const narrow = useMediaQuery('(max-width: 719px)');
  const dark = useIsDark();

  const [showAll, setShowAll] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [showFavs, setShowFavs] = useState(false);
  const [me, setMe] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [tilesBad, setTilesBad] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [focusReq, setFocusReq] = useState<FocusRequest | null>(null);
  const [pendingItem, setPendingItem] = useState<string | null>(null);
  const [focusPlace, setFocusPlace] = useState<Place | null>(null);
  const [opt, setOpt] = useState<OptState | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const mapHandle = useRef<MapHandle>(null);
  const insetsRef = useRef<MapInsets>({ top: 120, bottom: 72 });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // ───────── 資料 ─────────
  const day = days.find((d) => d.id === selectedDayId) ?? days[0];
  const dayItems = useActiveItems(day);
  const dayStops = useMemo(() => (day ? buildStops(day, dayItems) : []), [day, dayItems]);

  // 「全部」模式才需要把 7 天都整理出來
  const groups = useMemo<DayGroup[]>(
    () => (showAll ? days.map((d) => ({ day: d, stops: buildStops(d, activeItems(d, variantByDay[d.id])) })) : []),
    [showAll, days, variantByDay],
  );
  const shownStops = useMemo(() => (showAll ? groups.flatMap((g) => g.stops) : dayStops), [showAll, groups, dayStops]);
  const pins = useMemo(() => groupPins(shownStops), [shownStops]);
  // 一天一條線；兵分兩路的日子每條路線各一條，不會把兩組人的站點接在一起
  const lines = useMemo<MapLine[]>(() => {
    const toLines = (dayId: string, dayNumber: number, stops: Stop[]): MapLine[] =>
      sectionPaths(buildSections(stops)).map((path, trackIndex) => ({
        key: `${dayId}:${trackIndex}`,
        dayNumber,
        trackIndex,
        latlngs: path.map((st) => [st.location.lat, st.location.lng]),
      }));
    if (showAll) return groups.flatMap((g) => toLines(g.day.id, g.day.dayNumber, g.stops));
    return day ? toLines(day.id, day.dayNumber, dayStops) : [];
  }, [showAll, groups, day, dayStops]);

  // 兩家飯店永遠顯示；當天路線已經有住宿站點在同一個位置時，用那個編號住宿標記代替，避免兩個圖釘疊在一起
  const stays = useMemo(
    () => STAYS.filter((st) => !pins.some((p) => p.stops.some((stop) => stop.kind === 'hotel') && isNear(st, p, 60))),
    [pins],
  );

  const favPlaces = useMemo(() => PLACES.filter((p) => favorites.includes(p.id)), [favorites]);
  const places = useMemo(() => {
    const list = showFavs ? favPlaces : [];
    return focusPlace && !list.some((p) => p.id === focusPlace.id) ? [...list, focusPlace] : list;
  }, [showFavs, favPlaces, focusPlace]);

  const labels = useMemo<PopupLabels>(
    () => ({
      days: Object.fromEntries(days.map((d) => [d.id, `Day ${d.dayNumber}・${dateLabel(d.date)}`])),
      track: (key) => trackLabel(key, (id) => travelerNames[id] ?? id),
    }),
    [days, travelerNames],
  );
  const variantLabel = day?.variants?.find((v) => v.id === (variantByDay[day.id] ?? day.variants?.[0]?.id))?.label;
  const viewKey = showAll ? 'all' : (day?.id ?? '');

  // ───────── 版面量測：讓地圖知道上下被浮動控制擋住多少 ─────────
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const r = root.getBoundingClientRect();
      const head = headRef.current?.getBoundingClientRect();
      const panel = panelRef.current?.getBoundingClientRect();
      const docked = !!panel && panel.top - r.top <= (head?.bottom ?? 0) - r.top + 1;
      insetsRef.current = {
        top: head && !docked ? Math.max(0, head.bottom - r.top) : 0,
        bottom: panel && !docked ? Math.max(0, r.bottom - panel.top) : 0,
      };
      root.style.setProperty('--map-bottom-inset', `${insetsRef.current.bottom + 4}px`);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    if (headRef.current) ro.observe(headRef.current);
    if (panelRef.current) ro.observe(panelRef.current);
    return () => ro.disconnect();
  }, [mapFailed]);

  // 選中的日期 Chip 捲到列的中間
  useEffect(() => {
    const bar = barRef.current;
    const active = bar?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!bar || !active) return;
    bar.scrollTo({ left: active.offsetLeft - (bar.clientWidth - active.clientWidth) / 2, behavior: 'smooth' });
  }, [showAll, selectedDayId]);

  // ───────── 跨頁聚焦（行程頁「在地圖上看」、探索頁的景點） ─────────
  useEffect(() => {
    if (!focus) return;
    if (focus.itemId) {
      const itemId = focus.itemId;
      const dayId = focus.dayId ?? days.find((d) => d.items.some((it) => it.id === itemId))?.id;
      if (dayId) selectDay(dayId);
      setShowAll(false);
      setPendingItem(itemId);
    } else if (focus.placeId) {
      const place = PLACES.find((p) => p.id === focus.placeId);
      if (place) {
        setFocusPlace(place);
        setFocusReq({ key: `place:${place.id}`, nonce: Date.now() });
      }
    } else if (focus.dayId) {
      selectDay(focus.dayId);
      setShowAll(false);
    }
    clearFocus();
  }, [focus, days, selectDay, clearFocus]);

  // 等「選好日期、站點算好」之後，再要求畫布飛到那一站
  useEffect(() => {
    if (!pendingItem) return;
    const stop = dayStops.find((st) => st.items.some((it) => it.id === pendingItem));
    setPendingItem(null);
    if (stop && !stop.approx) setFocusReq({ key: pinKey(stop.location), nonce: Date.now() });
    else toast(stop ? '這個項目的位置還沒確定，所以地圖上沒有標記（導航仍可用名稱搜尋）' : '這個項目沒有地圖座標，所以無法標在地圖上', 'info');
  }, [pendingItem, dayStops]);

  // ───────── 動線優化 ─────────
  useEffect(() => setOpt(null), [selectedDayId, showAll]);

  const optPreview = useMemo<OptPreview | null>(() => {
    if (!opt || showAll || !day || opt.dayId !== day.id) return null;
    const ids = dayItems.map((it) => it.id);
    if (ids.length !== opt.baseIds.length || ids.some((id, i) => id !== opt.baseIds[i])) return null; // 行程已被改過
    const byId = new Map(dayItems.map((it) => [it.id, it]));
    return {
      beforeKm: opt.result.beforeKm,
      afterKm: opt.result.afterKm,
      order: opt.result.orderedIds.map((id, i) => ({ id, title: byId.get(id)?.title ?? id, moved: id !== ids[i] })),
    };
  }, [opt, showAll, day, dayItems]);

  const runOptimize = () => {
    if (showAll || !day) return;
    if (!dayItems.some((it) => it.flexible && it.location)) {
      toast('這天沒有可彈性調整順序的項目', 'info');
      return;
    }
    const result = optimizeRoute(dayItems);
    if (!result.changed) {
      toast('目前順序已經是最短動線', 'info');
      setOpt(null);
      return;
    }
    setOpt({ dayId: day.id, baseIds: dayItems.map((it) => it.id), result });
  };

  const applyOptimize = () => {
    if (!day || !opt || !optPreview) return;
    const before = day.items.map((it) => it.id);
    const next = expandOrder(before, opt.result.orderedIds);
    const { reorderItems } = useTripStore.getState();
    reorderItems(day.id, next);
    setOpt(null);
    toast(`已套用新的動線，直線距離少約 ${formatKm(opt.result.beforeKm - opt.result.afterKm)} km`, 'success', {
      label: '復原',
      run: () => useTripStore.getState().reorderItems(day.id, before),
    });
  };

  // ───────── 我的位置 ─────────
  const locate = () => {
    if (locating) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast('這個瀏覽器不支援定位，請改用 Google 地圖查看目前位置', 'error');
      return;
    }
    setLocating(true);
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!mounted.current) return;
          setLocating(false);
          setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
          setFocusReq({ key: 'me', nonce: Date.now() });
        },
        (err) => {
          if (!mounted.current) return;
          setLocating(false);
          toast(geoErrorMessage(err), 'error');
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
      );
    } catch (e) {
      console.error('Geolocation failed', e);
      setLocating(false);
      toast('這個環境不允許網頁定位，請改用 Google 地圖查看目前位置', 'error');
    }
  };

  const toggleFavs = () => {
    const next = !showFavs;
    setShowFavs(next);
    if (next && favPlaces.length === 0) toast('還沒有收藏的景點。到「探索」頁按星號收藏後，會顯示在這裡', 'info');
  };

  const pickStop = (stop: Stop) => {
    if (stop.approx) {
      toast('這個項目的位置還沒確定，地圖上沒有標記。要看位置請按「導航」，會用名稱搜尋', 'info');
      return;
    }
    setFocusReq({ key: pinKey(stop.location), nonce: Date.now() });
    if (narrow) setPanelOpen(false); // 手機上先收起清單，才看得到地圖與彈窗
  };
  const pickDay = (dayId: string) => {
    selectDay(dayId);
    setShowAll(false);
  };

  const onFocusDone = useCallback(() => setFocusReq(null), []);
  const onFatal = useCallback(() => setMapFailed(true), []);

  if (!day) {
    return (
      <div style={{ padding: 16 }}>
        <EmptyState title="還沒有行程" body="到「行程」頁新增項目後，會在地圖上顯示。" />
      </div>
    );
  }

  return (
    <div ref={rootRef} className={[s.root, mapFailed && s.rootNoMap].filter(Boolean).join(' ')}>
      {!mapFailed && (
        <LeafletCanvas
          pins={pins}
          lines={lines}
          mode={showAll ? 'all' : 'day'}
          stays={stays}
          places={places}
          me={me}
          dark={dark}
          viewKey={viewKey}
          focusReq={focusReq}
          insetsRef={insetsRef}
          labels={labels}
          handleRef={mapHandle}
          onFocusDone={onFocusDone}
          onTilesTrouble={setTilesBad}
          onFatal={onFatal}
        />
      )}

      <div className={s.topStack}>
        <div ref={headRef} className={s.head}>
          {(tilesBad || mapFailed) && (
            <div className={s.banner} role="status">
              <WifiOff aria-hidden="true" />
              {mapFailed ? '地圖暫時無法顯示，下方清單與導航仍可使用' : '地圖圖磚無法載入，下方清單與導航仍可使用'}
            </div>
          )}
          <div ref={barRef} className={s.bar} role="group" aria-label="選擇要看的日期">
            <Chip className={s.chipTall} selected={showAll} onClick={() => setShowAll(true)}>
              全部
            </Chip>
            {days.map((d) => (
              <Chip
                key={d.id}
                className={s.chipTall}
                selected={!showAll && d.id === day.id}
                onClick={() => pickDay(d.id)}
                aria-label={`Day ${d.dayNumber}，${dateLabel(d.date)}`}
              >
                <span className="num">D{d.dayNumber}</span>
                <span className={`${s.chipDate} num`}>{shortDate(d.date)}</span>
              </Chip>
            ))}
          </div>
          {!mapFailed && (
            <div className={s.toolsRow}>
              <Chip className={s.chipTall} selected={showFavs} icon={<Star />} onClick={toggleFavs}>
                顯示收藏
                {showFavs && favPlaces.length > 0 && <span className="num">{favPlaces.length}</span>}
              </Chip>
            </div>
          )}
        </div>

        {!mapFailed && (
          <div className={s.sideCol}>
            <IconButton className={s.sideBtn} variant="secondary" label="放大" icon={<Plus />} onClick={() => mapHandle.current?.zoomIn()} />
            <IconButton className={s.sideBtn} variant="secondary" label="縮小" icon={<Minus />} onClick={() => mapHandle.current?.zoomOut()} />
            <IconButton
              className={s.sideBtn}
              variant="secondary"
              label={locating ? '定位中…' : '我的位置'}
              icon={<LocateFixed />}
              disabled={locating}
              aria-busy={locating}
              onClick={locate}
            />
            <IconButton className={s.sideBtn} variant="secondary" label="縮放到目前路線" icon={<Maximize />} onClick={() => mapHandle.current?.refit()} />
          </div>
        )}
      </div>

      <StopPanel
        panelRef={panelRef}
        docked={mapFailed}
        expanded={panelOpen}
        onToggle={() => setPanelOpen((v) => !v)}
        mode={showAll ? 'all' : 'day'}
        day={day}
        variantLabel={variantLabel}
        stops={dayStops}
        items={dayItems}
        trackName={labels.track}
        groups={groups}
        onPickStop={pickStop}
        onPickDay={pickDay}
        onOptimize={runOptimize}
        opt={optPreview}
        onApplyOpt={applyOptimize}
        onCancelOpt={() => setOpt(null)}
      />
    </div>
  );
}
