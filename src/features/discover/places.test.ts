import { describe, expect, it } from 'vitest';
import { PLACES } from '@/data/places';
import { CITIES } from '@/data/trip';
import { haversineKm } from '@/lib/geo';
import type { CityId, PlaceCategory } from '@/types';
import { DISCOVER_CITIES } from './filterPlaces';

// 資料完整性：這份資料庫是手動整理的，用測試擋住複製貼上的常見錯誤（id 重複、座標寫反、類別遺漏）。

const CATEGORIES: PlaceCategory[] = ['sight', 'food', 'shopping', 'experience'];
const WALK_LEVELS = ['easy', 'moderate', 'hard'];

/** 各城市座標與城市中心的最大合理距離（公里）：抓「城市填錯」或座標填成別處 */
const MAX_KM_FROM_CITY: Record<CityId, number> = {
  kyoto: 12,
  uji: 5,
  amanohashidate: 20,
  nara: 6,
  osaka: 40, // 含 40 分鐘車程外的臨空城 Outlet
  kobe: 15, // 含山上的有馬溫泉
  kix: 5,
};

describe('PLACES: size and identity', () => {
  it('has 50 to 60 places', () => {
    expect(PLACES.length).toBeGreaterThanOrEqual(50);
    expect(PLACES.length).toBeLessThanOrEqual(60);
  });

  it('has unique ids with the pl- prefix', () => {
    const ids = PLACES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^pl-[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('has no duplicate Japanese names (they are used to match the itinerary)', () => {
    const ja = PLACES.map((p) => p.nameJa.trim());
    expect(new Set(ja).size).toBe(ja.length);
  });
});

describe('PLACES: coverage', () => {
  it('covers every category', () => {
    for (const c of CATEGORIES) expect(PLACES.filter((p) => p.category === c).length, c).toBeGreaterThan(0);
  });

  it('has at least 15 food places', () => {
    expect(PLACES.filter((p) => p.category === 'food').length).toBeGreaterThanOrEqual(15);
  });

  it('covers every discover city', () => {
    for (const c of DISCOVER_CITIES) expect(PLACES.filter((p) => p.city === c).length, c).toBeGreaterThan(0);
  });

  it('has seasonal highlights and at least one raw-food warning', () => {
    expect(PLACES.filter((p) => p.seasonal).length).toBeGreaterThanOrEqual(8);
    expect(PLACES.filter((p) => p.rawFood).length).toBeGreaterThanOrEqual(2);
  });
});

describe('PLACES: field validity', () => {
  it('has coordinates inside the Kansai range', () => {
    for (const p of PLACES) {
      expect(p.lat, `${p.id} lat`).toBeGreaterThanOrEqual(34.3);
      expect(p.lat, `${p.id} lat`).toBeLessThanOrEqual(35.8);
      expect(p.lng, `${p.id} lng`).toBeGreaterThanOrEqual(135.0);
      expect(p.lng, `${p.id} lng`).toBeLessThanOrEqual(136.0);
    }
  });

  it('keeps every place near the center of the city it is filed under', () => {
    for (const p of PLACES) {
      const city = CITIES[p.city];
      expect(city, `${p.id} city`).toBeDefined();
      const d = haversineKm(p, city);
      expect(d, `${p.id} is ${d.toFixed(1)} km from ${p.city}`).toBeLessThanOrEqual(MAX_KM_FROM_CITY[p.city]);
    }
  });

  it('uses only valid categories and walk levels', () => {
    for (const p of PLACES) {
      expect(CATEGORIES, `${p.id} category`).toContain(p.category);
      expect(WALK_LEVELS, `${p.id} walkLevel`).toContain(p.walkLevel);
    }
  });

  it('has the required text fields', () => {
    for (const p of PLACES) {
      expect(p.name.trim(), `${p.id} name`).not.toBe('');
      expect(p.summary.trim(), `${p.id} summary`).not.toBe('');
      expect(p.description?.trim(), `${p.id} description`).toBeTruthy();
      expect(p.hours?.trim(), `${p.id} hours`).toBeTruthy();
      expect(p.priceNote?.trim(), `${p.id} priceNote`).toBeTruthy();
      // nameJa 要真的是日文／漢字（Google 地圖搜尋用），不能留中文翻譯或英文
      expect(p.nameJa, `${p.id} nameJa`).toMatch(/[぀-ヿ一-鿿]/);
    }
  });

  it('has 2 to 4 tags per place, none empty or duplicated', () => {
    for (const p of PLACES) {
      expect(p.tags.length, `${p.id} tags`).toBeGreaterThanOrEqual(2);
      expect(p.tags.length, `${p.id} tags`).toBeLessThanOrEqual(4);
      expect(new Set(p.tags).size, `${p.id} tags duplicated`).toBe(p.tags.length);
      for (const t of p.tags) expect(t.trim(), `${p.id} tag`).not.toBe('');
    }
  });

  it('has non-negative integer prices and https urls', () => {
    for (const p of PLACES) {
      if (p.priceJPY != null) {
        expect(Number.isInteger(p.priceJPY), `${p.id} price`).toBe(true);
        expect(p.priceJPY, `${p.id} price`).toBeGreaterThanOrEqual(0);
      }
      if (p.url) expect(p.url, `${p.id} url`).toMatch(/^https:\/\/\S+$/);
      if (p.wiki) expect(p.wiki.trim(), `${p.id} wiki`).not.toBe('');
    }
  });

  it('marks free places consistently', () => {
    for (const p of PLACES.filter((x) => x.priceJPY === 0)) {
      expect(p.priceNote, `${p.id} free note`).toMatch(/免費|免費入場/);
    }
  });
});

describe('PLACES: dietary rules for mom', () => {
  it('only uses rawFood on food places', () => {
    for (const p of PLACES.filter((x) => x.rawFood)) expect(p.category, p.id).toBe('food');
  });

  it('explains what mom can do at every raw-food place', () => {
    for (const p of PLACES.filter((x) => x.rawFood)) {
      const text = `${p.summary}${p.description ?? ''}`;
      expect(text, `${p.id} should mention mom`).toContain('媽媽');
    }
  });

  it('never marks a cooked-only specialty as raw food', () => {
    const cooked = ['pl-551-horai', 'pl-kushikatsu-daruma', 'pl-chibo-okonomiyaki', 'pl-okutan-kiyomizu', 'pl-junsei', 'pl-shizuka-kamameshi'];
    for (const id of cooked) {
      const p = PLACES.find((x) => x.id === id);
      expect(p, id).toBeDefined();
      expect(p?.rawFood, id).not.toBe(true);
    }
  });
});
