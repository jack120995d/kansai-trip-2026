import { Check, ExternalLink, Footprints, Moon, Navigation, CalendarPlus } from 'lucide-react';
import type { GeoPoint } from '@/types';
import { dateLabel } from '@/lib/date';
import { formatJPY } from '@/lib/money';
import { directionsUrl } from '@/lib/maps';
import { Badge, Button, Card, WALK_LEVEL_LABEL } from '@/ui';
import { PHASE_LABEL, describeStatus, tenkiUrl, typicalPeakLabel, type KoyoResult } from './koyo';
import type { KoyoPhase } from './types';
import s from './KoyoPlanner.module.css';

const CELL_CLASS: Record<KoyoPhase, string> = {
  none: s.cellNone,
  early: s.cellEarly,
  peak: s.cellPeak,
  late: s.cellLate,
};

function priceText(r: KoyoResult['spot']): string | null {
  if (r.priceNote) return r.priceNote;
  if (r.priceJPY == null) return null;
  return r.priceJPY === 0 ? '免費' : `約 ${formatJPY(r.priceJPY)}／人`;
}

/** 單一景點的查詢結果：逐日方塊、狀態一句話、例年見頃，以及導航／加入行程／即時情報 */
export function KoyoCard({ result, planned, onAdd }: { result: KoyoResult; planned: boolean; onAdd: () => void }) {
  const { spot, days, viewableDays } = result;
  const geo: GeoPoint = { name: spot.name, nameJa: spot.nameJa, lat: spot.lat, lng: spot.lng };
  const price = priceText(spot);

  return (
    <Card as="article" className={s.card}>
      <div className={s.cardHead}>
        <h3 className={s.name}>{spot.name}</h3>
        <span className={s.nameJa} lang="ja">
          {spot.nameJa}
        </span>
      </div>

      <div className={s.badges}>
        <Badge tone="accent">{spot.area}</Badge>
        <Badge icon={<Footprints />}>步行{WALK_LEVEL_LABEL[spot.walkLevel]}</Badge>
        {spot.leaf === 'ginkgo' && <Badge tone="gold">銀杏</Badge>}
        {spot.lightUp && (
          <Badge tone="gold" icon={<Moon />}>
            夜間點燈
          </Badge>
        )}
        {planned && (
          <Badge tone="moss" icon={<Check />}>
            已在行程
          </Badge>
        )}
      </div>

      <p className={s.daysCount}>
        例年推估 <span className="num">{viewableDays}</span> / <span className="num">{days.length}</span> 天可賞
      </p>
      <ul className={s.cells} aria-label="逐日狀態">
        {days.map((d) => {
          const label = `${dateLabel(d.date)}：${PHASE_LABEL[d.phase]}`;
          return (
            <li key={d.date} className={`${s.cell} ${CELL_CLASS[d.phase]} num`} title={label} aria-label={label}>
              {Number(d.date.slice(8))}
            </li>
          );
        })}
      </ul>

      <p className={s.status}>{describeStatus(result)}</p>

      <dl className={s.facts}>
        <dt>例年見頃</dt>
        <dd>
          <span className="num">{typicalPeakLabel(spot)}</span>
        </dd>
        {spot.lightUp && (
          <>
            <dt>夜間點燈</dt>
            <dd>{spot.lightUp}</dd>
          </>
        )}
        {price && (
          <>
            <dt>參考價</dt>
            <dd>{price}</dd>
          </>
        )}
      </dl>

      <p className={s.blurb}>{spot.summary}</p>

      <div className={s.actions}>
        <a className={`${s.linkBtn} ${s.linkBtnPrimary}`} href={directionsUrl(geo)} target="_blank" rel="noopener noreferrer">
          <Navigation aria-hidden="true" />
          導航
          <span className="visually-hidden">（另開新視窗）</span>
        </a>
        <Button icon={<CalendarPlus />} onClick={onAdd}>
          加入行程
          <span className="visually-hidden">：{spot.name}</span>
        </Button>
        <a className={`${s.linkBtn} ${s.actionWide}`} href={tenkiUrl(spot.pref)} target="_blank" rel="noopener noreferrer">
          <ExternalLink aria-hidden="true" />
          外部情報・tenki.jp 紅葉現況
          <span className="visually-hidden">（另開新視窗）</span>
        </a>
      </div>
    </Card>
  );
}
