// 伺服端渲染冒煙測試：用真正的預載行程把頁面渲染一遍，確認沒有執行期例外、關鍵內容有出現。
// （互動行為靠純函式測試與型別檢查；Sheet 走 portal，無法在 node 環境渲染）
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { SEED_DAYS } from '@/data/itinerary';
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
  it('renders the day strip with all 7 days and the selected day header', () => {
    const html = renderPage('d1');
    for (const d of SEED_DAYS) expect(html).toContain(`Day ${d.dayNumber}`);
    expect(html).toContain(day('d1').title);
    expect(html).toContain('步行');
  });

  it('renders every item of a normal day with its alerts', () => {
    const html = renderPage('d1');
    for (const it of day('d1').items) expect(html).toContain(it.title);
    expect(html).toContain('媽媽不吃生食');
    // 沒有項目被標完成時，不該有「取消完成」的按鈕
    expect(html).not.toContain('取消完成');
  });

  it('shows only the selected variant plus shared items on Day 7', () => {
    // 兩個方案有同名項目（例：回飯店領行李），所以用項目 id 判斷
    const d7 = day('d7');
    const has = (html: string, id: string) => html.includes(`id="it-${id}"`);
    const html = renderPage('d7');
    expect(html).toContain('方案 A');
    expect(html).toContain('方案 B');
    for (const it of d7.items) expect(has(html, it.id)).toBe(!it.variant || it.variant === 'A');

    useTripStore.getState().setVariant('d7', 'B');
    const htmlB = renderPage('d7');
    for (const it of d7.items) expect(has(htmlB, it.id)).toBe(!it.variant || it.variant === 'B');
  });

  it('offers the participant filter and traveler dots on Day 2', () => {
    const html = renderPage('d2');
    expect(html).toContain('篩選參加者');
    expect(html).toContain('我和太太');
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
    for (const it of day('d3').items) st.removeItem('d3', it.id);
    const html = renderPage('d3');
    expect(html).toContain('這天還沒有安排');
  });
});

describe('SearchSheet pieces (server render)', () => {
  it('renders suggestions before anything is typed', () => {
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
