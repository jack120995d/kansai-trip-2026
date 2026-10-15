import { useEffect, useMemo, useState } from 'react';
import { Footprints, Heart, Search, SearchX, Utensils, X } from 'lucide-react';
import type { PlaceCategory } from '@/types';
import { PLACES } from '@/data/places';
import { CITIES } from '@/data/trip';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { Button, Chip, EmptyState, IconButton, PLACE_CATEGORY_META, Segmented, SectionHeader, TextInput } from '@/ui';
import {
  DISCOVER_CITIES,
  EMPTY_FILTERS,
  filterPlaces,
  hasActiveFilters,
  type PlaceFilters,
} from './filterPlaces';
import { KoyoPlanner } from './koyo/KoyoPlanner';
import { PlaceCard, SeasonCard } from './PlaceCard';
import { PlaceDetailSheet } from './PlaceDetailSheet';
import s from './DiscoverPage.module.css';

const PLACE_BY_ID = new Map(PLACES.map((p) => [p.id, p]));
const CATEGORY_ORDER: PlaceCategory[] = ['sight', 'food', 'shopping', 'experience'];

type DiscoverMode = 'places' | 'koyo';
const MODE_OPTIONS = [
  { value: 'places' as const, label: '景點美食' },
  { value: 'koyo' as const, label: '紅葉查詢' },
];

export function DiscoverPage() {
  const days = useTripStore((st) => st.days);
  const favorites = useTripStore((st) => st.favorites);
  const toggleFavorite = useTripStore((st) => st.toggleFavorite);
  const focus = useUI((st) => st.focus);
  const clearFocus = useUI((st) => st.clearFocus);
  const toast = useUI((st) => st.toast);

  const [filters, setFilters] = useState<PlaceFilters>(EMPTY_FILTERS);
  const [openId, setOpenId] = useState<string | null>(null);
  const [mode, setMode] = useState<DiscoverMode>('places');

  const patch = (p: Partial<PlaceFilters>) => setFilters((f) => ({ ...f, ...p }));

  const result = useMemo(() => filterPlaces({ places: PLACES, filters, favorites, days }), [filters, favorites, days]);
  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const active = hasActiveFilters(filters);

  // 從全域搜尋跳過來：開啟該地點詳情，然後清掉 focus，避免回到這頁又重複開啟
  useEffect(() => {
    const placeId = focus?.placeId;
    if (!placeId) return;
    if (PLACE_BY_ID.has(placeId)) {
      setMode('places');
      setOpenId(placeId);
    } else toast('這個地點已不在探索清單中', 'info');
    clearFocus();
  }, [focus, clearFocus, toast]);

  const openPlace = openId ? PLACE_BY_ID.get(openId) : undefined;

  const emptyFavorites = filters.favoritesOnly && favorites.length === 0;

  const header = (
    <>
      <SectionHeader eyebrow="Discover" title="探索京阪神" />
      <Segmented
        label="探索內容"
        options={MODE_OPTIONS}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setOpenId(null);
        }}
      />
    </>
  );

  if (mode === 'koyo') {
    return (
      <div className={s.page}>
        {header}
        <KoyoPlanner />
      </div>
    );
  }

  return (
    <div className={s.page}>
      {header}

      <div className={s.searchWrap}>
        <Search className={s.searchIcon} aria-hidden="true" />
        <TextInput
          className={s.searchInput}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          placeholder="搜尋地點、日文名、標籤"
          aria-label="搜尋地點"
          value={filters.query}
          onChange={(e) => patch({ query: e.target.value })}
        />
        {filters.query && <IconButton className={s.searchClear} label="清除搜尋文字" icon={<X />} onClick={() => patch({ query: '' })} />}
      </div>

      <div className={s.filters}>
        <div className={s.chipRow} role="group" aria-label="城市">
          <span className={s.rowLabel} aria-hidden="true">
            城市
          </span>
          <Chip selected={filters.city === 'all'} onClick={() => patch({ city: 'all' })}>
            全部
          </Chip>
          {DISCOVER_CITIES.map((c) => (
            <Chip key={c} selected={filters.city === c} onClick={() => patch({ city: c })}>
              {CITIES[c].name}
            </Chip>
          ))}
        </div>

        <div className={s.chipRow} role="group" aria-label="類別">
          <span className={s.rowLabel} aria-hidden="true">
            類別
          </span>
          <Chip selected={filters.category === 'all'} onClick={() => patch({ category: 'all' })}>
            全部
          </Chip>
          {CATEGORY_ORDER.map((c) => {
            const { Icon, label } = PLACE_CATEGORY_META[c];
            return (
              <Chip key={c} icon={<Icon />} selected={filters.category === c} onClick={() => patch({ category: c })}>
                {label}
              </Chip>
            );
          })}
        </div>

        <div className={s.chipRow} role="group" aria-label="條件">
          <span className={s.rowLabel} aria-hidden="true">
            條件
          </span>
          <Chip icon={<Footprints />} selected={filters.easyOnly} onClick={() => patch({ easyOnly: !filters.easyOnly })}>
            長輩輕鬆
          </Chip>
          <Chip icon={<Utensils />} selected={filters.momOk} onClick={() => patch({ momOk: !filters.momOk })}>
            媽媽可吃
          </Chip>
          <Chip
           
            icon={<Heart />}
            selected={filters.favoritesOnly}
            onClick={() => patch({ favoritesOnly: !filters.favoritesOnly })}
          >
            已收藏
          </Chip>
        </div>
      </div>

      {result.seasonal.length > 0 && (
        <section aria-labelledby="discover-season">
          <SectionHeader eyebrow="Winter" title="12 月限定" id="discover-season" />
          <ul className={s.seasonRow}>
            {result.seasonal.map((p) => (
              <li key={p.id}>
                <SeasonCard place={p} onOpen={() => setOpenId(p.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={s.resultBar}>
        <p className={s.count} role="status" aria-live="polite">
          共 <span className="num">{result.places.length}</span> 筆
          {result.places.length > 0 && result.places.length < PLACES.length && <> ／ 全部 <span className="num">{PLACES.length}</span> 筆</>}
        </p>
        {active && result.places.length > 0 && (
          <Button variant="ghost" onClick={() => setFilters(EMPTY_FILTERS)}>
            清除篩選
          </Button>
        )}
      </div>

      {result.places.length === 0 ? (
        <EmptyState
          icon={emptyFavorites ? <Heart /> : <SearchX />}
          title={emptyFavorites ? '還沒有收藏的地點' : '找不到符合的地點'}
          body={emptyFavorites ? '在卡片右上角點愛心，就能把想去的地方收進這裡。' : '試著放寬條件，或換個關鍵字（中文、日文店名都可以搜）。'}
          action={
            <Button variant="primary" onClick={() => setFilters(EMPTY_FILTERS)}>
              清除篩選
            </Button>
          }
        />
      ) : (
        <ul className={s.grid}>
          {result.places.map((p) => (
            <li key={p.id}>
              <PlaceCard
                place={p}
                planned={result.plannedIds.has(p.id)}
                favorite={favSet.has(p.id)}
                onOpen={() => setOpenId(p.id)}
                onToggleFavorite={() => toggleFavorite(p.id)}
              />
            </li>
          ))}
        </ul>
      )}

      {openPlace && (
        <PlaceDetailSheet
          key={openPlace.id}
          place={openPlace}
          planned={result.plannedIds.has(openPlace.id)}
          favorite={favSet.has(openPlace.id)}
          onToggleFavorite={() => toggleFavorite(openPlace.id)}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}
