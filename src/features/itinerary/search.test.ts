import { describe, expect, it } from 'vitest';
import type { DayPlan, ItineraryItem, Place } from '@/types';
import { dayForDate, highlight, itemsWithAlerts, makeSnippet, normalize, parseTerms, searchAll } from './search';

// 自己的 fixture：不依賴 SEED_DAYS / PLACES 的內容

function item(id: string, title: string, extra: Partial<ItineraryItem> = {}): ItineraryItem {
  return { id, title, kind: 'sight', ...extra };
}

const DAYS: DayPlan[] = [
  {
    id: 'x1',
    date: '2026-12-08',
    dayNumber: 1,
    title: 'Kyoto day',
    summary: '',
    city: 'kyoto',
    walkLevel: 'easy',
    items: [
      item('a1', '清水寺參拜', {
        description: 'Great view over the city',
        location: { name: '清水寺', nameJa: '清水寺', lat: 0, lng: 0 },
        tags: ['世界遺產'],
      }),
      item('a2', '午餐 Ramen', {
        kind: 'food',
        description: '京都拉麵名店',
        alerts: ['媽媽不吃生食'],
        tips: ['點餐前先確認湯頭'],
      }),
      item('a3', 'Train to Uji', {
        kind: 'transport',
        transport: { mode: 'train', line: 'JR 奈良線' },
      }),
      item('a4', '任天堂博物館', {
        location: { name: '任天堂博物館', nameJa: 'ニンテンドーミュージアム', lat: 0, lng: 0 },
      }),
      item('a5', 'ＵＳＪ 環球影城'),
      item('a6', 'ﾗｰﾒﾝ 二郎'),
    ],
  },
  {
    id: 'x2',
    date: '2026-12-09',
    dayNumber: 2,
    title: 'Osaka day',
    summary: '',
    city: 'osaka',
    walkLevel: 'easy',
    variants: [
      { id: 'A', label: '方案 A：臨空城' },
      { id: 'B', label: '方案 B：難波' },
    ],
    items: [
      item('b1', 'Outlet 購物', { variant: 'A', description: '京都伴手禮也可以在這裡買' }),
      item('b2', '道頓堀晚餐', { variant: 'B', kind: 'food', alerts: ['媽媽不吃生食'] }),
      item('b3', '搭機返台', { kind: 'flight' }),
    ],
  },
];

const PLACES: Place[] = [
  {
    id: 'p1',
    name: '伏見稻荷大社',
    nameJa: '伏見稲荷大社',
    city: 'kyoto',
    category: 'sight',
    summary: '千本鳥居拍照名所，京都必去',
    tags: ['神社', '鳥居'],
    lat: 0,
    lng: 0,
    walkLevel: 'hard',
  },
  {
    id: 'p2',
    name: '錦市場',
    nameJa: '錦市場',
    city: 'kyoto',
    category: 'food',
    summary: '京都的廚房，邊走邊吃',
    tags: ['美食'],
    lat: 0,
    lng: 0,
    walkLevel: 'easy',
  },
  {
    id: 'p3',
    name: '京都塔',
    nameJa: '京都タワー',
    city: 'kyoto',
    category: 'sight',
    summary: '車站前的地標',
    tags: ['夜景'],
    lat: 0,
    lng: 0,
    walkLevel: 'easy',
  },
];

const itemIds = (q: string) => searchAll(q, DAYS, PLACES).items.map((h) => h.item.id);
const placeIds = (q: string) => searchAll(q, DAYS, PLACES).places.map((h) => h.place.id);

describe('normalize / parseTerms', () => {
  it('folds full-width, half-width and case', () => {
    expect(normalize('ＡＢＣ１２３')).toBe('abc123');
    expect(normalize('Ramen')).toBe('ramen');
    expect(normalize('ﾗｰﾒﾝ')).toBe('ラーメン');
    expect(normalize('ﾄﾞｰﾅﾂ')).toBe('ドーナツ');
  });

  it('splits terms on ASCII and ideographic spaces', () => {
    expect(parseTerms('  京都　拉麵 ')).toEqual(['京都', '拉麵']);
    expect(parseTerms('')).toEqual([]);
    expect(parseTerms('　 ')).toEqual([]);
  });
});

describe('searchAll: width and case', () => {
  it('half-width query finds full-width text', () => {
    expect(itemIds('usj')).toEqual(['a5']);
    expect(itemIds('USJ')).toEqual(['a5']);
  });

  it('full-width query finds half-width text', () => {
    expect(itemIds('ｒａｍｅｎ')).toEqual(['a2']);
    expect(itemIds('ＪＲ')).toEqual(['a3']);
  });

  it('is case-insensitive in both directions', () => {
    expect(itemIds('RAMEN')).toEqual(['a2']);
    expect(itemIds('ramen')).toEqual(['a2']);
    expect(itemIds('train to uji')).toEqual(['a3']);
  });

  it('matches half-width katakana against full-width katakana and back', () => {
    expect(itemIds('ラーメン')).toEqual(['a6']);
    expect(itemIds('ﾗｰﾒﾝ')).toEqual(['a6']);
    expect(itemIds('ニンテンドー')).toEqual(['a4']);
    expect(itemIds('ﾆﾝﾃﾝﾄﾞｰ')).toEqual(['a4']);
  });
});

describe('searchAll: fields', () => {
  it('hits Japanese names on items and places', () => {
    const r = searchAll('ミュージアム', DAYS, PLACES);
    expect(r.items.map((h) => h.item.id)).toEqual(['a4']);
    expect(r.items[0].matched?.label).toBe('日文名');
    // 景點的中文名用「稻」、日文名用「稲」：只有日文名搜得到
    expect(placeIds('稲荷')).toEqual(['p1']);
    expect(placeIds('稻荷')).toEqual(['p1']);
  });

  it('hits description, tags, tips, alerts and transport line', () => {
    expect(itemIds('great view')).toEqual(['a1']);
    expect(searchAll('世界遺產', DAYS, PLACES).items[0].matched?.label).toBe('標籤');
    expect(itemIds('湯頭')).toEqual(['a2']);
    expect(itemIds('奈良線')).toEqual(['a3']);
    const alerts = searchAll('生食', DAYS, PLACES);
    expect(alerts.items.map((h) => h.item.id)).toEqual(['a2', 'b2']);
    expect(alerts.items[0].matched).toEqual({ label: '注意', text: '媽媽不吃生食' });
  });

  it('requires every term to match (AND across fields)', () => {
    expect(itemIds('京都 拉麵')).toEqual(['a2']);
    expect(itemIds('京都 不存在的字')).toEqual([]);
    // 標題與說明分別命中兩個關鍵字
    expect(itemIds('清水寺 great')).toEqual(['a1']);
  });

  it('does not match title-only hits with a redundant extra field', () => {
    const hit = searchAll('清水寺', DAYS, PLACES).items[0];
    expect(hit.item.id).toBe('a1');
    expect(hit.matched).toBeNull();
  });
});

describe('searchAll: grouping and ordering', () => {
  it('returns items and places as separate groups, items in trip order', () => {
    const r = searchAll('京都', DAYS, PLACES);
    expect(r.items.map((h) => h.item.id)).toEqual(['a2', 'b1']);
    expect(r.items[0]).toMatchObject({ dayId: 'x1', dayNumber: 1, date: '2026-12-08' });
    expect(r.items[1]).toMatchObject({ dayId: 'x2', dayNumber: 2, date: '2026-12-09' });
    expect(r.places.map((h) => h.place.id).sort()).toEqual(['p1', 'p2', 'p3']);
    expect(r.moreItems).toBe(0);
    expect(r.morePlaces).toBe(0);
  });

  it('ranks places with a name hit above summary-only hits', () => {
    // p3 的名稱含「京都」，p1/p2 只有簡介含「京都」
    expect(placeIds('京都')[0]).toBe('p3');
  });

  it('carries the variant label for variant-only items', () => {
    const r = searchAll('outlet', DAYS, PLACES);
    expect(r.items[0].variantLabel).toBe('方案 A：臨空城');
    expect(searchAll('搭機', DAYS, PLACES).items[0].variantLabel).toBeUndefined();
  });

  it('reports how many hits were cut by the limit', () => {
    const r = searchAll('京都', DAYS, PLACES, { items: 1, places: 2 });
    expect(r.items).toHaveLength(1);
    expect(r.moreItems).toBe(1);
    expect(r.places).toHaveLength(2);
    expect(r.morePlaces).toBe(1);
  });
});

describe('searchAll: empty input', () => {
  it('returns nothing for empty or whitespace-only queries', () => {
    for (const q of ['', '   ', '　', '\n']) {
      const r = searchAll(q, DAYS, PLACES);
      expect(r.terms).toEqual([]);
      expect(r.items).toEqual([]);
      expect(r.places).toEqual([]);
    }
  });

  it('copes with empty data', () => {
    const r = searchAll('京都', [], []);
    expect(r.items).toEqual([]);
    expect(r.places).toEqual([]);
  });
});

describe('highlight / makeSnippet', () => {
  it('marks the hit across widths and keeps the original text', () => {
    expect(highlight('Ramen ＵＳＪ', parseTerms('usj'))).toEqual([
      { text: 'Ramen ', hit: false },
      { text: 'ＵＳＪ', hit: true },
    ]);
    expect(highlight('買ﾗｰﾒﾝ好', parseTerms('ラーメン'))).toEqual([
      { text: '買', hit: false },
      { text: 'ﾗｰﾒﾝ', hit: true },
      { text: '好', hit: false },
    ]);
  });

  it('keeps a half-width kana and its voiced mark together', () => {
    expect(highlight('ﾄﾞｰﾅﾂ', parseTerms('ド'))).toEqual([
      { text: 'ﾄﾞ', hit: true },
      { text: 'ｰﾅﾂ', hit: false },
    ]);
  });

  it('merges overlapping hits from several terms', () => {
    expect(highlight('清水寺參拜', parseTerms('清水 水寺'))).toEqual([
      { text: '清水寺', hit: true },
      { text: '參拜', hit: false },
    ]);
  });

  it('returns a single plain segment when nothing matches or terms are empty', () => {
    expect(highlight('清水寺', parseTerms('金閣'))).toEqual([{ text: '清水寺', hit: false }]);
    expect(highlight('清水寺', [])).toEqual([{ text: '清水寺', hit: false }]);
    expect(highlight('', ['a'])).toEqual([]);
  });

  it('cuts long text around the hit', () => {
    const long = `${'あ'.repeat(40)}清水寺${'い'.repeat(40)}`;
    const snip = makeSnippet(long, parseTerms('清水寺'), 20);
    expect(snip.startsWith('…')).toBe(true);
    expect(snip.endsWith('…')).toBe(true);
    expect(snip).toContain('清水寺');
    expect(makeSnippet('短文字', parseTerms('短'), 20)).toBe('短文字');
  });
});

describe('quick suggestions', () => {
  it('lists items that carry alerts in day order', () => {
    expect(itemsWithAlerts(DAYS).map((x) => x.item.id)).toEqual(['a2', 'b2']);
    expect(itemsWithAlerts(DAYS, 1).map((x) => x.item.id)).toEqual(['a2']);
    expect(itemsWithAlerts(DAYS)[1].day.id).toBe('x2');
  });

  it('finds the day for a date', () => {
    expect(dayForDate(DAYS, '2026-12-09')?.id).toBe('x2');
    expect(dayForDate(DAYS, '2026-12-20')).toBeUndefined();
  });
});
