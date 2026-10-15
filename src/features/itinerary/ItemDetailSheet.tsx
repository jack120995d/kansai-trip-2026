import { ArrowDown, ArrowUp, Map as MapIcon, Navigation, Pencil, Trash2, TriangleAlert } from 'lucide-react';
import type { DayPlan, ItineraryItem } from '@/types';
import { dateLabel, formatDuration, timeRange } from '@/lib/date';
import { directionsUrl, travelModeFor } from '@/lib/maps';
import { formatJPY, formatTWD, itemCostJPY, toTWD } from '@/lib/money';
import { useEffectiveRate } from '@/store/selectors';
import { Badge, Button, ConfirmButton, KIND_META, MODE_META, PlaceImage, Sheet, TravelerDots } from '@/ui';
import { BOOKING_META, costBreakdown, fareLabel } from './itemMeta';
import s from './ItemSheets.module.css';

export function ItemDetailSheet({
  open,
  day,
  item,
  canMoveUp,
  canMoveDown,
  onClose,
  onEdit,
  onMove,
  onDelete,
  onShowOnMap,
}: {
  open: boolean;
  day: DayPlan | undefined;
  item: ItineraryItem | undefined;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onClose: () => void;
  onEdit: () => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
  onShowOnMap: () => void;
}) {
  const { rate } = useEffectiveRate();
  if (!item || !day) return null;

  const { Icon: KindIcon, label: kindLabel } = KIND_META[item.kind];
  const booking = item.booking ? BOOKING_META[item.booking.status] : null;
  const variantLabel = item.variant ? day.variants?.find((v) => v.id === item.variant)?.label : undefined;
  const total = itemCostJPY(item);
  const breakdown = costBreakdown(item);
  const leg = item.transport;
  const mode = leg ? MODE_META[leg.mode] : null;
  const ModeIcon = mode?.Icon;
  const showHero = !!item.wiki || !['transport', 'flight', 'rest'].includes(item.kind);

  const footer = (
    <>
      {item.location ? (
        <a
          className={s.linkBtn}
          href={directionsUrl(item.location, travelModeFor(item.transport?.mode))}
          target="_blank"
          rel="noreferrer"
        >
          <Navigation aria-hidden="true" />
          導航
        </a>
      ) : (
        <Button variant="primary" icon={<Navigation />} disabled>
          導航
        </Button>
      )}
      <Button icon={<MapIcon />} onClick={onShowOnMap} disabled={!item.location}>
        在地圖上看
      </Button>
    </>
  );

  return (
    <Sheet open={open} onClose={onClose} title={item.title} footer={footer}>
      <div className={s.detail}>
        {showHero && <PlaceImage wiki={item.wiki} name={item.title} ratio="16 / 9" width={800} className={s.hero} />}

        <div className={s.heading}>
          <div className={s.metaLine}>
            <Badge tone="accent" icon={<KindIcon />}>
              {kindLabel}
            </Badge>
            <span className="num">
              Day {day.dayNumber}・{dateLabel(day.date)}
            </span>
            {item.time && <span className="num">{timeRange(item.time, item.endTime)}</span>}
            {booking && <Badge tone={booking.tone}>{booking.label}</Badge>}
            {item.done && <Badge tone="moss">已完成</Badge>}
          </div>
          <h3 className={`display ${s.detailTitle}`}>{item.title}</h3>
        </div>

        {item.alerts && item.alerts.length > 0 && (
          <ul className={s.alerts} aria-label="注意事項">
            {item.alerts.map((a, i) => (
              <li key={i} className={s.alertItem}>
                <TriangleAlert aria-hidden="true" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
        )}

        {item.description && <p className={s.desc}>{item.description}</p>}

        <dl className={s.facts}>
          {item.location && (
            <>
              <dt>地點</dt>
              <dd>
                {item.location.name}
                {item.location.nameJa && item.location.nameJa !== item.location.name && <span className={s.sub}>{item.location.nameJa}</span>}
              </dd>
            </>
          )}
          {(item.costJPY != null || item.costNote) && (
            <>
              <dt>費用估算</dt>
              <dd>
                {item.costJPY === 0 ? (
                  '免費'
                ) : breakdown ? (
                  <>
                    <span className="num">
                      {formatJPY(total)}（約 {formatTWD(toTWD(total, 'JPY', rate))}）
                    </span>
                    <span className={s.sub}>{breakdown.formula}</span>
                  </>
                ) : null}
                {item.costNote && <span className={s.sub}>{item.costNote}</span>}
              </dd>
            </>
          )}
          <dt>參加者</dt>
          <dd>
            <TravelerDots ids={item.participants} showLabel />
          </dd>
          {variantLabel && (
            <>
              <dt>方案</dt>
              <dd>{variantLabel}</dd>
            </>
          )}
          {item.booking && (
            <>
              <dt>預約</dt>
              <dd>
                {item.booking.provider}
                {item.booking.note && <span className={s.sub}>{item.booking.note}</span>}
              </dd>
            </>
          )}
        </dl>

        {leg && mode && ModeIcon && (
          <div className={s.block}>
            <h4 className={s.blockTitle}>怎麼過來</h4>
            <div className={s.transport}>
              <span className={s.modeIcon} style={{ background: mode.color }} aria-hidden="true">
                <ModeIcon />
              </span>
              <span className={s.transportText}>
                <strong>{leg.line ?? mode.label}</strong>
                {(leg.from || leg.to) && (
                  <span>
                    {leg.from ?? '上一站'} → {leg.to ?? item.location?.name ?? item.title}
                  </span>
                )}
                <span className="num">{[leg.minutes != null ? formatDuration(leg.minutes) : '', fareLabel(leg)].filter(Boolean).join('・')}</span>
                {leg.note && <span className={s.sub}>{leg.note}</span>}
              </span>
            </div>
          </div>
        )}

        {item.tips && item.tips.length > 0 && (
          <div className={s.block}>
            <h4 className={s.blockTitle}>小提醒</h4>
            <ul className={s.tips}>
              {item.tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
        )}

        {item.tags && item.tags.length > 0 && (
          <div className={s.tagRow}>
            {item.tags.map((t) => (
              <Badge key={t}>{t}</Badge>
            ))}
          </div>
        )}

        <div className={s.manage}>
          <Button icon={<Pencil />} onClick={onEdit}>
            編輯
          </Button>
          <ConfirmButton variant="ghost" icon={<Trash2 />} confirmLabel="再按一次刪除" onConfirm={onDelete}>
            刪除
          </ConfirmButton>
          <Button icon={<ArrowUp />} onClick={() => onMove(-1)} disabled={!canMoveUp}>
            上移
          </Button>
          <Button icon={<ArrowDown />} onClick={() => onMove(1)} disabled={!canMoveDown}>
            下移
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
