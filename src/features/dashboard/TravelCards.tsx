import { useRef } from 'react';
import { BedDouble, Info, MapPin, Navigation, PlaneLanding, PlaneTakeoff } from 'lucide-react';
import type { Flight, Stay } from '@/types';
import { CITIES, FLIGHTS, STAYS } from '@/data/trip';
import { dateLabel, diffDays } from '@/lib/date';
import { directionsUrl } from '@/lib/maps';
import { Badge, SectionHeader } from '@/ui';
import { CopyButton } from './CopyButton';
import { isoLocalParts } from './logic';
import { cx } from './util';
import s from './dashboard.module.css';

const TZ_LABEL: Record<string, string> = { TPE: '台灣時間', KIX: '日本時間' };

export function TravelCards() {
  return (
    <section className={s.section} id="dash-travel" aria-labelledby="dash-travel-title">
      <SectionHeader eyebrow="航班與住宿" id="dash-travel-title" title="機票與飯店" />
      <div className={s.stack}>
        {FLIGHTS.map((f) => (
          <FlightPass key={f.id} flight={f} />
        ))}
        {STAYS.map((st) => (
          <StayCard key={st.id} stay={st} />
        ))}
      </div>
    </section>
  );
}

function FlightPass({ flight: f }: { flight: Flight }) {
  const dep = isoLocalParts(f.departAt);
  const arr = isoLocalParts(f.arriveAt);
  const out = f.direction === 'outbound';
  const Icon = out ? PlaneTakeoff : PlaneLanding;
  return (
    <article className={s.pass} aria-label={`${out ? '去程' : '回程'}航班`}>
      <header className={s.passHead}>
        <Badge tone={out ? 'accent' : 'gold'} icon={<Icon aria-hidden="true" />}>
          {out ? '去程' : '回程'}
        </Badge>
        <span className={s.passAirline}>{f.airline}</span>
      </header>
      <div className={s.passRoute}>
        <div className={s.passEnd}>
          <span className={cx('num', s.passCode)}>{f.from.code}</span>
          <span className={s.passCity}>{f.from.name}</span>
          <span className={cx('num', s.passTime)}>{dep?.time ?? '--:--'}</span>
          <span className={s.passDate}>{dep ? dateLabel(dep.date) : ''}</span>
          <span className={s.passDate}>{TZ_LABEL[f.from.code] ?? ''}</span>
        </div>
        <div className={s.passMid} aria-hidden="true">
          <span className={s.passLine} />
          <Icon />
          <span className={s.passLine} />
        </div>
        <div className={cx(s.passEnd, s.passEndRight)}>
          <span className={cx('num', s.passCode)}>{f.to.code}</span>
          <span className={s.passCity}>{f.to.name}</span>
          <span className={cx('num', s.passTime)}>{arr?.time ?? '--:--'}</span>
          <span className={s.passDate}>{arr ? dateLabel(arr.date) : ''}</span>
          <span className={s.passDate}>{TZ_LABEL[f.to.code] ?? ''}</span>
        </div>
      </div>
      <div className={s.passTear} aria-hidden="true" />
      {f.note && (
        <p className={s.passNote}>
          <Info aria-hidden="true" />
          {f.note}
        </p>
      )}
      <p className={s.passNote}>
        <Info aria-hidden="true" />
        航廈與報到櫃台請以訂位確認信為準，出發前一天再確認一次。
      </p>
    </article>
  );
}

function StayCard({ stay: st }: { stay: Stay }) {
  const jaRef = useRef<HTMLParagraphElement>(null);
  const nights = diffDays(st.checkIn, st.checkOut);
  return (
    <article className={s.stay} aria-label={st.name}>
      <header className={s.stayHead}>
        <Badge icon={<BedDouble aria-hidden="true" />}>
          {CITIES[st.city]?.name ?? st.city}・{nights} 晚
        </Badge>
        <span className={cx('num', s.stayDates)}>
          {dateLabel(st.checkIn)} 入住 → {dateLabel(st.checkOut)} 退房
        </span>
      </header>
      <h3 className={cx('display', s.stayName)}>{st.name}</h3>
      <p className={s.stayJa} lang="ja" ref={jaRef}>
        {st.nameJa}
      </p>
      <p className={s.stayAccess}>
        <MapPin aria-hidden="true" />
        {st.access}
      </p>
      <div className={s.stayActions}>
        <a className={cx(s.linkBtn, s.linkPrimary)} href={directionsUrl(st)} target="_blank" rel="noopener noreferrer">
          <Navigation aria-hidden="true" />
          導航
        </a>
        <CopyButton text={st.nameJa} label={`複製${st.name}的日文名稱`} getTarget={() => jaRef.current} doneMessage="已複製日文名稱">
          複製日文名稱
        </CopyButton>
      </div>
      <p className={s.stayHint}>搭計程車時，把上面的日文名稱給司機看。</p>
    </article>
  );
}
