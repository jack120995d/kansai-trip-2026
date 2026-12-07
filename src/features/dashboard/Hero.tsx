import { useEffect, useState } from 'react';
import { AlarmClock, CalendarDays, Navigation, PartyPopper, PlaneTakeoff, Wallet } from 'lucide-react';
import type { ItineraryItem } from '@/types';
import { FLIGHTS, TRIP } from '@/data/trip';
import { countdownTo, dateLabel, timeRange, tokyoDate, tokyoMinutes } from '@/lib/date';
import { useNow } from '@/lib/hooks';
import { directionsUrl, travelModeFor } from '@/lib/maps';
import { formatTWD } from '@/lib/money';
import { useActiveItems, useTravelerName } from '@/store/selectors';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { Badge, Button, KIND_META, ProgressBar } from '@/ui';
import { isFinalDay, isoLocalParts, itemsForTraveler, nowAndNext, pad2, type DashPhase } from './logic';
import { useSpending } from './useSpending';
import { cx } from './util';
import s from './dashboard.module.css';

export function Hero({ phase, now }: { phase: DashPhase; now: Date }) {
  if (phase === 'before') return <BeforeHero />;
  if (phase === 'during') return <DuringHero now={now} />;
  return <AfterHero />;
}

/* ───────── 出發前：倒數 ───────── */

function BeforeHero() {
  // 剩不到 24 小時改成每秒更新並顯示秒數，其餘每 30 秒更新
  const [fast, setFast] = useState(false);
  const now = useNow(fast ? 1000 : 30000);
  const c = countdownTo(TRIP.countdownTarget, now);
  const final = isFinalDay(c.totalMs);
  useEffect(() => {
    if (final !== fast) setFast(final);
  }, [final, fast]);

  const out = FLIGHTS.find((f) => f.direction === 'outbound');
  const dep = out ? isoLocalParts(out.departAt) : null;
  const arr = out ? isoLocalParts(out.arriveAt) : null;

  const spoken = c.past
    ? '已到出發時間'
    : final
      ? `距離出發還有 ${c.hours} 小時 ${c.minutes} 分 ${c.seconds} 秒`
      : `距離出發還有 ${c.days} 天 ${c.hours} 小時 ${c.minutes} 分`;

  return (
    <section className={s.hero} aria-labelledby="hero-title">
      <p className={s.heroEyebrow}>
        {TRIP.title}・{TRIP.subtitle}
      </p>
      <h1 id="hero-title" className={cx('display', s.heroTitle)}>
        {c.past ? '出發囉，旅途愉快' : '距離出發還有'}
      </h1>

      {!c.past && (
        <div className={s.countdown} role="timer" aria-live="off" aria-label={spoken}>
          {final ? (
            <div className={s.cdClock}>
              <span className={cx('num', s.cdClockNum)}>
                {pad2(c.hours)}:{pad2(c.minutes)}:{pad2(c.seconds)}
              </span>
              <span className={s.cdClockUnits}>時 : 分 : 秒</span>
            </div>
          ) : (
            <>
              <div className={s.cdCell}>
                <span className={cx('num', s.cdNum)}>{c.days}</span>
                <span className={s.cdUnit}>天</span>
              </div>
              <div className={s.cdCell}>
                <span className={cx('num', s.cdNum)}>{pad2(c.hours)}</span>
                <span className={s.cdUnit}>時</span>
              </div>
              <div className={s.cdCell}>
                <span className={cx('num', s.cdNum)}>{pad2(c.minutes)}</span>
                <span className={s.cdUnit}>分</span>
              </div>
            </>
          )}
        </div>
      )}

      {out && dep && arr && (
        <div className={s.flightLine}>
          <PlaneTakeoff aria-hidden="true" />
          <div>
            <p className={s.flightLineMain}>
              <span className="num">
                {dateLabel(dep.date)}
                {dep.time}
              </span>{' '}
              {out.from.name} <span aria-hidden="true">→</span>
              <span className="visually-hidden">到</span> <span className="num">{arr.time}</span> {out.to.name}・{out.airline.replace(/航空$/, '')}
            </p>
            <p className={s.flightNote}>起飛為台灣時間，抵達為日本時間</p>
          </div>
        </div>
      )}

      {out?.note && (
        <p className={s.heroNotice}>
          <AlarmClock aria-hidden="true" />
          {out.note}
        </p>
      )}
    </section>
  );
}

/* ───────── 旅途中：現在／下一個 ───────── */

function DuringHero({ now }: { now: Date }) {
  const days = useTripStore((st) => st.days);
  const go = useUI((st) => st.go);
  const today = tokyoDate(now);
  const day = days.find((d) => d.date === today);
  const allItems = useActiveItems(day);
  const owner = useTripStore((st) => st.settings.deviceOwner);
  const nameOf = useTravelerName();
  // 兵分兩路的日子，只看這支手機主人自己的行程
  const items = itemsForTraveler(allItems, owner);
  const filtered = items.length < allItems.length;
  const { current, next, timedCount } = nowAndNext(items, tokyoMinutes(now));

  return (
    <section className={s.hero} aria-labelledby="hero-title">
      <p className={s.heroEyebrow}>
        今天 {dateLabel(today)}
        {day ? `・第 ${day.dayNumber} 天／共 ${days.length} 天` : ''}
      </p>
      <h1 id="hero-title" className={cx('display', s.heroTitle)}>
        {day ? `Day ${day.dayNumber}・${day.title}` : '今天沒有排定的行程'}
      </h1>

      {day && filtered && <p className={s.heroSub}>今天兵分兩路，這裡只顯示「{nameOf(owner)}」的行程。</p>}

      {day && (
        <div className={s.nnWrap}>
          {current && <NowNextPanel kind="now" item={current} />}
          {next && <NowNextPanel kind="next" item={next} />}
          {!current && !next && (
            <p className={s.nnEmpty}>
              {timedCount === 0 ? '今天沒有排定時間的行程，點下面看完整安排。' : '今天排定的行程都結束或完成了，辛苦了。'}
            </p>
          )}
        </div>
      )}

      {day && (
        <div className={s.heroActions}>
          <Button variant="secondary" icon={<CalendarDays />} onClick={() => go('plan', { dayId: day.id })}>
            看今天行程
          </Button>
        </div>
      )}
    </section>
  );
}

function NowNextPanel({ kind, item }: { kind: 'now' | 'next'; item: ItineraryItem }) {
  const { Icon, label } = KIND_META[item.kind];
  const alert = item.alerts?.[0];
  return (
    <article className={cx(s.nnPanel, kind === 'now' && s.nnPanelNow)} aria-label={kind === 'now' ? '現在的行程' : '下一個行程'}>
      <div className={s.nnHead}>
        <Badge tone={kind === 'now' ? 'maple' : 'neutral'}>{kind === 'now' ? '現在' : '下一個'}</Badge>
        <span className={cx('num', s.nnTime)}>{timeRange(item.time, item.endTime)}</span>
        <Badge icon={<Icon aria-hidden="true" />}>{label}</Badge>
      </div>
      <h2 className={cx('display', s.nnTitle)}>{item.title}</h2>
      {item.location && <p className={s.nnMeta}>{item.location.name}</p>}
      {alert && <p className={s.nnAlert}>{alert}</p>}
      {item.location && (
        <div className={s.nnActions}>
          <a
            className={cx(s.linkBtn, s.linkPrimary)}
            href={directionsUrl(item.location, travelModeFor(item.transport?.mode))}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Navigation aria-hidden="true" />
            導航
          </a>
        </div>
      )}
    </article>
  );
}

/* ───────── 回程後：歡迎回家 ───────── */

function AfterHero() {
  const go = useUI((st) => st.go);
  const sp = useSpending();
  return (
    <section className={s.hero} aria-labelledby="hero-title">
      <p className={s.heroEyebrow}>
        {TRIP.title}・{TRIP.subtitle}
      </p>
      <h1 id="hero-title" className={cx('display', s.heroTitle)}>
        <PartyPopper className={s.heroTitleIcon} aria-hidden="true" />
        歡迎回家
      </h1>
      <p className={s.heroSub}>這趟關西之旅平安結束，花費整理在下面。</p>

      <div className={s.afterStats}>
        <div className={s.afterStat}>
          <span className={cx('num', s.afterStatNum)}>{formatTWD(sp.spentTWD)}</span>
          <span className={s.afterStatLabel}>總花費（共 {sp.count} 筆）</span>
        </div>
        <div className={s.afterStat}>
          <span className={cx('num', s.afterStatNum)}>{formatTWD(sp.perPersonTWD)}</span>
          <span className={s.afterStatLabel}>每人平均</span>
        </div>
      </div>
      <div className={s.afterBar}>
        <ProgressBar value={sp.ratio} label="預算使用比例" />
        <p className={s.heroSub}>
          預算 <span className="num">{formatTWD(sp.budgetTWD)}</span>・已用 <span className="num">{Math.round(sp.ratio * 100)}%</span>
        </p>
      </div>
      <div className={s.heroActions}>
        <Button variant="secondary" icon={<Wallet />} onClick={() => go('money')}>
          看記帳明細
        </Button>
      </div>
    </section>
  );
}

