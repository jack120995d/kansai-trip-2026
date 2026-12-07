// 伺服端渲染冒煙測試：用真正的預載行程把頁面渲染一遍，確認沒有執行期例外、關鍵內容有出現。
// （互動行為靠純函式測試與型別檢查；Sheet 走 portal，無法在 node 環境渲染）
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { SEED_DAYS } from '@/data/itinerary';
import { activeItems } from '@/lib/money';
import { useTripStore } from '@/store/useTripStore';
import { useUI } from '@/store/useUI';
import { ItineraryPage } from './ItineraryPage';
import { ItemHitRow, SearchBody } from './SearchSheet';
import { searchAll } from './search';

// 伺服端渲染時 zustand 讀的是 getInitialState()，不是目前狀態；測試前先把兩者同步
function syncServerSnapshot() {
  Object.assign(useUI.getInitialState(), useUI.getState());
  Object.assign(useTripStore.getInitialState(), useTripStore.getState());
}

function renderPage(dayId: string): string {
  useUI.setState({ selectedDayId: dayId, tab: 'plan', focus: null });
  syncServerSnapshot();
  return renderToStaticMarkup(createElement(ItineraryPage));
}

const day = (id: string) => {
  const d = SEED_DAYS.find((x) => x.id === id);
  if (!d) throw new Error(`missing seed day ${id}`);
  return d;
};

beforeEach(() => {
  useTripStore.getState().resetItinerary();
});

describe('ItineraryPage (server render)', () => {
  it('renders the day strip with all 6 days and the selected day header', () => {
    const html = renderPage('d1');
    for (const d of SEED_DAYS) expect(html).toContain(`Day ${d.dayNumber}`);
    expect(html).toContain(day('d1').title);
  });

  it('renders every item of a normal day', () => {
    const html = renderPage('d1');
    for (const it of day('d1').items) expect(html).toContain(it.title);
    // 沒有項目被標完成時，不該有「取消完成」的按鈕
    expect(html).not.toContain('取消完成');
  });

  it('renders the return flight on the final day', () => {
    const html = renderPage('d6');
    expect(html).toContain('GK57');
    expect(html).toContain('23:10');
  });

  it('offers the participant filter and traveler dots on Day 2', () => {
    const html = renderPage('d2');
    expect(html).toContain('篩選參加者');
    expect(html).toContain('參加者：我');
    expect(html).toContain('參加者：媽媽');
    // 沒有分流的日子不該出現篩選
    expect(renderPage('d3')).not.toContain('篩選參加者');
  });

  it('shows done items as pressed toggles', () => {
    const first = day('d1').items[0];
    useTripStore.getState().toggleItemDone('d1', first.id);
    const html = renderPage('d1');
    expect(html).toContain(`取消完成：${first.title}`);
  });

  it('shows the empty state for a day without items', () => {
    const st = useTripStore.getState();
    for (const it of day('d1').items) st.removeItem('d1', it.id);
    const html = renderPage('d1');
    expect(html).toContain('這天還沒有安排');
  });
});

describe('final itinerary seed', () => {
  it('uses the six stable day IDs and final item IDs', () => {
    expect(SEED_DAYS.map((d) => d.id)).toEqual(['d1', 'd2', 'd3', 'd4', 'd5', 'd6']);
    for (const d of SEED_DAYS) {
      expect(d.items.length, d.id).toBeGreaterThan(0);
      expect(d.items.every((item) => item.id.startsWith(`final-${d.id}-`)), d.id).toBe(true);
    }
  });

  it('includes the booked lunch and the distinct Day 2 participant plans', () => {
    expect(day('d1').items).toEqual(expect.arrayContaining([
      expect.objectContaining({
        title: expect.stringMatching(/京うな和/), time: '12:00',
        booking: expect.objectContaining({ status: 'booked' }),
      }),
    ]));
    expect(day('d2').items).toEqual(expect.arrayContaining([
      expect.objectContaining({ title: expect.stringMatching(/任天堂博物館/), time: '10:30', participants: ['me'] }),
      expect.objectContaining({ time: '11:15', participants: ['mom'] }),
    ]));
  });

  it.each(['d3', 'd4'])('renders both alternatives for %s without mixing their items', (id) => {
    const plan = day(id);
    expect(plan.variants?.map((v) => v.id)).toEqual(['A', 'B']);
    for (const variant of ['A', 'B']) {
      const items = activeItems(plan, variant);
      expect(items.some((item) => item.variant === variant)).toBe(true);
      expect(items.every((item) => !item.variant || item.variant === variant)).toBe(true);
      useTripStore.getState().setVariant(id, variant);
      const html = renderPage(id);
      for (const item of items.filter((item) => item.variant === variant)) {
        expect(html).toContain(item.title);
      }
    }
  });

  it('keeps Saturday market stops separate from the Sunday airport transfer', () => {
    const saturday = JSON.stringify(day('d5'));
    expect(saturday).toMatch(/魚豊/);
    expect(saturday).toMatch(/鶴屋/);
    expect(saturday).toContain('待定');
    const sunday = JSON.stringify(day('d6'));
    expect(sunday).toMatch(/Rapi:t/i);
    expect(sunday).toContain('19:15');
    expect(sunday).toContain('23:10');
    expect(sunday).not.toMatch(/魚豊|鶴屋/);
  });
});

describe('SearchSheet pieces (server render)', () => {
  it('renders suggestions before anything is typed', () => {
    const fixture = day('d1');
    useTripStore.setState({
      days: [{ ...fixture, items: [{ id: 'alert-fixture', title: '測試提醒', kind: 'food', alerts: ['測試警示'] }] }],
    });
    useUI.setState({ selectedDayId: 'd1' });
    syncServerSnapshot();
    const html = renderToStaticMarkup(createElement(SearchBody));
    expect(html).toContain('常用關鍵字');
    expect(html).toContain('的行程');
    expect(html).toContain('需要留意的項目');
  });

  it('renders a hit row with highlighted text', () => {
    const r = searchAll('清水寺', SEED_DAYS, []);
    expect(r.items.length).toBeGreaterThan(0);
    const html = renderToStaticMarkup(createElement(ItemHitRow, { hit: r.items[0], terms: r.terms }));
    expect(html).toContain('<mark>清水寺</mark>');
  });
});
