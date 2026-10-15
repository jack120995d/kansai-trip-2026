import { useMemo } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudOff,
  CloudRain,
  CloudSnow,
  CloudSun,
  RefreshCw,
  Shirt,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { CITIES } from '@/data/trip';
import { dateLabel, tokyoDate } from '@/lib/date';
import { useOnline } from '@/lib/hooks';
import { useTripStore } from '@/store/useTripStore';
import { IconButton, SectionHeader } from '@/ui';
import type { DashPhase } from './logic';
import { ANCHOR_CITY, useTripWeather } from './useTripWeather';
import { cx, formatStamp } from './util';
import {
  buildWeatherRows,
  formatYears,
  summarizeWeather,
  wmoInfo,
  type DayWeather,
  type RainInfo,
  type TripWeather,
  type WeatherIconKey,
  type WeatherMeta,
  type WeatherRow,
  type WeatherSource,
} from './weather';
import s from './dashboard.module.css';

const ICONS: Record<WeatherIconKey, LucideIcon> = {
  sun: Sun,
  'cloud-sun': CloudSun,
  cloud: Cloud,
  'cloud-fog': CloudFog,
  'cloud-drizzle': CloudDrizzle,
  'cloud-rain': CloudRain,
  'cloud-snow': CloudSnow,
  'cloud-lightning': CloudLightning,
};

const SOURCE_TAG: Record<WeatherSource, string> = {
  forecast: '預報',
  archive: '往年平均',
  normal: '概略值',
};

function rainText(r: RainInfo | null): string {
  if (!r) return '';
  if (r.kind === 'chance') return `降雨機率 ${r.pct}%`;
  if (r.kind === 'ratio') return `往年雨天比例 ${r.pct}%`;
  return `降雨機率約 ${r.pct}%`;
}

export function WeatherCard({ now, phase }: { now: Date; phase: DashPhase }) {
  const days = useTripStore((st) => st.days);
  const online = useOnline();
  const { state, rows, reload } = useTripWeather(days);
  const busy = state.status === 'loading' || state.refreshing;
  const today = tokyoDate(now);

  const data = state.status === 'ready' ? state.data : null;
  const weatherRows = useMemo(() => (data ? buildWeatherRows(rows, data) : []), [rows, data]);
  const meta = useMemo(() => (data ? summarizeWeather(weatherRows, data) : null), [weatherRows, data]);

  return (
    <section className={s.section} id="dash-weather" aria-labelledby="dash-weather-title">
      <SectionHeader
        eyebrow="天氣・穿著"
        id="dash-weather-title"
        title="京阪神天氣"
        action={
          <IconButton
            label="重新整理天氣"
            icon={<RefreshCw className={busy ? s.spin : undefined} />}
            variant="secondary"
            onClick={reload}
            disabled={busy}
          />
        }
      />
      <div className={s.weather} aria-busy={busy}>
        {!data || !meta ? <WeatherSkeleton rows={rows.length} /> : <WeatherBody data={data} rows={weatherRows} meta={meta} today={today} phase={phase} online={online} />}
      </div>
    </section>
  );
}

function WeatherSkeleton({ rows }: { rows: number }) {
  return (
    <div role="status" aria-label="天氣載入中">
      <div className={s.wxNow}>
        <span className={cx(s.skel, s.skelCircle)} />
        <div className={s.skelStack}>
          <span className={cx(s.skel, s.skelLineWide)} />
          <span className={cx(s.skel, s.skelLineShort)} />
        </div>
      </div>
      {Array.from({ length: Math.max(rows, 3) }, (_, i) => (
        <div key={i} className={s.wxRow}>
          <span className={cx(s.skel, s.skelLineMid)} />
          <span className={cx(s.skel, s.skelLineTemp)} />
          <span className={cx(s.skel, s.skelLineMid)} />
          <span />
          <span className={cx(s.skel, s.skelLineFull)} />
        </div>
      ))}
    </div>
  );
}

function WeatherBody({
  data,
  rows,
  meta,
  today,
  phase,
  online,
}: {
  data: TripWeather;
  rows: WeatherRow[];
  meta: WeatherMeta;
  today: string;
  phase: DashPhase;
  online: boolean;
}) {
  const anchor = data[ANCHOR_CITY];
  const current = anchor?.forecast?.current ?? null;
  const allFailed = !meta.usedForecast && !meta.usedArchive;

  return (
    <>
      <div className={s.wxNow}>
        {current ? (
          <>
            <NowIcon code={current.code} />
            <div>
              <p className={s.wxNowMain}>
                {CITIES[ANCHOR_CITY].name}
                {anchor?.forecastFromCache ? '上次記錄' : '現在'} <span className={cx('num', s.wxNowTemp)}>{Math.round(current.tempC)}°C</span>・{wmoInfo(current.code).label}
              </p>
              <p className={s.wxNowSub}>
                {current.time ? `日本時間 ${current.time.slice(11, 16)} 的觀測值` : ''}
                {anchor?.forecastFromCache ? '（離線資料）' : ''}
              </p>
              {anchor?.forecastAt && (
                <p className={s.wxNowSub}>
                  {anchor.forecastFromCache ? '上次更新' : '更新於'} {formatStamp(anchor.forecastAt)}
                </p>
              )}
            </div>
          </>
        ) : (
          <>
            <span className={s.wxNowIconOff}>
              <CloudOff aria-hidden="true" />
            </span>
            <p className={s.wxNowMain}>{CITIES[ANCHOR_CITY].name}目前氣溫暫時取不到</p>
          </>
        )}
      </div>

      {(allFailed || (!online && meta.stale)) && (
        <p className={s.wxNote} role="status">
          {allFailed
            ? `${online ? '天氣服務暫時連不上' : '目前離線'}，先顯示 12 月的概略氣候值。連上網路後按右上角重新整理。`
            : '目前離線，顯示的是上次取得的資料。'}
        </p>
      )}

      <ul className={s.wxList}>
        {rows.map((r) => (
          <WeatherRowItem key={r.date} row={r} isToday={phase === 'during' && r.date === today} />
        ))}
      </ul>

      <div className={s.wxFoot}>
        {meta.usedForecast && (
          <p>
            預報：Open-Meteo{meta.forecastAt ? `，更新於 ${formatStamp(meta.forecastAt)}` : ''}
            {meta.stale && '（離線資料）'}
          </p>
        )}
        {meta.usedArchive && (
          <p>
            往年平均＝往年同期實測平均（{formatYears(meta.archiveYears)}）：Open-Meteo 歷史資料
            {meta.archiveAt ? `，取得於 ${formatStamp(meta.archiveAt)}` : ''}
          </p>
        )}
        {meta.usedNormal && <p>概略值：依 12 月上中旬平年氣候整理，僅供參考。</p>}
        {(meta.usedArchive || meta.usedNormal) && <p>預報只涵蓋未來 16 天；離該日期不到兩週時，會自動換成預報。</p>}
      </div>
    </>
  );
}

function NowIcon({ code }: { code: number }) {
  const Icon = ICONS[wmoInfo(code).icon];
  return (
    <span className={s.wxNowIcon}>
      <Icon aria-hidden="true" />
    </span>
  );
}

function WeatherRowItem({ row, isToday }: { row: WeatherRow; isToday: boolean }) {
  const w: DayWeather | null = row.weather;
  const city = CITIES[row.city]?.name ?? row.city;
  const Icon = w ? ICONS[w.icon] : null;
  return (
    <li className={cx(s.wxRow, isToday && s.wxToday)}>
      <div className={s.wxDay}>
        <span className={cx('num', s.wxDate)}>{dateLabel(row.date)}</span>
        <span className={s.wxCity}>{city}</span>
        {w && (
          <span className={cx(s.srcTag, s[`src-${w.source}`])} title={w.source === 'archive' ? '往年同期實測平均' : undefined}>
            {SOURCE_TAG[w.source]}
          </span>
        )}
      </div>
      {w ? (
        <>
          <div className={cx('num', s.wxTemp)} aria-label={`最高 ${w.highC} 度，最低 ${w.lowC} 度`}>
            {w.highC}° / {w.lowC}°
          </div>
          <div className={s.wxCond}>
            {Icon && <Icon aria-hidden="true" />}
            {w.label}
          </div>
          <div className={s.wxRain}>{rainText(w.rain)}</div>
          <p className={s.wxAdvice}>
            <Shirt aria-hidden="true" />
            <span>{w.advice}</span>
          </p>
        </>
      ) : (
        <p className={s.wxAdvice}>這個城市暫時沒有天氣資料</p>
      )}
    </li>
  );
}
