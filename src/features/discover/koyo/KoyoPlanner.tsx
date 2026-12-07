import { useId, useMemo, useState } from 'react';
import { CalendarDays, CalendarSearch, ExternalLink, Footprints, Info, Moon, SearchX } from 'lucide-react';
import { KOYO_SPOTS } from '@/data/koyo';
import { TRIP } from '@/data/trip';
import { dateLabel, shortDate } from '@/lib/date';
import { useTripStore } from '@/store/useTripStore';
import { Button, Card, Chip, EmptyState, Field, TextInput } from '@/ui';
import { KoyoAddSheet } from './KoyoAddSheet';
import { KoyoCard } from './KoyoCard';
import {
  KOYO_PREFS,
  PREF_NAME,
  bestWindow,
  daySummary,
  filterSpots,
  formatDateList,
  isNoticeablyBetter,
  kokotoUrl,
  query,
  togglePref,
  validateRange,
  type DaySummary,
  type PrefSelection,
} from './koyo';
import { plannedKoyoIds } from './koyoPlan';
import s from './KoyoPlanner.module.css';

function regionLabel(prefs: PrefSelection): string {
  if (prefs === 'all' || prefs.length === 0) return '關西';
  return prefs.map((p) => PREF_NAME[p]).join('・');
}

function windowLabel(start: string, end: string): string {
  return start === end ? shortDate(start) : `${shortDate(start)}–${shortDate(end)}`;
}

/**
 * 每天一根長條：高度是當天正值見頃的景點數，最佳日期用紅葉色強調。
 * 整段都沒有見頃時，改用「看得到紅葉的景點數」（轉紅中、散りもみじ 也算）。
 */
function DayBars({ summary }: { summary: DaySummary }) {
  const { days, bestDates, bestBy } = summary;
  const best = new Set(bestDates);
  const byViewable = bestBy !== 'peak';
  const valueOf = (d: DaySummary['days'][number]) => (byViewable ? d.viewableCount : d.peakCount);
  const max = Math.max(1, ...days.map(valueOf));
  const compact = days.length <= 14;
  return (
    <ol className={s.bars} aria-label={byViewable ? '每天看得到紅葉的景點數' : '每天正值見頃的景點數'}>
      {days.map((d, i) => {
        const isBest = best.has(d.date);
        const label = `${dateLabel(d.date)}：見頃 ${d.peakCount} 處，可賞 ${d.viewableCount} 處${isBest ? '（最佳日期）' : ''}`;
        const dayOfMonth = Number(d.date.slice(8));
        const showLabel = compact || i === 0 || i === days.length - 1 || i % 5 === 0;
        const text = i === 0 || dayOfMonth === 1 ? shortDate(d.date) : String(dayOfMonth);
        return (
          <li key={d.date} className={[s.bar, isBest && s.barBest].filter(Boolean).join(' ')} title={label} aria-label={label}>
            {compact && <span className={`${s.barCount} num`}>{valueOf(d)}</span>}
            <span className={s.track}>
              <span className={s.fill} style={{ height: `${(valueOf(d) / max) * 100}%` }} />
            </span>
            <span className={`${s.barLabel} num`}>{showLabel ? text : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * 紅葉查詢：輸入日期與地區，立刻列出那幾天看得到紅葉的景點。
 * 資料是內建的「例年見頃」，不是即時預測；每個景點都附即時情報連結。
 */
export function KoyoPlanner() {
  const days = useTripStore((st) => st.days);

  const [start, setStart] = useState<string>(TRIP.startDate);
  const [end, setEnd] = useState<string>(TRIP.endDate);
  const [prefs, setPrefs] = useState<PrefSelection>('all');
  const [easyOnly, setEasyOnly] = useState(false);
  const [lightUpOnly, setLightUpOnly] = useState(false);
  const [addId, setAddId] = useState<string | null>(null);
  const uid = useId().replace(/:/g, '');
  const errorId = `koyo-range-${uid}`;
  const titleId = `koyo-summary-${uid}`;

  const error = validateRange(start, end);
  const filtersActive = easyOnly || lightUpOnly;

  const tripDates = days.map((d) => d.date).sort();
  const tripStart = tripDates[0] ?? TRIP.startDate;
  const tripEnd = tripDates[tripDates.length - 1] ?? TRIP.endDate;

  const planned = useMemo(() => plannedKoyoIds(KOYO_SPOTS, days), [days]);

  const analysis = useMemo(() => {
    if (validateRange(start, end)) return null;
    const results = query(KOYO_SPOTS, { start, end, prefs, easyOnly, lightUpOnly });
    const pool = filterSpots(KOYO_SPOTS, { prefs, easyOnly, lightUpOnly });
    const summary = daySummary(pool, start, end, prefs);
    const queryPeakTotal = summary.days.reduce((n, d) => n + d.peakCount, 0);
    const win = bestWindow(pool, prefs, summary.days.length, Number(start.slice(0, 4)));
    return { results, summary, win, suggest: isNoticeablyBetter(win, start, end, queryPeakTotal) };
  }, [start, end, prefs, easyOnly, lightUpOnly]);

  const region = regionLabel(prefs);
  const addSpot = addId ? KOYO_SPOTS.find((x) => x.id === addId) : undefined;
  const addPeakDates = addId ? (analysis?.results.find((r) => r.spot.id === addId)?.peakDates ?? []) : [];

  function applyWindow() {
    if (!analysis?.win) return;
    setStart(analysis.win.start);
    setEnd(analysis.win.end);
  }

  function clearFilters() {
    setEasyOnly(false);
    setLightUpOnly(false);
  }

  const peakSpots = analysis ? analysis.results.filter((r) => r.peakDays > 0).length : 0;
  const bestPeak = analysis?.summary.days.find((d) => d.date === analysis.summary.bestDates[0])?.peakCount ?? 0;

  return (
    <div className={s.root}>
      <Card as="section" className={s.query} aria-label="查詢條件">
        <div className={s.dates}>
          <Field label="出發日期">
            {(p) => (
              <TextInput
                {...p}
                type="date"
                value={start}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                onChange={(e) => setStart(e.target.value)}
              />
            )}
          </Field>
          <Field label="結束日期">
            {(p) => (
              <TextInput
                {...p}
                type="date"
                value={end}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                onChange={(e) => setEnd(e.target.value)}
              />
            )}
          </Field>
        </div>
        {error && (
          <p id={errorId} className={s.error} role="alert">
            {error}
          </p>
        )}
        <Button
          icon={<CalendarDays />}
          onClick={() => {
            setStart(tripStart);
            setEnd(tripEnd);
          }}
        >
          用我的行程日期（{windowLabel(tripStart, tripEnd)}）
        </Button>

        <div className={s.chipRow} role="group" aria-label="地區">
          <span className={s.rowLabel} aria-hidden="true">
            地區
          </span>
          <Chip selected={prefs === 'all'} onClick={() => setPrefs('all')}>
            全部關西
          </Chip>
          {KOYO_PREFS.map((p) => (
            <Chip key={p} selected={prefs !== 'all' && prefs.includes(p)} onClick={() => setPrefs(togglePref(prefs, p))}>
              {PREF_NAME[p]}
            </Chip>
          ))}
        </div>

        <div className={s.chipRow} role="group" aria-label="條件">
          <span className={s.rowLabel} aria-hidden="true">
            條件
          </span>
          <Chip icon={<Footprints />} selected={easyOnly} onClick={() => setEasyOnly(!easyOnly)}>
            長輩輕鬆
          </Chip>
          <Chip icon={<Moon />} selected={lightUpOnly} onClick={() => setLightUpOnly(!lightUpOnly)}>
            夜間點燈
          </Chip>
        </div>
      </Card>

      <div className={s.note}>
        <p>
          <Info aria-hidden="true" />
          <span><strong>例年推估</strong>依歷年見頃日期計算。今年的預報與現地狀況請開啟外部情報，需連網。</span>
        </p>
        {!error && (
          <a className={s.linkBtn} href={kokotoUrl(start, end, prefs)} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden="true" />
            外部情報・kokoto 今年預報
            <span className="visually-hidden">（另開新視窗）</span>
          </a>
        )}
      </div>

      {analysis && analysis.results.length > 0 && (
        <Card as="section" className={s.summaryCard} aria-labelledby={titleId}>
          <h3 className={s.summaryTitle} id={titleId}>
            例年推估有 <span className={`num ${s.bigNum}`}>{analysis.results.length}</span> 個景點可賞紅葉
          </h3>
          <p className={s.summarySub}>
            {region}・{windowLabel(start, end)}，其中 <span className="num">{peakSpots}</span> 個在這段期間有見頃日
          </p>
          <DayBars summary={analysis.summary} />
          {analysis.summary.bestBy === 'peak' && (
            <p className={s.best}>
              例年推估最佳日期：{formatDateList(analysis.summary.bestDates)}
              <span className={s.bestSub}>（當天有 {bestPeak} 處見頃）</span>
            </p>
          )}
          {analysis.summary.bestBy === 'viewable' && (
            <p className={s.best}>
              沒有景點正值見頃，可賞景點最多的日期：{formatDateList(analysis.summary.bestDates)}
            </p>
          )}
          {analysis.suggest && analysis.win && (
            <div className={s.suggest}>
              <p>
                {region}最多景點見頃的時段：<span className="num">{windowLabel(analysis.win.start, analysis.win.end)}</span>
                <span className={s.bestSub}>（平均每天約 {Math.round(analysis.win.avgPeakPerDay)} 處見頃）</span>
              </p>
              <Button icon={<CalendarSearch />} onClick={applyWindow}>
                改查這段日期
              </Button>
            </div>
          )}
        </Card>
      )}

      {analysis && analysis.results.length === 0 && (
        <EmptyState
          icon={<SearchX />}
          title="例年推估這段期間無可賞景點"
          body={
            analysis.win
              ? `${windowLabel(start, end)}${region}多數已落葉，或還沒轉紅。${region}最多景點見頃的時段是 ${windowLabel(analysis.win.start, analysis.win.end)}。`
              : '試著放寬條件，或換一段日期。'
          }
          action={
            analysis.win ? (
              <Button variant="primary" icon={<CalendarSearch />} onClick={applyWindow}>
                改查這段日期
              </Button>
            ) : filtersActive ? (
              <Button variant="primary" onClick={clearFilters}>
                清除條件
              </Button>
            ) : undefined
          }
        />
      )}

      {analysis && analysis.results.length > 0 && (
        <>
          <p className={s.count} role="status" aria-live="polite">
            共 <span className="num">{analysis.results.length}</span> 處，依可賞天數與見頃排序
          </p>
          <ul className={s.legend} aria-label="逐日方塊圖例">
            <li>
              <span className={`${s.swatch} ${s.swatchPeak}`} aria-hidden="true" />
              見頃
            </li>
            <li>
              <span className={`${s.swatch} ${s.swatchEarly}`} aria-hidden="true" />
              轉紅中
            </li>
            <li>
              <span className={`${s.swatch} ${s.swatchLate}`} aria-hidden="true" />
              散りもみじ
            </li>
            <li>
              <span className={`${s.swatch} ${s.swatchNone}`} aria-hidden="true" />
              看不到
            </li>
          </ul>
          <ul className={s.list}>
            {analysis.results.map((r) => (
              <li key={r.spot.id}>
                <KoyoCard result={r} planned={planned.has(r.spot.id)} onAdd={() => setAddId(r.spot.id)} />
              </li>
            ))}
          </ul>
        </>
      )}

      {addSpot && <KoyoAddSheet key={addSpot.id} spot={addSpot} peakDates={addPeakDates} onClose={() => setAddId(null)} />}
    </div>
  );
}
