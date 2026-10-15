import { describe, expect, it } from 'vitest';
import { SEED_DAYS } from '@/data/itinerary';
import { pathLengthKm } from '@/lib/geo';
import { activeItems } from '@/lib/money';
import { MIN_SAVING_KM, expandOrder, optimizeRoute, type RouteItem } from './routeOptimize';

// 沿著同一條緯線排列的點：經度越大越靠東，距離好算也好驗證
const at = (id: string, lng: number, flexible = true): RouteItem => ({
  id,
  flexible,
  location: { name: id, lat: 35, lng },
});
const noLoc = (id: string, flexible = true): RouteItem => ({ id, flexible });

const ids = (items: RouteItem[]) => items.map((i) => i.id);

describe('optimizeRoute', () => {
  it('keeps anchors fixed and shortens a zig-zag middle segment', () => {
    // A、Z 是非彈性錨點；中間四個彈性點左右來回跳
    const items = [at('A', 135.0, false), at('F1', 135.3), at('F2', 135.1), at('F3', 135.4), at('F4', 135.2), at('Z', 135.5, false)];
    const r = optimizeRoute(items);
    expect(r.changed).toBe(true);
    expect(r.orderedIds[0]).toBe('A');
    expect(r.orderedIds[5]).toBe('Z');
    expect([...r.orderedIds].sort()).toEqual(ids(items).sort());
    expect(r.orderedIds).toEqual(['A', 'F2', 'F4', 'F1', 'F3', 'Z']);
    expect(r.afterKm).toBeLessThan(r.beforeKm);
    // 最佳路線就是一路向東；afterKm 要等於這條路線實際算出來的長度
    const byId = new Map(items.map((i) => [i.id, i.location!]));
    expect(r.afterKm).toBeCloseTo(pathLengthKm(['A', 'F2', 'F4', 'F1', 'F3', 'Z'].map((id) => byId.get(id)!)), 9);
    expect(r.beforeKm).toBeCloseTo(pathLengthKm(items.map((i) => i.location!)), 9);
  });

  it('never moves a non-flexible item, even when moving it would be shorter', () => {
    // M 是非彈性錨點，位置在最西邊：若它能被移動，全域最短會把它排到第 2 位
    const items = [at('A', 135.0, false), at('F1', 135.5), at('F2', 135.3), at('F3', 135.4), at('M', 135.1, false), at('F4', 135.9), at('F5', 135.7), at('F6', 135.8)];
    const r = optimizeRoute(items);
    expect(r.orderedIds[0]).toBe('A');
    expect(r.orderedIds[4]).toBe('M');
    // 兩段各自只能在自己的區間內換位置，不會跨過 M
    expect(new Set(r.orderedIds.slice(1, 4))).toEqual(new Set(['F1', 'F2', 'F3']));
    expect(new Set(r.orderedIds.slice(5))).toEqual(new Set(['F4', 'F5', 'F6']));
    expect(r.changed).toBe(true);
    expect(r.afterKm).toBeLessThan(r.beforeKm);
  });

  it('leaves items without coordinates at their original positions', () => {
    const items = [at('A', 135.0, false), noLoc('N1'), at('F1', 135.3), at('F2', 135.1), noLoc('N2', false), at('F3', 135.4), at('F4', 135.2), at('Z', 135.5, false)];
    const r = optimizeRoute(items);
    expect(r.orderedIds[1]).toBe('N1');
    expect(r.orderedIds[4]).toBe('N2');
    expect(r.orderedIds).toHaveLength(items.length);
    expect([...r.orderedIds].sort()).toEqual(ids(items).sort());
    expect(r.changed).toBe(true);
    // 無座標項目不算進距離
    const located = items.filter((i) => i.location);
    expect(r.beforeKm).toBeCloseTo(pathLengthKm(located.map((i) => i.location!)), 6);
  });

  it('reports changed=false and returns the input order when already optimal', () => {
    const items = [at('A', 135.0, false), at('F1', 135.1), at('F2', 135.2), at('F3', 135.3), at('F4', 135.4), at('Z', 135.5, false)];
    const r = optimizeRoute(items);
    expect(r.changed).toBe(false);
    expect(r.orderedIds).toEqual(ids(items));
    expect(r.afterKm).toBe(r.beforeKm);
  });

  it('does nothing when no item is flexible', () => {
    const items = [at('A', 135.0, false), at('B', 135.4, false), at('C', 135.1, false), at('D', 135.3, false)];
    const r = optimizeRoute(items);
    expect(r.changed).toBe(false);
    expect(r.orderedIds).toEqual(ids(items));
  });

  it('can reorder a leading segment that has no start anchor, but keeps the end anchor', () => {
    const items = [at('F1', 135.3), at('F2', 135.1), at('F3', 135.4), at('F4', 135.2), at('Z', 135.5, false)];
    const r = optimizeRoute(items);
    expect(r.orderedIds[4]).toBe('Z');
    expect([...r.orderedIds].sort()).toEqual(ids(items).sort());
    expect(r.afterKm).toBeLessThanOrEqual(r.beforeKm);
  });

  it('handles empty and single-item input', () => {
    expect(optimizeRoute([])).toEqual({ orderedIds: [], beforeKm: 0, afterKm: 0, changed: false });
    const one = optimizeRoute([at('F1', 135.3)]);
    expect(one.changed).toBe(false);
    expect(one.orderedIds).toEqual(['F1']);
  });

  it('keeps every item of the real Day 3 plan and never lengthens the route', () => {
    const day3 = SEED_DAYS.find((d) => d.id === 'd3');
    expect(day3).toBeDefined();
    const items = activeItems(day3!);
    const r = optimizeRoute(items);
    expect(r.orderedIds).toHaveLength(items.length);
    expect([...r.orderedIds].sort()).toEqual(items.map((i) => i.id).sort());
    expect(r.afterKm).toBeLessThanOrEqual(r.beforeKm + 1e-9);
    // 非彈性項目（有座標）位置不變
    items.forEach((it, k) => {
      if (!it.flexible) expect(r.orderedIds[k]).toBe(it.id);
    });
    // 沒有座標的項目位置不變
    items.forEach((it, k) => {
      if (!it.location) expect(r.orderedIds[k]).toBe(it.id);
    });
  });

  it('holds the same invariants for every seed day and variant', () => {
    for (const day of SEED_DAYS) {
      const variants = day.variants?.map((v) => v.id) ?? [undefined];
      for (const v of variants) {
        const items = activeItems(day, v);
        const r = optimizeRoute(items);
        expect(r.orderedIds, `${day.id}/${v}`).toHaveLength(items.length);
        expect([...r.orderedIds].sort(), `${day.id}/${v}`).toEqual(items.map((i) => i.id).sort());
        expect(r.afterKm, `${day.id}/${v}`).toBeLessThanOrEqual(r.beforeKm + 1e-9);
        expect(r.changed, `${day.id}/${v}`).toBe(r.afterKm < r.beforeKm - 1e-9);
        items.forEach((it, k) => {
          if (!it.flexible || !it.location) expect(r.orderedIds[k], `${day.id}/${v}/${it.id}`).toBe(it.id);
        });
      }
    }
  });
});

describe('expandOrder', () => {
  it('puts the new order into the active items slots and leaves other variants in place', () => {
    const all = ['s1', 'a1', 'b1', 'a2', 'b2', 's2'];
    // 目前方案 = 共用項目 + A 方案；B 方案項目不動
    const active = ['s1', 'a1', 'a2', 's2'];
    const nextActive = ['s1', 'a2', 'a1', 's2'];
    expect(expandOrder(all, nextActive)).toEqual(['s1', 'a2', 'b1', 'a1', 'b2', 's2']);
    expect(expandOrder(all, active)).toEqual(all);
  });
});

describe('optimizeRoute on a split day (兵分兩路)', () => {
  const couple = ['me', 'wife'] as const;
  const withP = (item: RouteItem, p: 'mom' | 'couple'): RouteItem => ({ ...item, participants: p === 'mom' ? ['mom'] : [...couple] });
  // 夫妻的三個彈性點被媽媽的兩個固定行程（在遠方）隔開；媽媽的行程不該影響夫妻這條路線的計算
  const farMom = (id: string, lng: number): RouteItem => ({ id, flexible: false, participants: ['mom'], location: { name: id, lat: 35.5, lng } });

  it('optimises each track on its own and never moves the other track or shared items', () => {
    const items: RouteItem[] = [
      at('S', 135.0, false),
      withP(at('C1', 135.3), 'couple'),
      farMom('M1', 135.0),
      withP(at('C2', 135.1), 'couple'),
      withP(at('C3', 135.2), 'couple'),
      farMom('M2', 135.4),
      at('E', 135.5, false),
    ];
    const r = optimizeRoute(items);
    expect(r.changed).toBe(true);
    expect(r.orderedIds).toEqual(['S', 'C2', 'M1', 'C3', 'C1', 'M2', 'E']);
    expect(r.afterKm).toBeLessThan(r.beforeKm);
  });

  it('keeps flexible shared items fixed when the day is split', () => {
    const items: RouteItem[] = [
      at('S', 135.0, false),
      withP(at('C1', 135.4), 'couple'),
      at('X', 135.1), // 全員參加且 flexible：兵分兩路時不動
      withP(at('C2', 135.2), 'couple'),
      farMom('M1', 135.0),
      at('E', 135.5, false),
    ];
    const r = optimizeRoute(items);
    expect(r.orderedIds[2]).toBe('X');
    expect(r.orderedIds[4]).toBe('M1');
    expect([...r.orderedIds].sort()).toEqual(ids(items).sort());
  });

  it('holds the invariants on the real Day 2 plan (mom items never move)', () => {
    const day2 = SEED_DAYS.find((d) => d.id === 'd2')!;
    const items = activeItems(day2);
    const r = optimizeRoute(items);
    expect([...r.orderedIds].sort()).toEqual(items.map((i) => i.id).sort());
    items.forEach((it, k) => {
      if (it.participants?.length === 1 && it.participants[0] === 'mom') expect(r.orderedIds[k]).toBe(it.id);
    });
    expect(r.afterKm).toBeLessThanOrEqual(r.beforeKm + 1e-9);
  });
});

describe('optimizeRoute minimum saving', () => {
  // 沿著同一條經線排列（1° 緯度約 111 km）：A 與 Z 是錨點，F1、F2 可調整
  const atLat = (id: string, lat: number, flexible = true): RouteItem => ({ id, flexible, location: { name: id, lat, lng: 135 } });

  it('treats a saving of under 100 m as no improvement', () => {
    // 對調 F1、F2 只省約 66 m
    const items = [atLat('A', 35.0, false), atLat('F1', 35.0013), atLat('F2', 35.001), atLat('Z', 35.003, false)];
    const r = optimizeRoute(items);
    expect(r.changed).toBe(false);
    expect(r.orderedIds).toEqual(ids(items));
    expect(r.afterKm).toBe(r.beforeKm);
  });

  it('still reports a saving of 100 m or more', () => {
    // 對調 F1、F2 省約 222 m
    const items = [atLat('A', 35.0, false), atLat('F1', 35.002), atLat('F2', 35.001), atLat('Z', 35.003, false)];
    const r = optimizeRoute(items);
    expect(r.changed).toBe(true);
    expect(r.orderedIds).toEqual(['A', 'F2', 'F1', 'Z']);
    expect(r.beforeKm - r.afterKm).toBeGreaterThanOrEqual(MIN_SAVING_KM);
  });
});

describe('optimizeRoute with approximate locations', () => {
  // 手動新增、只有城市中心近似座標的項目（location.approx）：視同沒有座標
  const approx = (id: string, lng: number, flexible = true): RouteItem => ({ id, flexible, location: { name: id, lat: 35, lng, approx: true } });

  it('leaves an approx item in place and ignores it when measuring distance', () => {
    const items = [at('A', 135.0, false), at('F1', 135.3), approx('X', 135.9), at('F2', 135.1), at('F3', 135.2), at('Z', 135.5, false)];
    const r = optimizeRoute(items);
    expect(r.changed).toBe(true);
    expect(r.orderedIds).toEqual(['A', 'F2', 'X', 'F3', 'F1', 'Z']);
    // 距離只算有真實座標的項目
    const real = items.filter((i) => !i.location?.approx);
    expect(r.beforeKm).toBeCloseTo(pathLengthKm(real.map((i) => i.location!)), 9);
  });

  it('does not let an approx item act as an anchor or split a flexible run', () => {
    // 若 X 被當成錨點，F1 與 F2/F3 會被切成兩段而無法重排；視同沒有座標時它們是同一段
    const items = [at('A', 135.0, false), at('F1', 135.3), approx('X', 135.0, false), at('F2', 135.1), at('F3', 135.2), at('Z', 135.5, false)];
    const r = optimizeRoute(items);
    expect(r.orderedIds[2]).toBe('X');
    expect(new Set(r.orderedIds.slice(1, 5))).toEqual(new Set(['F1', 'X', 'F2', 'F3']));
    expect(r.orderedIds).toEqual(['A', 'F2', 'X', 'F3', 'F1', 'Z']);
  });

  it('reports no change when every item with a location is approximate', () => {
    const items = [approx('A', 135.0), approx('B', 135.4), approx('C', 135.1), approx('D', 135.3)];
    const r = optimizeRoute(items);
    expect(r.changed).toBe(false);
    expect(r.orderedIds).toEqual(ids(items));
    expect(r.beforeKm).toBe(0);
  });
});
