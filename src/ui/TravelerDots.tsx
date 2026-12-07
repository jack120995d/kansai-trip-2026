import type { TravelerId } from '@/types';
import { TRAVELER_IDS } from '@/data/trip';
import { useTravelerName } from '@/store/selectors';
import s from './ui.module.css';

/** 參加者頭像點；全員參加時可選擇不顯示 */
export function TravelerDots({ ids, showLabel = false, hideIfAll = false }: { ids?: TravelerId[]; showLabel?: boolean; hideIfAll?: boolean }) {
  const nameOf = useTravelerName();
  const list = ids && ids.length ? ids : TRAVELER_IDS;
  if (hideIfAll && TRAVELER_IDS.every((id) => list.includes(id))) return null;
  const label = list.map(nameOf).join('、');
  return (
    <span className={s.dots} aria-label={`參加者：${label}`}>
      {list.map((id) => (
        <span key={id} className={s.dot} style={{ background: `var(--traveler-${id})` }} aria-hidden="true">
          {Array.from(nameOf(id))[0]}
        </span>
      ))}
      {showLabel && <span className={s.dotLabel}>{label}</span>}
    </span>
  );
}
