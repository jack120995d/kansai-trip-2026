import { useMemo } from 'react';
import { CITIES } from '@/data/trip';
import { dateLabel, tokyoDate } from '@/lib/date';
import { dayCostJPY, formatJPY, formatTWD } from '@/lib/money';
import { useEffectiveRate } from '@/store/selectors';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { Badge, SectionHeader, WALK_LEVEL_LABEL, type Tone } from '@/ui';
import type { DashPhase } from './logic';
import { cx } from './util';
import s from './dashboard.module.css';

const WALK_TONE: Record<'easy' | 'moderate' | 'hard', Tone> = { easy: 'moss', moderate: 'gold', hard: 'maple' };

/** 七天迷你列表：點一天就跳到該日行程 */
export function WeekSummary({ now, phase }: { now: Date; phase: DashPhase }) {
  const days = useTripStore((st) => st.days);
  const variantByDay = useTripStore((st) => st.variantByDay);
  const { rate } = useEffectiveRate();
  const go = useUI((st) => st.go);
  const sorted = useMemo(() => [...days].sort((a, b) => a.date.localeCompare(b.date)), [days]);
  const today = tokyoDate(now);

  return (
    <section className={s.section} id="dash-week" aria-labelledby="dash-week-title">
      <SectionHeader eyebrow="七日摘要" id="dash-week-title" title="每天做什麼、走多累" />
      <ul className={s.week}>
        {sorted.map((d) => {
          const cost = dayCostJPY(d, variantByDay[d.id]);
          const isToday = phase === 'during' && d.date === today;
          return (
            <li key={d.id}>
              <button
                type="button"
                className={cx(s.weekRow, isToday && s.weekToday)}
                aria-current={isToday ? 'date' : undefined}
                onClick={() => go('plan', { dayId: d.id })}
              >
                <span className={s.weekDateCol}>
                  <span className={s.weekDayNo}>Day {d.dayNumber}</span>
                  <span className={cx('num', s.weekDate)}>{dateLabel(d.date)}</span>
                </span>
                <span className={s.weekMain}>
                  <span className={s.weekTitle}>{d.title}</span>
                  <span className={s.weekMeta}>
                    <span className={s.weekCity}>{CITIES[d.city]?.name ?? d.city}</span>
                    <Badge tone={WALK_TONE[d.walkLevel]}>步行 {WALK_LEVEL_LABEL[d.walkLevel]}</Badge>
                    {isToday && <Badge tone="maple">今天</Badge>}
                    <span className={s.weekCost}>
                      {cost > 0 ? (
                        <>
                          <span className="num">{formatJPY(cost)}</span>
                          <span className={cx('num', s.weekCostSub)}>{formatTWD(cost * rate)}</span>
                        </>
                      ) : (
                        <span className={s.weekCostSub}>未估算費用</span>
                      )}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
