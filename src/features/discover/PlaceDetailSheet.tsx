import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CalendarPlus, Check, Fish, Footprints, Globe, Heart, MapPin, Navigation, Snowflake, TriangleAlert } from 'lucide-react';
import type { GeoPoint, Place } from '@/types';
import { CITIES } from '@/data/trip';
import { dateLabel, shortDate, weekdayZh } from '@/lib/date';
import { directionsUrl, searchUrl } from '@/lib/maps';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { Badge, Button, Field, IconButton, PLACE_CATEGORY_META, PlaceImage, Sheet, TextInput, WALK_LEVEL_LABEL } from '@/ui';
import { RAW_FOOD_ALERT, buildItemFromPlace, insertIndexByTime } from './addToPlan';
import { priceLabel } from './PlaceCard';
import s from './DiscoverPage.module.css';

const WALK_HINT = {
  easy: '平地為主，輕鬆好走',
  moderate: '有緩坡或階梯，走走停停',
  hard: '坡度或階梯多，較耗體力',
} as const;

type Mode = 'detail' | 'add';

/**
 * 地點詳情：看介紹、開 Google 地圖，或加入某一天的行程。
 * 「加入行程」在同一個 Sheet 內切換成選日期畫面（不疊第二層 Sheet，避免 Esc 與焦點錯亂）。
 */
export function PlaceDetailSheet({
  place,
  planned,
  favorite,
  onToggleFavorite,
  onClose,
}: {
  place: Place;
  planned: boolean;
  favorite: boolean;
  onToggleFavorite: () => void;
  onClose: () => void;
}) {
  const days = useTripStore((st) => st.days);
  const addItem = useTripStore((st) => st.addItem);
  const toast = useUI((st) => st.toast);
  const go = useUI((st) => st.go);

  const [mode, setMode] = useState<Mode>('detail');
  const [dayId, setDayId] = useState<string>(() => {
    const selected = useUI.getState().selectedDayId;
    return days.some((d) => d.id === selected) ? selected : (days[0]?.id ?? '');
  });
  const [time, setTime] = useState('');

  // 切換畫面時把焦點移到新畫面的標題／主按鈕（原本按下的按鈕已經不在畫面上）
  const addTitleRef = useRef<HTMLHeadingElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (mode === 'add') addTitleRef.current?.focus();
    else addButtonRef.current?.focus();
  }, [mode]);

  const geo: GeoPoint = { name: place.name, nameJa: place.nameJa, lat: place.lat, lng: place.lng };
  const { Icon: CategoryIcon, label: categoryLabel } = PLACE_CATEGORY_META[place.category];
  const day = days.find((d) => d.id === dayId);
  const splitRoutes = !!day?.items.some((it) => it.participants && it.participants.length > 0 && it.participants.length < 3);
  const hasVariants = !!day?.variants?.length;

  function confirmAdd() {
    if (!day) return;
    const item = buildItemFromPlace(place, time);
    const itemId = addItem(day.id, item, insertIndexByTime(day.items, item.time));
    const targetDay = day.id;
    toast(`已加入 ${dateLabel(day.date)}：${place.name}`, 'success', {
      label: '查看',
      run: () => go('plan', { dayId: targetDay, itemId }),
    });
    onClose();
  }

  const favoriteButton = (
    <IconButton
      label={`收藏 ${place.name}`}
      aria-pressed={favorite}
      icon={<Heart fill={favorite ? 'currentColor' : 'none'} />}
      className={favorite ? s.favOn : undefined}
      onClick={onToggleFavorite}
    />
  );

  if (mode === 'add') {
    return (
      <Sheet
        open
        onClose={onClose}
        title="加入行程"
        footer={
          <>
            <Button icon={<ArrowLeft />} onClick={() => setMode('detail')}>
              返回
            </Button>
            <Button variant="primary" icon={<Check />} disabled={!day} onClick={confirmAdd}>
              確定加入
            </Button>
          </>
        }
      >
        <div className={s.detail}>
          <div className={s.addIntro}>
            <h3 className={s.addTitle} tabIndex={-1} ref={addTitleRef}>
              要加到哪一天？
            </h3>
            <p className={s.addSub}>{place.name}</p>
          </div>

          <div role="radiogroup" aria-label="選擇日期" className={s.dayList}>
            {days.map((d) => (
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
                  <small>目前 {d.items.length} 個項目</small>
                </span>
              </button>
            ))}
          </div>

          <Field label="時間（選填）" hint="填了會依時間排進當天行程；不填就接在當天最後面，之後可在行程頁調整。">
            {(p) => <TextInput {...p} type="time" value={time} onChange={(e) => setTime(e.target.value)} />}
          </Field>

          {place.rawFood && (
            <p className={`${s.callout} ${s.calloutMaple}`}>
              <TriangleAlert aria-hidden="true" />
              <span>{RAW_FOOD_ALERT}。行程項目會自動加上這則提醒。</span>
            </p>
          )}
          {splitRoutes && <p className={s.hint}>這天有兵分兩路，新增的項目預設三人都參加，可到行程頁調整參加者。</p>}
          {hasVariants && <p className={s.hint}>這天有方案切換，新增的項目兩個方案都會顯示。</p>}
        </div>
      </Sheet>
    );
  }

  const price = priceLabel(place);
  return (
    <Sheet
      open
      onClose={onClose}
      title={place.name}
      headerAction={favoriteButton}
      footer={
        <Button ref={addButtonRef} variant="primary" icon={<CalendarPlus />} onClick={() => setMode('add')}>
          加入行程
        </Button>
      }
    >
      <div className={s.detail}>
        <PlaceImage wiki={place.wiki} name={place.name} ratio="16 / 9" width={960} className={s.hero} />

        <div className={s.detailHead}>
          <span className={s.nameJa} lang="ja">
            {place.nameJa}
          </span>
          <div className={s.badges}>
            <Badge tone="accent">{CITIES[place.city].name}</Badge>
            <Badge icon={<CategoryIcon />}>{categoryLabel}</Badge>
            <Badge icon={<Footprints />}>步行{WALK_LEVEL_LABEL[place.walkLevel]}</Badge>
            {place.rawFood && (
              <Badge tone="maple" icon={<Fish />}>
                以生食為主
              </Badge>
            )}
            {planned && (
              <Badge tone="moss" icon={<Check />}>
                已在行程
              </Badge>
            )}
          </div>
        </div>

        <p className={s.lead}>{place.summary}</p>
        {place.description && <p className={s.body}>{place.description}</p>}

        {place.rawFood && (
          <p className={`${s.callout} ${s.calloutMaple}`}>
            <TriangleAlert aria-hidden="true" />
            <span>以生食為主，媽媽不吃生食。請先看上方說明有哪些熟食可點，或改選別家。</span>
          </p>
        )}
        {place.seasonal && (
          <p className={`${s.callout} ${s.calloutGold}`}>
            <Snowflake aria-hidden="true" />
            <span>12 月亮點：{place.seasonal}</span>
          </p>
        )}

        <dl className={s.facts}>
          {place.hours && (
            <>
              <dt>營業時間</dt>
              <dd>{place.hours}</dd>
            </>
          )}
          {(price || place.priceNote) && (
            <>
              <dt>參考價</dt>
              <dd>{place.priceNote ?? price}</dd>
            </>
          )}
          <dt>步行強度</dt>
          <dd>
            {WALK_LEVEL_LABEL[place.walkLevel]}：{WALK_HINT[place.walkLevel]}
          </dd>
          <dt>地區</dt>
          <dd>{CITIES[place.city].name}</dd>
        </dl>
        <p className={s.hint}>營業時間與價格是概略參考，出發前請以官網或 Google 地圖為準。</p>

        {place.tags.length > 0 && (
          <div className={s.tagRow} aria-label="標籤">
            {place.tags.map((t) => (
              <Badge key={t}>{t}</Badge>
            ))}
          </div>
        )}

        <div className={s.linkRow}>
          <a className={`${s.linkBtn} ${s.linkBtnPrimary}`} href={directionsUrl(geo)} target="_blank" rel="noopener noreferrer">
            <Navigation aria-hidden="true" />
            導航
            <span className="visually-hidden">（另開新視窗）</span>
          </a>
          <a className={s.linkBtn} href={searchUrl(geo)} target="_blank" rel="noopener noreferrer">
            <MapPin aria-hidden="true" />
            Google 地圖
            <span className="visually-hidden">（另開新視窗）</span>
          </a>
          {place.url && (
            <a className={s.linkBtn} href={place.url} target="_blank" rel="noopener noreferrer">
              <Globe aria-hidden="true" />
              官網
              <span className="visually-hidden">（另開新視窗）</span>
            </a>
          )}
        </div>
      </div>
    </Sheet>
  );
}
