import { describe, expect, it } from 'vitest';
import {
  bestWindow,
  daySummary,
  describeStatus,
  eachDate,
  evaluate,
  filterSpots,
  formatDateList,
  formatMonthDay,
  isNoticeablyBetter,
  isValidDate,
  kokotoUrl,
  phaseOn,
  query,
  tenkiUrl,
  togglePref,
  typicalPeakLabel,
  validateRange,
} from './koyo';
import type { KoyoSpot } from './types';

// 測試用的合成資料：不依賴真實景點資料，改資料不會讓邏輯測試失效。

function spot(over: Partial<KoyoSpot> = {}): KoyoSpot {
  return {
    id: 'ky-test',
    name: 'Test',
    nameJa: 'テスト',
    pref: 'kyoto',
    area: '京都',
    lat: 35,
    lng: 135.7,
    colorStart: '11-10',
    peakStart: '11-20',
    peakEnd: '12-05',
    fallEnd: '12-12',
    leaf: 'momiji',
    tags: [],
    walkLevel: 'easy',
    summary: 'x',
    ...over,
  };
}

describe('phaseOn: boundaries', () => {
  const s = spot();
  it('is none before colorStart and after fallEnd', () => {
    expect(phaseOn(s, '2026-11-09')).toBe('none');
    expect(phaseOn(s, '2026-12-13')).toBe('none');
    expect(phaseOn(s, '2026-01-15')).toBe('none');
  });

  it('is early from colorStart up to the day before peakStart', () => {
    expect(phaseOn(s, '2026-11-10')).toBe('early');
    expect(phaseOn(s, '2026-11-19')).toBe('early');
  });

  it('is peak from peakStart through peakEnd inclusive', () => {
    expect(phaseOn(s, '2026-11-20')).toBe('peak');
    expect(phaseOn(s, '2026-12-05')).toBe('peak');
  });

  it('is late from the day after peakEnd through fallEnd inclusive', () => {
    expect(phaseOn(s, '2026-12-06')).toBe('late');
    expect(phaseOn(s, '2026-12-12')).toBe('late');
  });

  it('applies month-day values to any year', () => {
    expect(phaseOn(s, '2025-11-20')).toBe('peak');
    expect(phaseOn(s, '2028-11-20')).toBe('peak');
  });

  it('treats a malformed date as none', () => {
    expect(phaseOn(s, '')).toBe('none');
    expect(phaseOn(s, '2026-13-01')).toBe('none');
    expect(phaseOn(s, '12/8')).toBe('none');
  });
});

describe('eachDate / isValidDate', () => {
  it('lists every day inclusive, crossing month and year ends', () => {
    expect(eachDate('2026-11-29', '2026-12-02')).toEqual(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
    expect(eachDate('2026-12-31', '2027-01-01')).toEqual(['2026-12-31', '2027-01-01']);
    expect(eachDate('2026-12-08', '2026-12-08')).toEqual(['2026-12-08']);
  });

  it('returns nothing for reversed or invalid ranges', () => {
    expect(eachDate('2026-12-09', '2026-12-08')).toEqual([]);
    expect(eachDate('2026-02-30', '2026-03-02')).toEqual([]);
    expect(eachDate('', '2026-03-02')).toEqual([]);
  });

  it('caps absurdly long ranges', () => {
    expect(eachDate('2000-01-01', '2100-01-01').length).toBeLessThanOrEqual(367);
  });

  it('rejects dates that do not exist', () => {
    expect(isValidDate('2026-12-08')).toBe(true);
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2026-4-5')).toBe(false);
  });
});

describe('evaluate', () => {
  it('counts each phase and scores peak ×3, early/late ×1', () => {
    const ev = evaluate(spot(), '2026-11-18', '2026-11-22');
    expect(ev.days.map((d) => d.phase)).toEqual(['early', 'early', 'peak', 'peak', 'peak']);
    expect(ev.peakDays).toBe(3);
    expect(ev.earlyDays).toBe(2);
    expect(ev.lateDays).toBe(0);
    expect(ev.viewableDays).toBe(5);
    expect(ev.score).toBe(3 * 3 + 2);
    expect(ev.peakDates).toEqual(['2026-11-20', '2026-11-21', '2026-11-22']);
  });

  it('handles a range that crosses from November into December', () => {
    const ev = evaluate(spot(), '2026-12-03', '2026-12-08');
    expect(ev.days.map((d) => d.phase)).toEqual(['peak', 'peak', 'peak', 'late', 'late', 'late']);
    expect(ev.peakDates).toEqual(['2026-12-03', '2026-12-04', '2026-12-05']);
    expect(ev.score).toBe(3 * 3 + 3);
  });

  it('reports zero viewable days when the range is entirely outside the season', () => {
    const ev = evaluate(spot(), '2026-12-20', '2026-12-25');
    expect(ev.viewableDays).toBe(0);
    expect(ev.score).toBe(0);
    expect(ev.peakDates).toEqual([]);
  });

  it('returns no days for a reversed range', () => {
    expect(evaluate(spot(), '2026-12-09', '2026-12-08').days).toEqual([]);
  });
});

describe('describeStatus', () => {
  const s = spot();
  it('says the whole stay is viewable and names the peak days', () => {
    expect(describeStatus(evaluate(s, '2026-12-03', '2026-12-08'))).toBe('整段都可賞，見頃 12/3–12/5');
  });
  it('names a single peak day without a range', () => {
    expect(describeStatus(evaluate(s, '2026-12-05', '2026-12-20'))).toBe('見頃 12/5');
  });
  it('names the peak days when only part of the stay is viewable', () => {
    expect(describeStatus(evaluate(s, '2026-12-01', '2026-12-20'))).toBe('見頃 12/1–12/5');
  });
  it('says the whole stay is peak when every day is peak', () => {
    expect(describeStatus(evaluate(s, '2026-11-22', '2026-11-25'))).toBe('整段都是見頃');
  });
  it('flags past-peak scattered leaves', () => {
    expect(describeStatus(evaluate(s, '2026-12-08', '2026-12-14'))).toBe('已過見頃，散りもみじ（12/8–12/12）');
  });
  it('flags spots that have not reached peak yet', () => {
    expect(describeStatus(evaluate(s, '2026-11-01', '2026-11-12'))).toBe('還沒到見頃，轉紅中（11/10–11/12）');
  });
  it('says so when there is nothing to see', () => {
    expect(describeStatus(evaluate(s, '2026-12-20', '2026-12-25'))).toBe('這段期間看不到紅葉');
  });
});

describe('filterSpots / query', () => {
  const a = spot({ id: 'ky-a', name: 'Alpha', pref: 'kyoto', walkLevel: 'easy' });
  const b = spot({ id: 'ky-b', name: 'Bravo', pref: 'osaka', walkLevel: 'hard', lightUp: '11 月' });
  const c = spot({ id: 'ky-c', name: 'Charlie', pref: 'nara', walkLevel: 'easy', colorStart: '10-20', peakStart: '10-25', peakEnd: '11-05', fallEnd: '11-12' });

  it('filters by prefecture, easy walking and light-up', () => {
    const all = [a, b, c];
    expect(filterSpots(all, { prefs: 'all' }).map((x) => x.id)).toEqual(['ky-a', 'ky-b', 'ky-c']);
    expect(filterSpots(all, { prefs: ['osaka', 'nara'] }).map((x) => x.id)).toEqual(['ky-b', 'ky-c']);
    expect(filterSpots(all, { prefs: 'all', easyOnly: true }).map((x) => x.id)).toEqual(['ky-a', 'ky-c']);
    expect(filterSpots(all, { prefs: 'all', lightUpOnly: true }).map((x) => x.id)).toEqual(['ky-b']);
    expect(filterSpots(all, { prefs: [] }).length).toBe(3);
  });

  it('drops spots with no viewable day in the range', () => {
    const r = query([a, b, c], { start: '2026-11-25', end: '2026-11-28', prefs: 'all' });
    expect(r.map((x) => x.spot.id)).toEqual(['ky-a', 'ky-b']);
  });

  it('sorts by score, then peak days, then name', () => {
    const peakLong = spot({ id: 'ky-p', name: 'Zulu', peakStart: '12-01', peakEnd: '12-10', colorStart: '11-25', fallEnd: '12-20' });
    const peakShort = spot({ id: 'ky-q', name: 'Yankee', peakStart: '12-03', peakEnd: '12-10', colorStart: '11-25', fallEnd: '12-20' });
    // 2026-12-03..12-06：Zulu 4 天見頃(12)、Yankee 4 天見頃(12) → 同分同見頃天數，靠名稱
    const tie = query([peakLong, peakShort], { start: '2026-12-03', end: '2026-12-06', prefs: 'all' });
    expect(tie.map((x) => x.spot.name)).toEqual(['Yankee', 'Zulu']);
    // 2026-12-01..12-06：Zulu 6 天見頃(18)、Yankee 4 天見頃＋2 天轉紅(14)
    const byScore = query([peakShort, peakLong], { start: '2026-12-01', end: '2026-12-06', prefs: 'all' });
    expect(byScore.map((x) => x.spot.name)).toEqual(['Zulu', 'Yankee']);
  });

  it('ranks more peak days first when scores are equal', () => {
    // 同為 6 分：Early×6（6 分、0 見頃） vs Peak×2（6 分、2 見頃）
    const earlyHeavy = spot({ id: 'ky-e', name: 'Aaa', colorStart: '12-01', peakStart: '12-20', peakEnd: '12-25', fallEnd: '12-30' });
    const peakHeavy = spot({ id: 'ky-f', name: 'Bbb', colorStart: '12-07', peakStart: '12-07', peakEnd: '12-08', fallEnd: '12-09' });
    const r = query([earlyHeavy, peakHeavy], { start: '2026-12-03', end: '2026-12-08', prefs: 'all' });
    expect(r.map((x) => x.score)).toEqual([6, 6]);
    expect(r.map((x) => x.spot.id)).toEqual(['ky-f', 'ky-e']);
  });
});

describe('daySummary', () => {
  const a = spot({ id: 'ky-a', peakStart: '11-20', peakEnd: '11-21', colorStart: '11-18', fallEnd: '11-23' });
  const b = spot({ id: 'ky-b', peakStart: '11-21', peakEnd: '11-22', colorStart: '11-19', fallEnd: '11-24', pref: 'osaka' });

  it('counts peak and viewable spots per day', () => {
    const sum = daySummary([a, b], '2026-11-19', '2026-11-24', 'all');
    expect(sum.days.map((d) => [d.peakCount, d.viewableCount])).toEqual([
      [0, 2], // 11/19 a early, b early
      [1, 2], // 11/20 a peak, b early
      [2, 2], // 11/21 both peak
      [1, 2], // 11/22 a late, b peak
      [0, 2], // 11/23 a late, b late
      [0, 1], // 11/24 b late
    ]);
  });

  it('picks the day with the most peak spots as best', () => {
    const sum = daySummary([a, b], '2026-11-19', '2026-11-24', 'all');
    expect(sum.bestBy).toBe('peak');
    expect(sum.bestDates).toEqual(['2026-11-21']);
  });

  it('lists every day when peak counts tie', () => {
    const sum = daySummary([a], '2026-11-18', '2026-11-24', 'all');
    expect(sum.bestDates).toEqual(['2026-11-20', '2026-11-21']);
  });

  it('falls back to viewable counts when nothing is at peak', () => {
    const sum = daySummary([a, b], '2026-11-23', '2026-11-26', 'all');
    expect(sum.bestBy).toBe('viewable');
    expect(sum.bestDates).toEqual(['2026-11-23']);
  });

  it('has no best date when nothing is viewable', () => {
    const sum = daySummary([a, b], '2026-12-20', '2026-12-22', 'all');
    expect(sum.bestBy).toBe('none');
    expect(sum.bestDates).toEqual([]);
    expect(sum.days.length).toBe(3);
  });

  it('respects the prefecture selection', () => {
    const sum = daySummary([a, b], '2026-11-19', '2026-11-24', ['osaka']);
    expect(sum.days.map((d) => d.peakCount)).toEqual([0, 0, 1, 1, 0, 0]);
    expect(sum.bestDates).toEqual(['2026-11-21', '2026-11-22']);
  });
});

describe('bestWindow', () => {
  const a = spot({ id: 'ky-a', colorStart: '10-20', peakStart: '11-01', peakEnd: '11-05', fallEnd: '11-10' });
  const b = spot({ id: 'ky-b', colorStart: '10-20', peakStart: '11-03', peakEnd: '11-10', fallEnd: '11-20', pref: 'nara' });

  it('finds the sliding window with the most peak spots', () => {
    const w = bestWindow([a, b], 'all', 3, 2026);
    expect(w).toMatchObject({ start: '2026-11-03', end: '2026-11-05', peakTotal: 6 });
    expect(w?.avgPeakPerDay).toBe(2);
  });

  it('takes the earliest window on a tie', () => {
    const early = spot({ id: 'ky-e', peakStart: '11-01', peakEnd: '11-02', colorStart: '10-20', fallEnd: '11-05' });
    const late = spot({ id: 'ky-l', peakStart: '11-10', peakEnd: '11-11', colorStart: '10-20', fallEnd: '11-15' });
    const w = bestWindow([early, late], 'all', 2, 2026);
    expect(w).toMatchObject({ start: '2026-11-01', end: '2026-11-02', peakTotal: 2 });
  });

  it('uses the same length as the query and stays inside 10/15–12/31', () => {
    const w = bestWindow([a], 'all', 14, 2026);
    expect(w).not.toBeNull();
    expect(w!.start >= '2026-10-15').toBe(true);
    expect(w!.end <= '2026-12-31').toBe(true);
    expect(eachDate(w!.start, w!.end).length).toBe(14);
  });

  it('respects the prefecture selection', () => {
    const w = bestWindow([a, b], ['nara'], 2, 2026);
    expect(w).toMatchObject({ start: '2026-11-03', end: '2026-11-04', peakTotal: 2 });
  });

  it('returns null when there is nothing to find', () => {
    expect(bestWindow([], 'all', 3, 2026)).toBeNull();
    expect(bestWindow([a], ['osaka'], 3, 2026)).toBeNull();
    expect(bestWindow([a], 'all', 0, 2026)).toBeNull();
    expect(bestWindow([a], 'all', 200, 2026)).toBeNull();
    expect(bestWindow([a], 'all', 3, Number.NaN)).toBeNull();
  });

  it('works when the best window touches the last day of the season', () => {
    const lateSpot = spot({ id: 'ky-z', colorStart: '12-20', peakStart: '12-28', peakEnd: '12-31', fallEnd: '12-31' });
    const w = bestWindow([lateSpot], 'all', 4, 2026);
    expect(w).toMatchObject({ start: '2026-12-28', end: '2026-12-31', peakTotal: 4 });
  });
});

describe('isNoticeablyBetter', () => {
  const win = { start: '2026-11-22', end: '2026-11-28', peakTotal: 70, avgPeakPerDay: 10 };
  it('suggests a window that clearly beats the query range', () => {
    expect(isNoticeablyBetter(win, '2026-12-08', '2026-12-14', 14)).toBe(true);
  });
  it('does not suggest the same range', () => {
    expect(isNoticeablyBetter(win, '2026-11-22', '2026-11-28', 14)).toBe(false);
  });
  it('does not suggest a window that is only slightly better', () => {
    expect(isNoticeablyBetter(win, '2026-12-08', '2026-12-14', 63)).toBe(false);
    expect(isNoticeablyBetter(win, '2026-12-08', '2026-12-14', 60)).toBe(false);
  });
  it('handles no window', () => {
    expect(isNoticeablyBetter(null, '2026-12-08', '2026-12-14', 0)).toBe(false);
  });
});

describe('validateRange', () => {
  it('accepts normal ranges, a single day and exactly 31 days', () => {
    expect(validateRange('2026-12-08', '2026-12-14')).toBeNull();
    expect(validateRange('2026-12-08', '2026-12-08')).toBeNull();
    expect(validateRange('2026-12-01', '2026-12-31')).toBeNull();
  });
  it('asks for missing dates', () => {
    expect(validateRange('', '2026-12-14')).toMatch(/出發日期/);
    expect(validateRange('2026-12-08', '')).toMatch(/結束日期/);
  });
  it('rejects dates that do not exist', () => {
    expect(validateRange('2026-02-30', '2026-03-02')).toMatch(/格式/);
    expect(validateRange('2026-12-08', '2026-13-01')).toMatch(/格式/);
  });
  it('rejects an end before the start', () => {
    expect(validateRange('2026-12-14', '2026-12-08')).toMatch(/不能早於/);
  });
  it('rejects more than 31 days', () => {
    expect(validateRange('2026-12-01', '2027-01-01')).toMatch(/31/);
  });
});

describe('formatDateList', () => {
  it('writes single days, pairs and long runs', () => {
    expect(formatDateList([])).toBe('');
    expect(formatDateList(['2026-12-08'])).toBe('12/8（二）');
    expect(formatDateList(['2026-12-08', '2026-12-09'])).toBe('12/8（二）、12/9（三）');
    expect(formatDateList(['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'])).toBe('12/8（二）–12/11（五）');
    expect(formatDateList(['2026-12-08', '2026-12-10', '2026-12-11', '2026-12-12'])).toBe('12/8（二）、12/10（四）–12/12（六）');
  });
  it('treats a month boundary as consecutive', () => {
    expect(formatDateList(['2026-11-30', '2026-12-01', '2026-12-02'])).toBe('11/30（一）–12/2（三）');
  });
});

describe('togglePref', () => {
  it('selects a single prefecture from "all"', () => {
    expect(togglePref('all', 'nara')).toEqual(['nara']);
  });
  it('adds in canonical order and removes on second click', () => {
    expect(togglePref(['nara'], 'kyoto')).toEqual(['kyoto', 'nara']);
    expect(togglePref(['kyoto', 'nara'], 'nara')).toEqual(['kyoto']);
  });
  it('returns to "all" when the last one is deselected or all five are selected', () => {
    expect(togglePref(['kyoto'], 'kyoto')).toBe('all');
    expect(togglePref(['kyoto', 'osaka', 'nara', 'hyogo'], 'shiga')).toBe('all');
  });
});

describe('external links', () => {
  it('builds the kokoto url without a pref for all or several prefectures', () => {
    const base = 'https://kokoto.pages.dev/plan/?start=2026-12-08&end=2026-12-14&kind=koyo';
    expect(kokotoUrl('2026-12-08', '2026-12-14', 'all')).toBe(base);
    expect(kokotoUrl('2026-12-08', '2026-12-14', ['kyoto', 'osaka'])).toBe(base);
  });
  it('adds the Japanese prefecture name only when exactly one is selected', () => {
    expect(kokotoUrl('2026-12-08', '2026-12-14', ['kyoto'])).toBe(
      'https://kokoto.pages.dev/plan/?start=2026-12-08&end=2026-12-14&kind=koyo&pref=%E4%BA%AC%E9%83%BD%E5%BA%9C',
    );
    expect(decodeURIComponent(kokotoUrl('2026-12-08', '2026-12-14', ['shiga']).split('pref=')[1])).toBe('滋賀県');
    expect(decodeURIComponent(kokotoUrl('2026-12-08', '2026-12-14', ['nara']).split('pref=')[1])).toBe('奈良県');
  });
  it('maps each prefecture to its tenki.jp page', () => {
    expect(tenkiUrl('shiga')).toBe('https://tenki.jp/kouyou/6/28/');
    expect(tenkiUrl('kyoto')).toBe('https://tenki.jp/kouyou/6/29/');
    expect(tenkiUrl('osaka')).toBe('https://tenki.jp/kouyou/6/30/');
    expect(tenkiUrl('hyogo')).toBe('https://tenki.jp/kouyou/6/31/');
    expect(tenkiUrl('nara')).toBe('https://tenki.jp/kouyou/6/32/');
  });
});

describe('labels', () => {
  it('formats month-day values without leading zeros', () => {
    expect(formatMonthDay('11-05')).toBe('11/5');
    expect(formatMonthDay('12-10')).toBe('12/10');
    expect(typicalPeakLabel(spot())).toBe('11/20–12/5');
  });
});
