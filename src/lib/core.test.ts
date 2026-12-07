import { describe, expect, it } from 'vitest';
import { addDays, countdownTo, dateLabel, diffDays, hhmmToMinutes, minutesToHHmm, tokyoDate, tokyoMinutes, tripPhase, weekdayJa } from './date';
import { activeItems, dayCostJPY, itemCostJPY, parseAmount, toJPY, toTWD } from './money';
import { haversineKm, optimizeOrder, pathLengthKm } from './geo';
import { mergeExpenses, mergeReminderDone } from './sync';
import { directionsUrl, multiStopUrl } from './maps';
import { pickWidth, resizeThumb, STANDARD_WIDTHS } from './wiki';
import type { DayPlan, Expense, ItineraryItem } from '@/types';
import { SEED_DAYS } from '@/data/itinerary';

describe('date', () => {
  it('labels trip dates with the right weekday', () => {
    expect(dateLabel('2026-12-08')).toBe('12/8（二）');
    expect(dateLabel('2026-12-14')).toBe('12/14（一）');
    expect(weekdayJa('2026-12-08')).toBe('火');
  });

  it('converts any instant to Tokyo date and minutes', () => {
    // 2026-12-07 18:00 UTC = 12/8 03:00 JST
    const t = new Date(Date.UTC(2026, 11, 7, 18, 0));
    expect(tokyoDate(t)).toBe('2026-12-08');
    expect(tokyoMinutes(t)).toBe(180);
  });

  it('parses and formats HH:mm', () => {
    expect(hhmmToMinutes('09:40')).toBe(580);
    expect(hhmmToMinutes('24:00')).toBeNull();
    expect(hhmmToMinutes('abc')).toBeNull();
    expect(minutesToHHmm(580)).toBe('09:40');
    expect(minutesToHHmm(-30)).toBe('23:30');
  });

  it('does day arithmetic', () => {
    expect(diffDays('2026-12-08', '2026-12-14')).toBe(6);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('counts down to the outbound flight', () => {
    const now = new Date('2026-12-07T02:30:00+08:00');
    const c = countdownTo('2026-12-08T02:30:00+08:00', now);
    expect(c.days).toBe(1);
    expect(c.hours).toBe(0);
    expect(c.past).toBe(false);
  });

  it('computes trip phase in Tokyo time', () => {
    expect(tripPhase('2026-12-08', '2026-12-14', new Date('2026-12-07T23:00:00+09:00'))).toBe('before');
    expect(tripPhase('2026-12-08', '2026-12-14', new Date('2026-12-08T00:30:00+09:00'))).toBe('during');
    expect(tripPhase('2026-12-08', '2026-12-14', new Date('2026-12-15T00:30:00+09:00'))).toBe('after');
  });
});

describe('money', () => {
  const base: ItineraryItem = { id: 'x', title: 't', kind: 'sight' };

  it('multiplies per-person cost by participants', () => {
    expect(itemCostJPY({ ...base, costJPY: 500 })).toBe(1000);
    expect(itemCostJPY({ ...base, costJPY: 3300, participants: ['me', 'wife'] })).toBe(6600);
  });

  it('keeps group cost as one charge', () => {
    expect(itemCostJPY({ ...base, costJPY: 1800, costBasis: 'group' })).toBe(1800);
  });

  it('filters items by selected variant', () => {
    const d7: DayPlan = {
      ...SEED_DAYS[0],
      variants: [{ id: 'A', label: 'A' }, { id: 'B', label: 'B' }],
      items: [
        { ...base, id: 'd7-a2', variant: 'A', costJPY: 100 },
        { ...base, id: 'd7-b5', variant: 'B', costJPY: 200 },
        { ...base, id: 'd7-03' },
      ],
    };
    const a = activeItems(d7, 'A').map((i) => i.id);
    const b = activeItems(d7, 'B').map((i) => i.id);
    expect(a).toContain('d7-a2');
    expect(a).not.toContain('d7-b5');
    expect(b).toContain('d7-b5');
    expect(b).toContain('d7-03'); // 共用項目兩邊都有
    expect(activeItems(d7).map((i) => i.id)).toEqual(a); // 未選擇時預設第一個方案
    expect(dayCostJPY(d7, 'A')).not.toBe(dayCostJPY(d7, 'B'));
  });

  it('converts currencies', () => {
    expect(toTWD(10000, 'JPY', 0.21)).toBeCloseTo(2100);
    expect(toTWD(500, 'TWD', 0.21)).toBe(500);
    expect(toJPY(2100, 'TWD', 0.21)).toBeCloseTo(10000);
    expect(toJPY(100, 'TWD', 0)).toBe(0);
  });

  it('parses user-entered amounts', () => {
    expect(parseAmount('1,200')).toBe(1200);
    expect(parseAmount('¥3,300')).toBe(3300);
    expect(parseAmount('12.345')).toBe(12.35);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('-5')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
  });
});

describe('geo', () => {
  const kyotoSt = { lat: 34.9858, lng: 135.7588 };
  const kiyomizu = { lat: 34.9949, lng: 135.785 };

  it('measures distance', () => {
    const km = haversineKm(kyotoSt, kiyomizu);
    expect(km).toBeGreaterThan(2.3);
    expect(km).toBeLessThan(2.8);
  });

  it('untangles a zig-zag route and keeps the start fixed', () => {
    // 0 起點，1 與 3 在東邊、2 在西邊 → 原順序來回折返
    const pts = [
      { lat: 35, lng: 135.7 },
      { lat: 35, lng: 135.8 },
      { lat: 35, lng: 135.71 },
      { lat: 35, lng: 135.81 },
      { lat: 35, lng: 135.72 },
    ];
    const order = optimizeOrder(pts, { fixedStart: true });
    expect(order[0]).toBe(0);
    expect([...order].sort()).toEqual([0, 1, 2, 3, 4]);
    expect(pathLengthKm(order.map((i) => pts[i]))).toBeLessThan(pathLengthKm(pts));
  });

  it('keeps the end fixed when asked', () => {
    const pts = [
      { lat: 35, lng: 135.7 },
      { lat: 35, lng: 135.9 },
      { lat: 35, lng: 135.75 },
      { lat: 35, lng: 135.85 },
      { lat: 35, lng: 135.71 },
    ];
    const order = optimizeOrder(pts, { fixedStart: true, fixedEnd: true });
    expect(order[0]).toBe(0);
    expect(order[order.length - 1]).toBe(4);
  });

  it('returns identity for tiny routes', () => {
    expect(optimizeOrder([kyotoSt, kiyomizu])).toEqual([0, 1]);
  });
});

describe('sync', () => {
  const e = (id: string, updatedAt: number, extra: Partial<Expense> = {}): Expense => ({
    id,
    amount: 1000,
    currency: 'JPY',
    category: 'food',
    payer: 'me',
    date: '2026-12-08',
    createdAt: 1,
    updatedAt,
    ...extra,
  });

  it('adds, updates and propagates deletes by updatedAt', () => {
    const local = [e('a', 10), e('b', 10), e('c', 10)];
    const incoming = [
      e('a', 20, { amount: 2000 }), // 對方較新 → 更新
      e('b', 5, { amount: 9 }), // 對方較舊 → 保留本機
      e('c', 30, { deleted: true }), // 對方刪除 → 同步刪除
      e('d', 10, { payer: 'wife' }), // 新增
    ];
    const { merged, stats } = mergeExpenses(local, incoming);
    const byId = Object.fromEntries(merged.map((x) => [x.id, x]));
    expect(byId.a.amount).toBe(2000);
    expect(byId.b.amount).toBe(1000);
    expect(byId.c.deleted).toBe(true);
    expect(byId.d.payer).toBe('wife');
    expect(stats).toEqual({ added: 1, updated: 1, deleted: 1, unchanged: 1 });
  });

  it('is idempotent when importing the same file twice', () => {
    const local = [e('a', 10)];
    const incoming = [e('a', 20, { amount: 5 }), e('b', 10)];
    const once = mergeExpenses(local, incoming).merged;
    const twice = mergeExpenses(once, incoming);
    expect(twice.merged).toEqual(once);
    expect(twice.stats.added + twice.stats.updated + twice.stats.deleted).toBe(0);
  });

  it('marks reminders done if either phone did', () => {
    const local = [
      { id: 'r1', title: 'a', category: 'booking' as const, priority: 'high' as const, done: false },
      { id: 'r2', title: 'b', category: 'booking' as const, priority: 'high' as const, done: true },
    ];
    const merged = mergeReminderDone(local, [
      { id: 'r1', done: true },
      { id: 'r2', done: false },
    ]);
    expect(merged.map((r) => r.done)).toEqual([true, true]);
  });
});

describe('maps', () => {
  it('builds Google Maps directions with Japanese place names', () => {
    const url = directionsUrl({ name: '清水寺', nameJa: '清水寺', lat: 34.99, lng: 135.78 }, 'transit');
    expect(url).toContain('https://www.google.com/maps/dir/?api=1');
    expect(url).toContain('travelmode=transit');
    expect(decodeURIComponent(url)).toContain('destination=清水寺');
  });

  it('builds multi-stop routes with at most 9 waypoints', () => {
    const pts = Array.from({ length: 14 }, (_, i) => ({ name: `p${i}`, lat: 35, lng: 135 + i / 100 }));
    const url = multiStopUrl(pts, 'walking')!;
    const wp = new URL(url).searchParams.get('waypoints')!;
    expect(wp.split('|')).toHaveLength(9);
    expect(multiStopUrl(pts.slice(0, 1))).toBeNull();
  });
});

describe('wiki thumbnails', () => {
  const thumb =
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Kiyomizu.jpg/330px-Kiyomizu.jpg?utm_source=ja.wikipedia.org';

  it('only ever requests widths Wikimedia accepts', () => {
    // 640、800 實測會被 Wikimedia 拒絕
    for (const req of [1, 100, 200, 330, 400, 640, 700, 800, 900, 2000]) {
      const w = pickWidth(req)!;
      expect(STANDARD_WIDTHS as readonly number[]).toContain(w);
      expect([640, 800]).not.toContain(w);
    }
    expect(pickWidth(640)).toBe(960);
    expect(pickWidth(400)).toBe(500);
    expect(pickWidth(5000)).toBe(1280);
  });

  it('never upscales beyond the original image', () => {
    expect(pickWidth(960, 600)).toBe(500);
    expect(pickWidth(100, 90)).toBeNull();
  });

  it('rewrites only the width segment of a thumbnail URL', () => {
    expect(resizeThumb(thumb, 960)).toBe(thumb.replace('/330px-', '/960px-'));
    expect(resizeThumb(thumb, null)).toBe(thumb);
    expect(resizeThumb('https://example.com/a.jpg', 500)).toBe('https://example.com/a.jpg');
  });
});

describe('seed itinerary integrity', () => {
  it('covers 12/8–12/13 with unique ids and valid times', () => {
    expect(SEED_DAYS.map((d) => d.date)).toEqual(['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
    const ids = SEED_DAYS.flatMap((d) => d.items.map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of SEED_DAYS) {
      for (const it of d.items) {
        if (it.time) expect(hhmmToMinutes(it.time), `${it.id} time`).not.toBeNull();
        if (it.endTime) expect(hhmmToMinutes(it.endTime), `${it.id} endTime`).not.toBeNull();
        if (it.location) {
          // 關西範圍內（含天橋立、伊根）
          expect(it.location.lat, it.id).toBeGreaterThan(34.3);
          expect(it.location.lat, it.id).toBeLessThan(35.8);
          expect(it.location.lng, it.id).toBeGreaterThan(135.1);
          expect(it.location.lng, it.id).toBeLessThan(135.9);
        }
        if (it.variant) expect(d.variants?.some((v) => v.id === it.variant), it.id).toBe(true);
      }
    }
  });
});
