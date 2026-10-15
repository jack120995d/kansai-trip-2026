import { Check, Fish, Footprints, Heart, Snowflake } from 'lucide-react';
import type { Place } from '@/types';
import { CITIES } from '@/data/trip';
import { formatJPY } from '@/lib/money';
import { Badge, Card, IconButton, PLACE_CATEGORY_META, PlaceImage, WALK_LEVEL_LABEL } from '@/ui';
import s from './DiscoverPage.module.css';

/** 參考價顯示：免費／約 ¥1,200／人；沒資料回傳 null */
export function priceLabel(p: Place): string | null {
  if (p.priceJPY == null) return null;
  return p.priceJPY === 0 ? '免費' : `約 ${formatJPY(p.priceJPY)}／人`;
}

/** 收藏愛心：圖片右上角的浮動按鈕（aria-pressed 表示是否已收藏） */
function FavoriteButton({ place, favorite, onToggle }: { place: Place; favorite: boolean; onToggle: () => void }) {
  return (
    <IconButton
      label={`收藏 ${place.name}`}
      aria-pressed={favorite}
      icon={<Heart fill={favorite ? 'currentColor' : 'none'} />}
      className={[s.fav, favorite && s.favOn].filter(Boolean).join(' ')}
      onClick={onToggle}
    />
  );
}

/**
 * 結果卡片。整張卡可點開詳情：標題是真正的 button，用 ::after 撐滿整張卡（stretched link），
 * 收藏愛心疊在上面，所以沒有「按鈕裡面包按鈕」的問題。
 */
export function PlaceCard({
  place,
  planned,
  favorite,
  onOpen,
  onToggleFavorite,
}: {
  place: Place;
  planned: boolean;
  favorite: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
}) {
  const { Icon, label: categoryLabel } = PLACE_CATEGORY_META[place.category];
  const price = priceLabel(place);
  return (
    <Card as="article" padded={false} className={s.card}>
      <PlaceImage wiki={place.wiki} name={place.name} ratio="16 / 9" width={640} className={s.cardImage} />
      <FavoriteButton place={place} favorite={favorite} onToggle={onToggleFavorite} />
      <div className={s.cardBody}>
        <h3>
          <button type="button" className={s.titleBtn} onClick={onOpen}>
            <span className={s.name}>{place.name}</span>
            <span className={s.nameJa} lang="ja">
              {place.nameJa}
            </span>
          </button>
        </h3>
        <div className={s.badges}>
          <Badge tone="accent">{CITIES[place.city].name}</Badge>
          <Badge icon={<Icon />}>{categoryLabel}</Badge>
          <Badge icon={<Footprints />}>步行{WALK_LEVEL_LABEL[place.walkLevel]}</Badge>
          {place.seasonal && (
            <Badge tone="gold" icon={<Snowflake />}>
              12 月限定
            </Badge>
          )}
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
        <p className={s.summary}>{place.summary}</p>
        {place.seasonal && (
          <p className={s.seasonNote}>
            <Snowflake aria-hidden="true" />
            <span>{place.seasonal}</span>
          </p>
        )}
        {price && (
          <div className={s.meta}>
            <span className={`num ${s.price}`}>{price}</span>
          </div>
        )}
      </div>
    </Card>
  );
}

/** 「12 月限定」橫向列用的小卡片 */
export function SeasonCard({ place, onOpen }: { place: Place; onOpen: () => void }) {
  return (
    <Card as="article" padded={false} className={`${s.card} ${s.seasonCard}`}>
      <PlaceImage wiki={place.wiki} name={place.name} ratio="3 / 2" width={480} className={s.cardImage} />
      <div className={s.cardBody}>
        <h3>
          <button type="button" className={s.titleBtn} onClick={onOpen}>
            <span className={s.name}>{place.name}</span>
            <span className={s.nameJa} lang="ja">
              {CITIES[place.city].name}・{place.nameJa}
            </span>
          </button>
        </h3>
        <p className={s.seasonNote}>
          <Snowflake aria-hidden="true" />
          <span>{place.seasonal}</span>
        </p>
      </div>
    </Card>
  );
}
