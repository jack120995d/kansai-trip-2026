import { useMemo, type ReactNode, type Ref } from 'react';
import { BedDouble, Check, ChevronUp, Footprints, MapPinOff, Navigation, Route, Waypoints, X } from 'lucide-react';
import type { DayPlan, ItineraryItem } from '@/types';
import { dateLabel, formatDuration, timeRange } from '@/lib/date';
import { directionsUrl, multiStopUrl, travelModeFor } from '@/lib/maps';
import { Badge, Button, EmptyState, KIND_META } from '@/ui';
import { KIND_COLOR, buildSections, canWalkWholeDay, dayColor, formatKm, legBetween, sectionKm, totalKm, type Section, type Stop } from './mapModel';
import s from './StopPanel.module.css';

export interface DayGroup {
  day: DayPlan;
  stops: Stop[];
}

export interface OptPreview {
  beforeKm: number;
  afterKm: number;
  /** 套用後的順序（目前方案的所有項目） */
  order: { id: string; title: string; moved: boolean }[];
}

interface Props {
  panelRef: Ref<HTMLElement>;
  /** 沒有地圖可用時，清單直接攤開、不能收合 */
  docked: boolean;
  expanded: boolean;
  onToggle(): void;
  mode: 'day' | 'all';
  day?: DayPlan;
  variantLabel?: string;
  stops: Stop[];
  items: ItineraryItem[];
  groups: DayGroup[];
  /** 兵分兩路的路線名稱，例如「媽媽」「我和太太」 */
  trackName(key: string): string;
  onPickStop(stop: Stop): void;
  onPickDay(dayId: string): void;
  onOptimize(): void;
  opt: OptPreview | null;
  onApplyOpt(): void;
  onCancelOpt(): void;
}

const MAX_MOBILE_WALK_STOPS = 5; // 行動版 Google 地圖最多支援 3 個途經點
/** 超過這個直線距離就不顯示步行時間，改提醒搭車（5 小時的步行估算沒有參考價值） */
const MAX_WALK_KM = 3;

export function StopPanel(p: Props) {
  const open = p.docked || p.expanded;
  const isAll = p.mode === 'all';
  const sections = useMemo(() => buildSections(p.stops), [p.stops]);
  const split = sections.length > 1;
  const km = totalKm(p.stops);
  const mappedStops = p.stops.filter((st) => !st.approx); // 位置未定的站不放進 Google 地圖路線
  const approxCount = p.stops.length - mappedStops.length;
  const routeUrl = !isAll && !split && p.stops.length <= MAX_MOBILE_WALK_STOPS && canWalkWholeDay(p.items, p.stops)
    ? multiStopUrl(mappedStops.map((st) => st.location), 'walking')
    : null;

  const title = isAll ? `全部 ${p.groups.length} 天` : p.day ? `Day ${p.day.dayNumber}・${p.day.title}` : '行程';
  const dist = split ? '兵分兩路' : `全程 ${formatKm(km)} km`;
  const meta = isAll
    ? `共 ${p.groups.reduce((n, g) => n + g.stops.length, 0)} 站`
    : `${p.stops.length} 站・${dist}${approxCount ? `・${approxCount} 站位置未定` : ''}${p.variantLabel ? `・${p.variantLabel}` : ''}`;
  const routeHint = isAll ? '請先選擇某一天' : '請用各站的「導航」分段前往';

  return (
    <section ref={p.panelRef} className={[s.panel, p.docked && s.docked].filter(Boolean).join(' ')} aria-label="站點清單">
      <button
        type="button"
        className={s.summary}
        aria-expanded={open}
        aria-controls="map-stop-list"
        disabled={p.docked}
        onClick={p.onToggle}
      >
        <span className={s.sumText}>
          <span className={s.sumTitle}>{title}</span>
          <span className={`${s.sumMeta} num`}>{meta}</span>
        </span>
        {!p.docked && <ChevronUp className={[s.chevron, open && s.chevronOpen].filter(Boolean).join(' ')} aria-hidden="true" />}
      </button>

      {open && (
        <div className={s.body} id="map-stop-list">
          <div className={s.actions}>
            {routeUrl ? (
              <a className={s.routeLink} href={routeUrl} target="_blank" rel="noreferrer">
                <Route aria-hidden="true" />
                整天步行路線
              </a>
            ) : (
              <button type="button" className={s.routeLink} disabled title={routeHint}>
                <Route aria-hidden="true" />
                整天步行路線
              </button>
            )}
            <Button
              icon={<Waypoints />}
              disabled={isAll || !p.day}
              title={isAll ? '請先選擇某一天' : '調整可彈性項目的順序，縮短移動距離'}
              onClick={p.onOptimize}
            >
              優化動線
            </Button>
          </div>
          {!isAll && !routeUrl && (
            <p className={s.note}>請用各站的「導航」分段前往。整天步行路線適用於位置已確認的短程行程，最多帶入 5 站。</p>
          )}

          {p.opt && <OptCard opt={p.opt} onApply={p.onApplyOpt} onCancel={p.onCancelOpt} />}

          {isAll ? (
            <DayList groups={p.groups} onPickDay={p.onPickDay} />
          ) : (
            <StopList sections={sections} trackName={p.trackName} onPick={p.onPickStop} />
          )}
        </div>
      )}
    </section>
  );
}

function OptCard({ opt, onApply, onCancel }: { opt: OptPreview; onApply(): void; onCancel(): void }) {
  const saved = opt.beforeKm - opt.afterKm;
  const pct = opt.beforeKm > 0 ? Math.round((saved / opt.beforeKm) * 100) : 0;
  return (
    <div className={s.opt} role="region" aria-label="動線優化建議">
      <div className={s.optHead}>
        <Badge tone="moss">建議</Badge>
        <span className={`${s.optSave} num`}>
          省 {formatKm(saved)} km（約 {pct}%）
        </span>
      </div>
      <p className={`${s.optNums} num`}>
        {formatKm(opt.beforeKm)} km → {formatKm(opt.afterKm)} km（直線距離）
      </p>
      <ol className={s.optList}>
        {opt.order.map((o, i) => (
          <li key={o.id} className={o.moved ? s.optMoved : undefined}>
            <span className={`${s.optNo} num`}>{i + 1}</span>
            <span className={s.optTitle}>{o.title}</span>
            {o.moved && <span className={s.optTag}>調整</span>}
          </li>
        ))}
      </ol>
      <p className={s.note}>只會調整「可彈性」的項目；各項目的時間欄位不會自動改，套用後請到行程頁確認。</p>
      <div className={s.optButtons}>
        <Button variant="primary" icon={<Check />} onClick={onApply}>
          套用
        </Button>
        <Button icon={<X />} onClick={onCancel}>
          取消
        </Button>
      </div>
    </div>
  );
}

function sectionTitle(sec: Section, trackName: (key: string) => string): string {
  if (sec.key === 'before') return '分開前（全員）';
  if (sec.key === 'after') return '會合後（全員）';
  return `${trackName(sec.track)}這一路`;
}

function StopList({ sections, trackName, onPick }: { sections: Section[]; trackName(key: string): string; onPick(stop: Stop): void }) {
  if (sections.every((sec) => sec.stops.length === 0)) {
    return <EmptyState title="這天沒有可顯示在地圖上的項目" body="行程項目補上地點座標後，會依序列在這裡。" />;
  }
  const labelled = sections.length > 1;
  return (
    <div className={s.sections}>
      {sections.map((sec) => (
        <section key={sec.key} className={s.section} aria-label={labelled ? sectionTitle(sec, trackName) : undefined}>
          {labelled && (
            <div className={s.sectionHead}>
              <span className={s.sectionTitle}>{sectionTitle(sec, trackName)}</span>
              {sectionKm(sec) > 0 && <span className={`${s.sectionKm} num`}>{formatKm(sectionKm(sec))} km</span>}
            </div>
          )}
          <ol className={s.list}>{rowsOf(sec, onPick)}</ol>
        </section>
      ))}
    </div>
  );
}

/** 區段內的列；距離從「前一個有位置的站」算起，位置未定的站不接距離 */
function rowsOf(sec: Section, onPick: (stop: Stop) => void): ReactNode[] {
  const rows: ReactNode[] = [];
  let lastMapped: Stop | undefined = sec.from;
  for (const stop of sec.stops) {
    rows.push(<StopRow key={stop.key} stop={stop} prev={lastMapped} onPick={onPick} />);
    if (!stop.approx) lastMapped = stop;
  }
  return rows;
}

function StopRow({ stop, prev, onPick }: { stop: Stop; prev?: Stop; onPick(stop: Stop): void }) {
  const leg = prev && !stop.approx ? legBetween(prev.location, stop.location) : null;
  const transport = stop.items[0].transport;
  const Icon = KIND_META[stop.kind].Icon;
  const when = timeRange(stop.time, stop.endTime);
  return (
    <li className={s.itemWrap}>
      {leg && (
        <div className={`${s.leg} num`}>
          <Footprints aria-hidden="true" />
          {formatKm(leg.km)} km・{transport && transport.mode !== 'walk'
            ? (transport.line ?? '依行程交通方式')
            : leg.km <= MAX_WALK_KM ? `步行約 ${formatDuration(leg.walkMin)}` : '距離較遠，建議搭車'}
        </div>
      )}
      <div className={[s.item, stop.done && s.itemDone].filter(Boolean).join(' ')}>
        <button
          type="button"
          className={s.pick}
          onClick={() => onPick(stop)}
          aria-label={stop.approx ? `${stop.title}（位置未定，地圖上沒有標記）` : `在地圖上看 ${stop.title}`}
        >
          <span className={`${s.order} num`} style={{ ['--c' as string]: stop.approx ? 'var(--ink-3)' : KIND_COLOR[stop.kind] }}>
            {stop.approx ? <MapPinOff aria-hidden="true" /> : stop.kind === 'hotel' ? <BedDouble aria-hidden="true" /> : stop.order}
          </span>
          <span className={s.text}>
            <span className={s.title}>{stop.title}</span>
            <span className={`${s.meta} num`}>
              <Icon aria-hidden="true" />
              {[when, KIND_META[stop.kind].label].filter(Boolean).join('・')}
              {stop.approx && <Badge tone="gold">位置未定</Badge>}
            </span>
          </span>
        </button>
        <a
          className={s.go}
          href={directionsUrl(stop.location, travelModeFor(stop.items[0].transport?.mode))}
          target="_blank"
          rel="noreferrer"
          aria-label={`導航到 ${stop.title}`}
        >
          <Navigation aria-hidden="true" />
          導航
        </a>
      </div>
    </li>
  );
}

function DayList({ groups, onPickDay }: { groups: DayGroup[]; onPickDay(dayId: string): void }) {
  return (
    <ul className={s.list}>
      {groups.map(({ day, stops }) => (
        <li key={day.id} className={s.itemWrap}>
          <button type="button" className={s.dayRow} onClick={() => onPickDay(day.id)}>
            <span className={`${s.order} num`} style={{ ['--c' as string]: dayColor(day.dayNumber) }}>
              {day.dayNumber}
            </span>
            <span className={s.text}>
              <span className={s.title}>{day.title}</span>
              <span className={`${s.meta} num`}>
                {dateLabel(day.date)}・{stops.length} 站・{buildSections(stops).length > 1 ? '兵分兩路' : `${formatKm(totalKm(stops))} km`}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
