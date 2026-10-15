// 伺服端渲染冒煙測試：用真正的資料把紅葉查詢頁渲染一遍，確認沒有執行期例外、關鍵內容有出現。
// （互動行為靠純函式測試與型別檢查；Sheet 走 portal，無法在 node 環境渲染）
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DiscoverPage } from '../DiscoverPage';
import { KoyoPlanner } from './KoyoPlanner';

describe('KoyoPlanner (server render)', () => {
  const html = renderToStaticMarkup(createElement(KoyoPlanner));

  it('renders the query area with the trip dates and region chips', () => {
    expect(html).toContain('value="2026-12-08"');
    expect(html).toContain('value="2026-12-14"');
    expect(html).toContain('用我的行程日期');
    for (const label of ['全部關西', '京都', '大阪', '奈良', '兵庫', '滋賀', '長輩輕鬆', '夜間點燈']) expect(html).toContain(label);
  });

  it('shows the disclaimer and the kokoto link for the whole region', () => {
    expect(html).toContain('例年見頃');
    expect(html).toContain('近年偏晚');
    expect(html).toContain('在 kokoto 看三家即時預測');
    expect(html).toContain('https://kokoto.pages.dev/plan/?start=2026-12-08&amp;end=2026-12-14&amp;kind=koyo');
    expect(html).not.toContain('&amp;pref=');
  });

  it('renders the summary, best date, day bars and result cards', () => {
    expect(html).toContain('個景點在這段期間看得到紅葉');
    expect(html).toContain('最佳日期：12/8（二）');
    expect(html).toContain('aria-label="每天正值見頃的景點數"');
    expect(html).toContain('下鴨神社・糺之森');
    expect(html).toContain('aria-label="逐日狀態"');
    expect(html).toContain('可賞');
    expect(html).toContain('https://tenki.jp/kouyou/6/29/');
    expect(html).toContain('https://tenki.jp/kouyou/6/30/');
    expect(html).toContain('加入行程');
  });

  it('suggests the better window because 12/8–12/14 is mostly past peak', () => {
    expect(html).toContain('最多景點見頃的時段');
    expect(html).toContain('改查這段日期');
  });

  it('marks the daily squares with accessible labels', () => {
    expect(html).toContain('12/8（二）：見頃');
    expect(html).toContain('散りもみじ');
  });

  it('never leaks undefined or NaN into the page', () => {
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('NaN');
  });

  it('has no inline color values (tokens only)', () => {
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(html).not.toMatch(/rgb\(/);
  });
});

describe('DiscoverPage (server render)', () => {
  it('offers both modes and defaults to places', () => {
    const html = renderToStaticMarkup(createElement(DiscoverPage));
    expect(html).toContain('景點美食');
    expect(html).toContain('紅葉查詢');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain('搜尋地點');
    expect(html).not.toContain('用我的行程日期');
  });
});
