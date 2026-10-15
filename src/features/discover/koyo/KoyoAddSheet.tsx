import { useState } from 'react';
import { Check } from 'lucide-react';
import { dateLabel, shortDate, weekdayZh } from '@/lib/date';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { Button, Sheet } from '@/ui';
import { PHASE_LABEL, phaseOn } from './koyo';
import { buildKoyoItem, defaultAddDayId } from './koyoPlan';
import type { KoyoSpot } from './types';
import s from './KoyoPlanner.module.css';

/**
 * 「加入行程」選日期面板：每一天都標出該景點當天的例年狀態，方便挑見頃那天。
 * peakDates＝查詢區間內的見頃日，用來決定預設選哪一天。
 */
export function KoyoAddSheet({ spot, peakDates, onClose }: { spot: KoyoSpot; peakDates: string[]; onClose: () => void }) {
  const days = useTripStore((st) => st.days);
  const addItem = useTripStore((st) => st.addItem);
  const toast = useUI((st) => st.toast);
  const go = useUI((st) => st.go);

  const [dayId, setDayId] = useState(() => defaultAddDayId(peakDates, days));
  const day = days.find((d) => d.id === dayId);

  function confirmAdd() {
    if (!day) return;
    const itemId = addItem(day.id, buildKoyoItem(spot));
    const targetDay = day.id;
    toast(`已加入 ${dateLabel(day.date)}：${spot.name}`, 'success', {
      label: '查看',
      run: () => go('plan', { dayId: targetDay, itemId }),
    });
    onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="加入行程"
      footer={
        <>
          <Button onClick={onClose}>取消</Button>
          <Button variant="primary" icon={<Check />} disabled={!day} onClick={confirmAdd}>
            確定加入
          </Button>
        </>
      }
    >
      <div className={s.addBody}>
        <div className={s.addIntro}>
          <h3 className={s.addTitle}>要加到哪一天？</h3>
          <p className={s.addSub}>{spot.name}（例年見頃只是參考，出發前請再看即時情報）</p>
        </div>

        <div role="radiogroup" aria-label="選擇日期" className={s.dayList}>
          {days.map((d) => {
            const phase = phaseOn(spot, d.date);
            return (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={d.id === dayId}
                className={s.dayRow}
                onClick={() => setDayId(d.id)}
              >
                <span className={s.dayDate}>
                  <span className="num">{shortDate(d.date)}</span>
                  <small>週{weekdayZh(d.date)}</small>
                </span>
                <span className={s.dayText}>
                  Day {d.dayNumber}・{d.title}
                  <small>
                    例年這天：{PHASE_LABEL[phase]}・目前 {d.items.length} 個項目
                  </small>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}
