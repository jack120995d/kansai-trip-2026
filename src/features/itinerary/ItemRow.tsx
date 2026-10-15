import { Banknote, Check, TriangleAlert } from 'lucide-react';
import type { ItineraryItem, TransportLeg } from '@/types';
import { formatDuration } from '@/lib/date';
import { Badge, Card, KIND_META, MODE_META, PlaceImage, TravelerDots } from '@/ui';
import { BOOKING_META, costBreakdown, fareLabel } from './itemMeta';
import s from './ItineraryPage.module.css';

function CostLine({ item }: { item: ItineraryItem }) {
  if (item.costJPY === 0) {
    return (
      <span className={s.cost}>
        <Banknote aria-hidden="true" />
        免費
      </span>
    );
  }
  const b = costBreakdown(item);
  if (!b) return item.costNote ? <span className={s.costDetail}>{item.costNote}</span> : null;
  return (
    <span className={s.cost}>
      <Banknote aria-hidden="true" />
      <span className="num">{b.total}</span>
      <span className={s.costDetail}>{b.formula}</span>
    </span>
  );
}

export function ItemRow({
  item,
  onOpen,
  onToggleDone,
}: {
  item: ItineraryItem;
  onOpen: (item: ItineraryItem) => void;
  onToggleDone: (item: ItineraryItem) => void;
}) {
  const { Icon, label } = KIND_META[item.kind];
  const booking = item.booking ? BOOKING_META[item.booking.status] : null;
  const hasMeta = item.costJPY != null || !!item.costNote;

  return (
    <li id={`it-${item.id}`} className={s.row} data-done={item.done ? '' : undefined}>
      <div className={s.timeCol}>
        {item.time ? (
          <span className={`num ${s.time}`}>{item.time}</span>
        ) : (
          <span className={`num ${s.timeNone}`} aria-label="未設定時間">
            --:--
          </span>
        )}
        {item.endTime && (
          <span className={`num ${s.timeEnd}`}>
            <span className="visually-hidden">到</span>
            {item.endTime}
          </span>
        )}
        <button
          type="button"
          className={s.check}
          aria-pressed={!!item.done}
          aria-label={`${item.done ? '取消完成' : '標記完成'}：${item.title}`}
          onClick={() => onToggleDone(item)}
        >
          <span className={s.checkBox}>{item.done && <Check aria-hidden="true" />}</span>
        </button>
      </div>

      <div className={s.rail} aria-hidden="true">
        <span className={s.dot} />
      </div>

      <Card padded={false} className={s.card}>
        <button type="button" className={s.main} onClick={() => onOpen(item)} aria-haspopup="dialog">
          <span className={s.top}>
            <span className={s.text}>
              <span className={s.eyebrowRow}>
                <span className={s.kind}>
                  <Icon aria-hidden="true" />
                  {label}
                </span>
                {booking && <Badge tone={booking.tone}>{booking.label}</Badge>}
                <TravelerDots ids={item.participants} hideIfAll />
              </span>
              <span className={s.title}>{item.title}</span>
              {item.description && <span className={s.desc}>{item.description}</span>}
            </span>
            {item.wiki && <PlaceImage wiki={item.wiki} name={item.title} ratio="1 / 1" width={160} showCredit={false} className={s.thumb} />}
          </span>
          {item.alerts?.map((a, i) => (
            <span key={i} className={s.alert}>
              <TriangleAlert aria-hidden="true" />
              <span>{a}</span>
            </span>
          ))}
          {hasMeta && (
            <span className={s.metaRow}>
              <CostLine item={item} />
            </span>
          )}
        </button>
      </Card>
    </li>
  );
}

/** 兩個項目之間的交通段：路線色塊＋路線名＋時間＋票價 */
export function TransportRow({ leg }: { leg: TransportLeg }) {
  const meta = MODE_META[leg.mode];
  const Icon = meta.Icon;
  const fare = fareLabel(leg);
  return (
    <li className={s.legRow}>
      <div />
      <div className={s.rail} aria-hidden="true" />
      <div className={s.leg}>
        <span className={s.legIcon} style={{ background: meta.color }} aria-hidden="true">
          <Icon />
        </span>
        <span className={s.legText}>
          <span className={s.legLine}>
            <span className="visually-hidden">交通：</span>
            {leg.line ?? meta.label}
          </span>
          {(leg.minutes != null || fare) && (
            <span className={s.legMeta}>
              {leg.minutes != null && <span className="num">{formatDuration(leg.minutes)}</span>}
              {fare && <span className="num">{fare}</span>}
            </span>
          )}
          {leg.note && <span className={s.legNote}>{leg.note}</span>}
        </span>
      </div>
    </li>
  );
}

/** 「現在 HH:mm」分隔線（旅途中、選中當天才會出現） */
export function NowRow({ label }: { label: string }) {
  return (
    <li className={s.nowRow} aria-label={label}>
      <div />
      <div className={s.rail} aria-hidden="true">
        <span className={s.nowDot} />
      </div>
      <div className={s.nowBody}>
        <span className={`num ${s.nowLabel}`}>{label}</span>
      </div>
    </li>
  );
}
