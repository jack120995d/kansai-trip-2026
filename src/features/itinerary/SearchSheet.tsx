import { Fragment, useDeferredValue, useMemo, useState } from 'react';
import { CalendarDays, Search, TriangleAlert, X } from 'lucide-react';
import { PLACES } from '@/data/places';
import { CITIES } from '@/data/trip';
import { dateLabel, shortDate, tokyoDate } from '@/lib/date';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { Badge, Chip, EmptyState, IconButton, KIND_META, PLACE_CATEGORY_META, Sheet, TextInput } from '@/ui';
import { dayForDate, highlight, itemsWithAlerts, makeSnippet, parseTerms, searchAll, type ItemHit, type PlaceHit } from './search';
import s from './SearchSheet.module.css';

const QUICK_TERMS: Array<{ label: string; query: string }> = [
  { label: '午餐', query: '午餐' },
  { label: '晚餐', query: '晚餐' },
  { label: '伴手禮', query: '伴手禮' },
  { label: '計程車', query: '計程車' },
  { label: '纜車', query: '纜車' },
  { label: '生食提醒', query: '生食' },
];

/** 開關由 useUI.searchOpen 控制；內容只在開啟時掛載，每次開啟都是空白搜尋 */
export function SearchSheet() {
  const open = useUI((st) => st.searchOpen);
  const setOpen = useUI((st) => st.setSearchOpen);
  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="搜尋行程與景點">
      <SearchBody />
    </Sheet>
  );
}

function Hl({ text, terms }: { text: string; terms: string[] }) {
  return (
    <>
      {highlight(text, terms).map((seg, i) => (seg.hit ? <mark key={i}>{seg.text}</mark> : <Fragment key={i}>{seg.text}</Fragment>))}
    </>
  );
}

export function SearchBody() {
  const days = useTripStore((st) => st.days);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const result = useMemo(() => searchAll(deferred, days, PLACES), [deferred, days]);
  const typed = parseTerms(query).length > 0;
  const total = result.items.length + result.places.length;

  return (
    <div className={s.body}>
      <div className={s.box}>
        <Search className={s.searchIcon} aria-hidden="true" />
        <TextInput
          type="search"
          data-autofocus
          aria-label="搜尋行程與景點"
          placeholder="輸入景點、餐廳、車站或日文名"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && <IconButton className={s.clear} label="清除搜尋" icon={<X />} onClick={() => setQuery('')} />}
      </div>

      {!typed ? (
        <Suggestions onPick={setQuery} />
      ) : (
        <>
          <p className="visually-hidden" role="status">
            找到 {result.items.length} 筆行程、{result.places.length} 筆景點
          </p>
          {total === 0 && deferred === query ? (
            <EmptyState
              icon={<Search />}
              title={`找不到「${query.trim()}」`}
              body="換個說法試試：日文名、全形半形、大小寫都可以；多個關鍵字用空白隔開。"
            />
          ) : (
            <>
              {result.items.length > 0 && (
                <section className={s.group} aria-label="行程">
                  <h3 className={s.groupTitle}>
                    行程 <span className={s.count}>{result.items.length + result.moreItems} 筆</span>
                  </h3>
                  <ul className={s.list}>
                    {result.items.map((h) => (
                      <li key={`${h.dayId}-${h.item.id}`}>
                        <ItemHitRow hit={h} terms={result.terms} />
                      </li>
                    ))}
                  </ul>
                  {result.moreItems > 0 && <p className={s.more}>還有 {result.moreItems} 筆沒顯示，多輸入幾個關鍵字縮小範圍</p>}
                </section>
              )}
              {result.places.length > 0 && (
                <section className={s.group} aria-label="景點資料庫">
                  <h3 className={s.groupTitle}>
                    景點資料庫 <span className={s.count}>{result.places.length + result.morePlaces} 筆</span>
                  </h3>
                  <ul className={s.list}>
                    {result.places.map((h) => (
                      <li key={h.place.id}>
                        <PlaceHitRow hit={h} terms={result.terms} />
                      </li>
                    ))}
                  </ul>
                  {result.morePlaces > 0 && <p className={s.more}>還有 {result.morePlaces} 筆沒顯示，多輸入幾個關鍵字縮小範圍</p>}
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

export function ItemHitRow({ hit, terms }: { hit: ItemHit; terms: string[] }) {
  const go = useUI((st) => st.go);
  const { Icon } = KIND_META[hit.item.kind];
  const m = hit.matched;
  return (
    <button type="button" className={s.hit} onClick={() => go('plan', { dayId: hit.dayId, itemId: hit.item.id })}>
      <span className={s.hitHead}>
        <Icon className={s.hitIcon} aria-hidden="true" />
        <span className={s.hitTitle}>
          <Hl text={hit.item.title} terms={terms} />
        </span>
        <span className={`num ${s.hitDay}`}>
          Day {hit.dayNumber}・{shortDate(hit.date)}
        </span>
      </span>
      {hit.variantLabel && (
        <span className={s.badges}>
          <Badge tone="gold">{hit.variantLabel.split('：')[0]}</Badge>
        </span>
      )}
      {m &&
        (m.label === '注意' ? (
          <span className={s.hitAlert}>
            <TriangleAlert aria-hidden="true" />
            <span>
              <Hl text={makeSnippet(m.text, terms, 48)} terms={terms} />
            </span>
          </span>
        ) : (
          <span className={s.hitMatch}>
            <span className={s.matchLabel}>{m.label}</span>
            <Hl text={makeSnippet(m.text, terms, 48)} terms={terms} />
          </span>
        ))}
    </button>
  );
}

export function PlaceHitRow({ hit, terms }: { hit: PlaceHit; terms: string[] }) {
  const go = useUI((st) => st.go);
  const { place } = hit;
  const { Icon, label } = PLACE_CATEGORY_META[place.category];
  const m = hit.matched;
  // 日文名與簡介本來就會顯示，只有標籤命中時才另外補一行
  const extra = m && m.label === '標籤' ? m : null;
  return (
    <button type="button" className={s.hit} onClick={() => go('explore', { placeId: place.id })}>
      <span className={s.hitHead}>
        <Icon className={s.hitIcon} aria-hidden="true" />
        <span className={s.hitTitle}>
          <Hl text={place.name} terms={terms} />
        </span>
        <span className={s.hitDay}>
          {CITIES[place.city]?.name}・{label}
        </span>
      </span>
      {place.nameJa && place.nameJa !== place.name && (
        <span className={s.hitSub}>
          <Hl text={place.nameJa} terms={terms} />
        </span>
      )}
      {place.summary && (
        <span className={s.hitMatch}>
          <Hl text={makeSnippet(place.summary, terms, 60)} terms={terms} />
        </span>
      )}
      {extra && (
        <span className={s.hitMatch}>
          <span className={s.matchLabel}>{extra.label}</span>
          <Hl text={extra.text} terms={terms} />
        </span>
      )}
    </button>
  );
}

/** 還沒輸入時：直達今天的行程、常用關鍵字、這一天需要留意的項目 */
function Suggestions({ onPick }: { onPick: (q: string) => void }) {
  const days = useTripStore((st) => st.days);
  const selectedDayId = useUI((st) => st.selectedDayId);
  const go = useUI((st) => st.go);

  const todayDay = dayForDate(days, tokyoDate());
  const target = todayDay ?? days.find((d) => d.id === selectedDayId) ?? days[0];
  const alerts = target ? itemsWithAlerts([target], 6) : [];

  return (
    <>
      {target && (
        <section className={s.group} aria-label="快速前往">
          <button type="button" className={s.shortcut} onClick={() => go('plan', { dayId: target.id })}>
            <CalendarDays aria-hidden="true" />
            <span className={s.shortcutText}>
              <strong>{todayDay ? '今天的行程' : `Day ${target.dayNumber} 的行程`}</strong>
              <small>
                Day {target.dayNumber}・{dateLabel(target.date)}・{target.title}
              </small>
            </span>
          </button>
        </section>
      )}

      <section className={s.group} aria-label="常用關鍵字">
        <h3 className={s.groupTitle}>常用關鍵字</h3>
        <div className={s.chips}>
          {QUICK_TERMS.map((t) => (
            <Chip key={t.label} onClick={() => onPick(t.query)}>
              {t.label}
            </Chip>
          ))}
        </div>
      </section>

      {target && alerts.length > 0 && (
        <section className={s.group} aria-label="需要留意的項目">
          <h3 className={s.groupTitle}>
            {todayDay ? '今天' : `Day ${target.dayNumber}`}需要留意的項目 <span className={s.count}>{alerts.length} 筆</span>
          </h3>
          <ul className={s.list}>
            {alerts.map(({ item }) => (
              <li key={item.id}>
                <button type="button" className={s.hit} onClick={() => go('plan', { dayId: target.id, itemId: item.id })}>
                  <span className={s.hitHead}>
                    <span className={s.hitTitle}>{item.title}</span>
                    {item.time && <span className={`num ${s.hitDay}`}>{item.time}</span>}
                  </span>
                  <span className={s.hitAlert}>
                    <TriangleAlert aria-hidden="true" />
                    <span>{item.alerts?.[0]}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
