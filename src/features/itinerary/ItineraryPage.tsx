import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BedDouble, CalendarX, Footprints, Plus } from 'lucide-react';
import type { DayPlan, ItineraryItem, TravelerId } from '@/types';
import { CITIES, STAYS, TRIP } from '@/data/trip';
import { dateLabel, hhmmToMinutes, minutesToHHmm, shortDate, tokyoDate, tokyoMinutes, tripPhase, weekdayZh } from '@/lib/date';
import { useNow } from '@/lib/hooks';
import { dayCostJPY, formatJPY, formatTWD, participantsOf, toTWD } from '@/lib/money';
import { useActiveItems, useEffectiveRate, useTravelerName } from '@/store/selectors';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { Badge, Button, EmptyState, Segmented, WALK_LEVEL_LABEL, type Tone } from '@/ui';
import { ItemDetailSheet } from './ItemDetailSheet';
import { ItemFormSheet, type FormTarget } from './ItemFormSheet';
import { ItemRow, NowRow, TransportRow } from './ItemRow';
import s from './ItineraryPage.module.css';

type ParticipantFilter = 'all' | 'couple' | 'mom';
const FILTER_GROUPS: Record<Exclude<ParticipantFilter, 'all'>, TravelerId[]> = { couple: ['me', 'wife'], mom: ['mom'] };
const WALK_TONE: Record<DayPlan['walkLevel'], Tone> = { easy: 'moss', moderate: 'gold', hard: 'maple' };
const RATE_SOURCE_LABEL = { manual: '手動設定', live: '即時', fallback: '預設值' } as const;

interface ItemRef {
  dayId: string;
  itemId: string;
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** 現在這一刻要插在第幾個項目前面（只看有時間的項目；全都比現在早就插在最後） */
function nowInsertIndex(items: ItineraryItem[], nowMin: number): number {
  for (let i = 0; i < items.length; i++) {
    const m = hhmmToMinutes(items[i].time);
    if (m != null && m > nowMin) return i;
  }
  return items.length;
}

/** 頂端列（含離線提示）的實際高度：日期列要黏在它下面 */
function useTopbarHeight(): number | null {
  const [h, setH] = useState<number | null>(null);
  useEffect(() => {
    const el = document.querySelector('header');
    if (!el) return;
    const update = () => setH(Math.round(el.getBoundingClientRect().height));
    update();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
  return h;
}

/* ───────── 日期列 ───────── */
function DayStrip({ days, selectedId, today, onSelect }: { days: DayPlan[]; selectedId: string; today: string; onSelect: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useEffect(() => {
    const scroller = box.current;
    const btn = scroller?.querySelector<HTMLElement>(`[data-day="${selectedId}"]`);
    if (!scroller || !btn) return;
    scroller.scrollTo({
      left: btn.offsetLeft - (scroller.clientWidth - btn.offsetWidth) / 2,
      behavior: first.current || prefersReducedMotion() ? 'auto' : 'smooth',
    });
    first.current = false;
  }, [selectedId]);

  return (
    <nav className={s.stripWrap} aria-label="選擇日期">
      <div className={s.strip} ref={box}>
        {days.map((d) => {
          const active = d.id === selectedId;
          const isToday = d.date === today;
          return (
            <button
              key={d.id}
              type="button"
              data-day={d.id}
              className={[s.dayBtn, active && s.dayBtnActive].filter(Boolean).join(' ')}
              aria-pressed={active}
              onClick={() => onSelect(d.id)}
            >
              {isToday && <span className={s.todayDot} aria-hidden="true" />}
              <span className={`num ${s.dayDate}`}>
                {shortDate(d.date)}
                <small>（{weekdayZh(d.date)}）</small>
              </span>
              <span className={s.dayNo}>Day {d.dayNumber}</span>
              <span className={s.dayCity}>{CITIES[d.city]?.name ?? ''}</span>
              {isToday && <span className="visually-hidden">（今天）</span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/* ───────── 日標頭 ───────── */
function DayHeader({ day, variantId }: { day: DayPlan; variantId?: string }) {
  const { rate, source } = useEffectiveRate();
  const stay = STAYS.find((st) => st.id === day.stayId);
  const jpy = dayCostJPY(day, variantId);
  return (
    <section className={s.dayHead} aria-labelledby="day-title">
      <div className={s.eyebrow}>
        Day {day.dayNumber}・{dateLabel(day.date)}・{CITIES[day.city]?.name}
      </div>
      <h2 className={`display ${s.dayTitle}`} id="day-title">
        {day.title}
      </h2>
      <p className={s.summary}>{day.summary}</p>
      <div className={s.badgeRow}>
        <Badge tone={WALK_TONE[day.walkLevel]} icon={<Footprints />}>
          步行{WALK_LEVEL_LABEL[day.walkLevel]}
        </Badge>
      </div>
      {stay && (
        <p className={s.stay}>
          <BedDouble aria-hidden="true" />
          <span>
            今晚住 {stay.name}
            <br />
            {stay.access}
          </span>
        </p>
      )}
      <div className={s.costBox}>
        <span className={s.costLabel}>當日費用估算（全員合計，不含沒估價的項目）</span>
        <span className={`num ${s.costJpy}`}>{formatJPY(jpy)}</span>
        <span className={`num ${s.costTwd}`}>≈ {formatTWD(toTWD(jpy, 'JPY', rate))}</span>
        <span className={`num ${s.costRate}`}>
          匯率 {rate.toFixed(4)}（{RATE_SOURCE_LABEL[source]}）
        </span>
      </div>
    </section>
  );
}

/* ───────── 頁面 ───────── */
export function ItineraryPage() {
  const days = useTripStore((st) => st.days);
  const variantByDay = useTripStore((st) => st.variantByDay);
  const toggleItemDone = useTripStore((st) => st.toggleItemDone);
  const setVariant = useTripStore((st) => st.setVariant);
  const selectedDayId = useUI((st) => st.selectedDayId);
  const selectDay = useUI((st) => st.selectDay);
  const focus = useUI((st) => st.focus);
  const tab = useUI((st) => st.tab);
  const nameOf = useTravelerName();
  const now = useNow(30000);
  const topbarH = useTopbarHeight();

  const day = days.find((d) => d.id === selectedDayId) ?? days[0];
  const active = useActiveItems(day);

  const [filterState, setFilterState] = useState<{ dayId: string; value: ParticipantFilter }>({ dayId: '', value: 'all' });
  const [detail, setDetail] = useState<ItemRef | null>(null);
  const [form, setForm] = useState<FormTarget | null>(null);
  /** 從詳情按「編輯」時記住，編輯完回到詳情 */
  const [returnTo, setReturnTo] = useState<ItemRef | null>(null);
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);

  const filter: ParticipantFilter = day && filterState.dayId === day.id ? filterState.value : 'all';
  const visible = useMemo(
    () => (filter === 'all' ? active : active.filter((it) => participantsOf(it).some((p) => FILTER_GROUPS[filter].includes(p)))),
    [active, filter],
  );

  const today = tokyoDate(now);
  const duringTrip = tripPhase(TRIP.startDate, TRIP.endDate, now) === 'during';
  const showNow = !!day && duringTrip && day.date === today;
  const nowMin = tokyoMinutes(now);
  const nowIdx = showNow ? nowInsertIndex(visible, nowMin) : -1;
  const nowLabel = `現在 ${minutesToHHmm(nowMin)}`;

  /* 跨頁聚焦：從搜尋、地圖等跳來時，選日、捲動到項目並開啟詳情 */
  useEffect(() => {
    if (tab !== 'plan' || !focus || (!focus.dayId && !focus.itemId)) return;
    if (useUI.getState().focus !== focus) return;
    const st = useTripStore.getState();
    const targetDay =
      (focus.dayId ? st.days.find((d) => d.id === focus.dayId) : undefined) ??
      (focus.itemId ? st.days.find((d) => d.items.some((it) => it.id === focus.itemId)) : undefined);
    if (targetDay) {
      selectDay(targetDay.id);
      const target = focus.itemId ? targetDay.items.find((it) => it.id === focus.itemId) : undefined;
      if (target) {
        // 目標項目若在另一個方案或被參加者篩選擋住，先切過去才看得到
        if (target.variant && targetDay.variants?.some((v) => v.id === target.variant)) st.setVariant(targetDay.id, target.variant);
        setFilterState({ dayId: targetDay.id, value: 'all' });
        setScrollTarget(target.id);
        setDetail({ dayId: targetDay.id, itemId: target.id });
      }
    }
    useUI.getState().clearFocus();
  }, [focus, tab, selectDay]);

  useEffect(() => {
    if (!scrollTarget) return;
    const el = document.getElementById(`it-${scrollTarget}`);
    if (!el) return;
    // 詳情面板會同時蓋上來，直接跳過去比滑過去穩（也不會跟 go() 的回到頂端打架）
    el.scrollIntoView({ block: 'center', behavior: 'auto' });
    setScrollTarget(null);
  }, [scrollTarget, visible]);

  if (!day) {
    return <EmptyState icon={<CalendarX />} title="沒有行程資料" body="到設定裡可以重設為預載的 7 日行程。" />;
  }

  const variants = day.variants ?? [];
  const variantId = variants.length ? (variantByDay[day.id] ?? variants[0].id) : undefined;
  const currentVariant = variants.find((v) => v.id === variantId);
  const hasSplit = day.items.some((it) => it.participants && it.participants.length > 0 && it.participants.length < 3);

  const detailDay = detail ? days.find((d) => d.id === detail.dayId) : undefined;
  const detailItem = detail && detailDay ? detailDay.items.find((it) => it.id === detail.itemId) : undefined;
  const detailPos = detailItem && detailDay?.id === day.id ? visible.findIndex((it) => it.id === detailItem.id) : -1;

  const openAdd = () => {
    setReturnTo(null);
    setForm({ mode: 'add', dayId: day.id });
  };

  const moveDetail = (dir: -1 | 1) => {
    if (!detailItem || !detailDay || detailPos < 0) return;
    const neighbor = visible[detailPos + dir];
    if (!neighbor) return;
    const toIndex = detailDay.items.findIndex((it) => it.id === neighbor.id);
    if (toIndex >= 0) useTripStore.getState().moveItem(detailDay.id, detailItem.id, toIndex);
  };

  const deleteDetail = () => {
    if (!detailItem || !detailDay) return;
    const st = useTripStore.getState();
    const dayId = detailDay.id;
    const index = detailDay.items.findIndex((it) => it.id === detailItem.id);
    const snapshot = detailItem;
    st.removeItem(dayId, detailItem.id);
    setDetail(null);
    useUI.getState().toast(`已刪除「${detailItem.title}」`, 'info', {
      label: '復原',
      run: () => useTripStore.getState().restoreItem(dayId, snapshot, index),
    });
  };

  const editDetail = () => {
    if (!detail) return;
    setReturnTo(detail);
    setDetail(null);
    setForm({ mode: 'edit', dayId: detail.dayId, itemId: detail.itemId });
  };

  const closeForm = () => {
    setForm(null);
    if (returnTo) {
      setDetail(returnTo);
      setReturnTo(null);
    }
  };

  const topStyle = topbarH != null ? ({ '--strip-top': `${topbarH}px` } as CSSProperties) : undefined;

  return (
    <div className={s.page} style={topStyle}>
      <DayStrip days={days} selectedId={day.id} today={today} onSelect={selectDay} />

      <DayHeader day={day} variantId={variantId} />

      {(variants.length > 0 || hasSplit) && (
        <div className={s.controls}>
          {variants.length > 0 && variantId && (
            <div>
              <span className={s.controlLabel}>
                這天有兩種玩法，選一個
              </span>
              <Segmented
                label="選擇方案"
                value={variantId}
                onChange={(v) => setVariant(day.id, v)}
                options={variants.map((v) => ({ value: v.id, label: v.label.split('：')[0] }))}
              />
              {currentVariant && (
                <p className={s.variantNote}>
                  <strong>{currentVariant.label}</strong>
                  {currentVariant.description}
                </p>
              )}
            </div>
          )}
          {hasSplit && (
            <div>
              <span className={s.controlLabel}>兵分兩路，看誰的行程</span>
              <Segmented<ParticipantFilter>
                label="篩選參加者"
                value={filter}
                onChange={(v) => setFilterState({ dayId: day.id, value: v })}
                options={[
                  { value: 'all', label: '全部' },
                  { value: 'couple', label: `${nameOf('me')}和${nameOf('wife')}` },
                  { value: 'mom', label: nameOf('mom') },
                ]}
              />
            </div>
          )}
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState
          icon={<CalendarX />}
          title="這天還沒有安排"
          body={filter === 'all' ? '先加第一個項目，之後可以上下移動調整順序。' : '這個篩選下沒有項目，切回「全部」看看。'}
          action={
            <Button variant="primary" icon={<Plus />} onClick={openAdd}>
              新增行程項目
            </Button>
          }
        />
      ) : (
        <>
          <ol className={s.timeline} aria-label={`Day ${day.dayNumber} 行程`}>
            {visible.map((item, i) => (
              <Fragment key={item.id}>
                {nowIdx === i && <NowRow label={nowLabel} />}
                {i > 0 && item.transport && <TransportRow leg={item.transport} />}
                <ItemRow
                  item={item}
                  onOpen={(it) => setDetail({ dayId: day.id, itemId: it.id })}
                  onToggleDone={(it) => toggleItemDone(day.id, it.id)}
                />
              </Fragment>
            ))}
            {nowIdx === visible.length && <NowRow label={nowLabel} />}
          </ol>
          <div className={s.addRow}>
            <Button block icon={<Plus />} onClick={openAdd}>
              新增行程項目
            </Button>
          </div>
        </>
      )}

      <button type="button" className={s.fab} onClick={openAdd} aria-label="新增行程項目" title="新增行程項目">
        <Plus aria-hidden="true" />
      </button>

      <ItemDetailSheet
        open={!!detailItem}
        day={detailDay}
        item={detailItem}
        canMoveUp={detailPos > 0}
        canMoveDown={detailPos >= 0 && detailPos < visible.length - 1}
        onClose={() => setDetail(null)}
        onEdit={editDetail}
        onMove={moveDetail}
        onDelete={deleteDetail}
        onShowOnMap={() => detail && useUI.getState().go('map', { dayId: detail.dayId, itemId: detail.itemId })}
      />
      <ItemFormSheet target={form} onClose={closeForm} />
    </div>
  );
}
