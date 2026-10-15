import { describe, expect, it } from 'vitest';
import { KOYO_SPOTS } from '@/data/koyo';
import { PLACES } from '@/data/places';
import { haversineKm } from '@/lib/geo';
import { KOYO_PREFS, isValidDate } from './koyo';
import type { KoyoPref } from './types';

// 資料完整性：這份賞楓資料庫是手動整理的，用測試擋住複製貼上的常見錯誤
// （id 重複、座標寫反、時間點倒過來、府縣填錯）。

const LEAVES = ['momiji', 'ginkgo', 'mixed'];
const WALK_LEVELS = ['easy', 'moderate', 'hard'];

/** 各府縣的參考中心與最大合理距離（公里）：抓「府縣填錯」或座標填成別處 */
const PREF_CENTER: Record<KoyoPref, { lat: number; lng: number; maxKm: number }> = {
  kyoto: { lat: 35.0116, lng: 135.7681, maxKm: 40 },
  osaka: { lat: 34.6937, lng: 135.5023, maxKm: 45 },
  nara: { lat: 34.6851, lng: 135.8048, maxKm: 40 },
  hyogo: { lat: 34.6901, lng: 135.1955, maxKm: 70 },
  shiga: { lat: 35.0045, lng: 135.8686, maxKm: 70 },
};

const isMonthDay = (s: string) => /^\d{2}-\d{2}$/.test(s) && isValidDate(`2026-${s}`);

describe('KOYO_SPOTS: size and identity', () => {
  it('has 50 to 60 spots', () => {
    expect(KOYO_SPOTS.length).toBeGreaterThanOrEqual(50);
    expect(KOYO_SPOTS.length).toBeLessThanOrEqual(60);
  });

  it('has unique ky- ids', () => {
    const ids = KOYO_SPOTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^ky-[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('has unique Japanese names (they drive Google Maps search and itinerary matching)', () => {
    const ja = KOYO_SPOTS.map((p) => p.nameJa.trim());
    expect(new Set(ja).size).toBe(ja.length);
  });

  it('has the required text fields', () => {
    for (const p of KOYO_SPOTS) {
      expect(p.name.trim(), p.id).not.toBe('');
      expect(p.nameJa.trim(), p.id).not.toBe('');
      expect(p.area.trim(), p.id).not.toBe('');
      expect(p.summary.trim(), p.id).not.toBe('');
      expect(p.tags.length, p.id).toBeGreaterThan(0);
    }
  });

  it('uses only known enum values', () => {
    for (const p of KOYO_SPOTS) {
      expect(KOYO_PREFS, p.id).toContain(p.pref);
      expect(LEAVES, p.id).toContain(p.leaf);
      expect(WALK_LEVELS, p.id).toContain(p.walkLevel);
    }
  });
});

describe('KOYO_SPOTS: coverage', () => {
  it('covers every prefecture with a sensible number of spots', () => {
    const count = (pref: KoyoPref) => KOYO_SPOTS.filter((p) => p.pref === pref).length;
    expect(count('kyoto')).toBeGreaterThanOrEqual(20);
    expect(count('osaka')).toBeGreaterThanOrEqual(5);
    expect(count('nara')).toBeGreaterThanOrEqual(5);
    expect(count('hyogo')).toBeGreaterThanOrEqual(5);
    expect(count('shiga')).toBeGreaterThanOrEqual(5);
  });

  it('has enough easy-walking and light-up spots for the filters to be useful', () => {
    expect(KOYO_SPOTS.filter((p) => p.walkLevel === 'easy').length).toBeGreaterThanOrEqual(10);
    expect(KOYO_SPOTS.filter((p) => p.lightUp).length).toBeGreaterThanOrEqual(8);
  });

  it('includes ginkgo spots', () => {
    expect(KOYO_SPOTS.some((p) => p.leaf === 'ginkgo')).toBe(true);
  });
});

describe('KOYO_SPOTS: coordinates', () => {
  it('are inside the Kansai bounding box', () => {
    for (const p of KOYO_SPOTS) {
      expect(p.lat, `${p.id} lat`).toBeGreaterThanOrEqual(34.2);
      expect(p.lat, `${p.id} lat`).toBeLessThanOrEqual(35.8);
      expect(p.lng, `${p.id} lng`).toBeGreaterThanOrEqual(134.2);
      expect(p.lng, `${p.id} lng`).toBeLessThanOrEqual(136.5);
    }
  });

  it('are plausible for the declared prefecture', () => {
    for (const p of KOYO_SPOTS) {
      const c = PREF_CENTER[p.pref];
      expect(haversineKm(p, c), `${p.id} is far from ${p.pref}`).toBeLessThanOrEqual(c.maxKm);
    }
  });

  it('do not put two different spots on top of each other', () => {
    for (let i = 0; i < KOYO_SPOTS.length; i++) {
      for (let j = i + 1; j < KOYO_SPOTS.length; j++) {
        const km = haversineKm(KOYO_SPOTS[i], KOYO_SPOTS[j]);
        expect(km, `${KOYO_SPOTS[i].id} vs ${KOYO_SPOTS[j].id}`).toBeGreaterThan(0.05);
      }
    }
  });
});

describe('KOYO_SPOTS: seasonal time points', () => {
  it('are valid month-day values', () => {
    for (const p of KOYO_SPOTS) {
      for (const k of ['colorStart', 'peakStart', 'peakEnd', 'fallEnd'] as const) {
        expect(isMonthDay(p[k]), `${p.id}.${k}=${p[k]}`).toBe(true);
      }
    }
  });

  it('strictly increase: colorStart < peakStart < peakEnd < fallEnd', () => {
    for (const p of KOYO_SPOTS) {
      expect(p.colorStart < p.peakStart, `${p.id} colorStart<peakStart`).toBe(true);
      expect(p.peakStart < p.peakEnd, `${p.id} peakStart<peakEnd`).toBe(true);
      expect(p.peakEnd < p.fallEnd, `${p.id} peakEnd<fallEnd`).toBe(true);
    }
  });

  it('stay inside the autumn season the app searches (10/15–12/31)', () => {
    for (const p of KOYO_SPOTS) {
      expect(p.colorStart >= '10-15', `${p.id} colorStart`).toBe(true);
      expect(p.fallEnd <= '12-31', `${p.id} fallEnd`).toBe(true);
    }
  });

  it('have a peak window of a plausible length (7 to 35 days)', () => {
    const days = (md: string) => Date.UTC(2026, Number(md.slice(0, 2)) - 1, Number(md.slice(3)));
    for (const p of KOYO_SPOTS) {
      const len = (days(p.peakEnd) - days(p.peakStart)) / 86400000 + 1;
      expect(len, `${p.id} peak length`).toBeGreaterThanOrEqual(7);
      expect(len, `${p.id} peak length`).toBeLessThanOrEqual(35);
    }
  });
});

describe('KOYO_SPOTS: links to the explore database', () => {
  it('placeId values exist in PLACES and are not reused', () => {
    const placeIds = new Set(PLACES.map((p) => p.id));
    const used = KOYO_SPOTS.filter((p) => p.placeId).map((p) => p.placeId as string);
    for (const id of used) expect(placeIds.has(id), id).toBe(true);
    expect(new Set(used).size).toBe(used.length);
  });

  it('prices are non-negative numbers', () => {
    for (const p of KOYO_SPOTS) {
      if (p.priceJPY != null) expect(p.priceJPY, p.id).toBeGreaterThanOrEqual(0);
    }
  });
});
