import { describe, expect, it } from 'vitest';
import {
  archiveRange,
  archiveUrl,
  archiveYears,
  averageArchive,
  buildWeatherRows,
  clothingAdvice,
  emptyCityWeather,
  forecastUrl,
  formatYears,
  inForecastWindow,
  parseArchive,
  parseForecast,
  resolveDayWeather,
  summarizeWeather,
  typicalCondition,
  wmoInfo,
  type ArchiveDay,
  type ForecastData,
  type TripWeather,
} from './weather';
import { DECEMBER_CLIMATE } from '@/data/climate';

describe('wmoInfo', () => {
  it('maps WMO codes to Chinese labels and icon keys', () => {
    expect(wmoInfo(0)).toEqual({ label: '晴朗', icon: 'sun' });
    expect(wmoInfo(2).icon).toBe('cloud-sun');
    expect(wmoInfo(3)).toEqual({ label: '陰天', icon: 'cloud' });
    expect(wmoInfo(45).icon).toBe('cloud-fog');
    expect(wmoInfo(53).icon).toBe('cloud-drizzle');
    expect(wmoInfo(61)).toEqual({ label: '小雨', icon: 'cloud-rain' });
    expect(wmoInfo(80).icon).toBe('cloud-rain');
    expect(wmoInfo(73).icon).toBe('cloud-snow');
    expect(wmoInfo(95).icon).toBe('cloud-lightning');
    expect(wmoInfo(99).icon).toBe('cloud-lightning');
  });

  it('falls back safely for unknown codes', () => {
    expect(wmoInfo(1234)).toEqual({ label: '天氣不明', icon: 'cloud' });
  });
});

describe('urls', () => {
  it('builds the forecast url with the agreed parameters', () => {
    const u = forecastUrl(35.0116, 135.7681);
    expect(u).toContain('https://api.open-meteo.com/v1/forecast?latitude=35.0116&longitude=135.7681');
    expect(u).toContain('daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max');
    expect(u).toContain('current=temperature_2m,weather_code');
    expect(u).toContain('timezone=Asia%2FTokyo');
    expect(u).toContain('forecast_days=16');
  });

  it('builds the archive url for one year', () => {
    const u = archiveUrl(34.6937, 135.5023, 2024, '12-08', '12-14');
    expect(u).toContain('https://archive-api.open-meteo.com/v1/archive?latitude=34.6937&longitude=135.5023');
    expect(u).toContain('start_date=2024-12-08&end_date=2024-12-14');
    expect(u).toContain('daily=temperature_2m_max,temperature_2m_min,precipitation_sum');
  });
});

describe('parseForecast', () => {
  const raw = {
    current: { time: '2026-10-15T12:45', temperature_2m: 23.2, weather_code: 0 },
    daily: {
      time: ['2026-10-15', '2026-10-16', '2026-10-17'],
      weather_code: [1, 61, null],
      temperature_2m_max: [23.6, 20.1, 19],
      temperature_2m_min: [14.1, 13.4, 12],
      precipitation_probability_max: [0, 70, 10],
    },
  };

  it('parses current and daily data and skips days with missing values', () => {
    const f = parseForecast(raw);
    expect(f).not.toBeNull();
    expect(f?.current).toEqual({ tempC: 23.2, code: 0, time: '2026-10-15T12:45' });
    expect(f?.days.map((d) => d.date)).toEqual(['2026-10-15', '2026-10-16']);
    expect(f?.days[1]).toEqual({ date: '2026-10-16', code: 61, highC: 20.1, lowC: 13.4, rainPct: 70 });
  });

  it('returns null for malformed responses', () => {
    expect(parseForecast(null)).toBeNull();
    expect(parseForecast({})).toBeNull();
    expect(parseForecast({ daily: { time: 'x' } })).toBeNull();
    expect(parseForecast({ error: true, reason: 'bad' })).toBeNull();
  });
});

describe('parseArchive', () => {
  it('keeps null entries as null instead of NaN', () => {
    const d = parseArchive({
      daily: {
        time: ['2025-12-08', '2025-12-09'],
        temperature_2m_max: [15.3, null],
        temperature_2m_min: [3.9, 1.5],
        precipitation_sum: [0.5, 0],
      },
    });
    expect(d).toEqual([
      { date: '2025-12-08', highC: 15.3, lowC: 3.9, precipMm: 0.5 },
      { date: '2025-12-09', highC: null, lowC: 1.5, precipMm: 0 },
    ]);
  });

  it('returns null when fields are missing', () => {
    expect(parseArchive({ daily: { time: ['2025-12-08'] } })).toBeNull();
    expect(parseArchive(undefined)).toBeNull();
  });
});

describe('averageArchive', () => {
  const y = (year: number, rows: [string, number | null, number | null, number | null][]): ArchiveDay[] =>
    rows.map(([md, h, l, p]) => ({ date: `${year}-${md}`, highC: h, lowC: l, precipMm: p }));

  const years = [
    y(2023, [['12-08', 13, 1, 0], ['12-09', 17, 4, 4.3]]),
    y(2024, [['12-08', 11, 5, 0.9], ['12-09', 11, 3, 0]]),
    y(2025, [['12-08', 15, 4, 1], ['12-09', 11, 2, 12]]),
  ];

  it('averages high and low temperature across years for the same month-day', () => {
    const avg = averageArchive(years);
    expect(avg['12-08'].highC).toBeCloseTo((13 + 11 + 15) / 3, 5);
    expect(avg['12-08'].lowC).toBeCloseTo((1 + 5 + 4) / 3, 5);
    expect(avg['12-08'].samples).toBe(3);
    expect(avg['12-09'].highC).toBeCloseTo((17 + 11 + 11) / 3, 5);
  });

  it('counts a rainy day when precipitation is at least 1mm', () => {
    const avg = averageArchive(years);
    // 12-08：0、0.9、1 → 只有 1mm 那天算雨天
    expect(avg['12-08'].rainyRatio).toBeCloseTo(1 / 3, 5);
    // 12-09：4.3、0、12 → 兩天
    expect(avg['12-09'].rainyRatio).toBeCloseTo(2 / 3, 5);
  });

  it('ignores years with missing values and tolerates missing precipitation', () => {
    const avg = averageArchive([
      y(2023, [['12-10', 10, 2, null]]),
      y(2024, [['12-10', null, null, 5]]),
      y(2025, [['12-10', 14, 4, 0]]),
    ]);
    expect(avg['12-10'].highC).toBeCloseTo(12, 5);
    expect(avg['12-10'].lowC).toBeCloseTo(3, 5);
    expect(avg['12-10'].samples).toBe(2);
    // 降雨資料只有 2024(5mm) 與 2025(0mm)
    expect(avg['12-10'].rainyRatio).toBeCloseTo(0.5, 5);
  });

  it('drops a day entirely when no year has temperatures', () => {
    expect(averageArchive([y(2023, [['12-11', null, null, 1]])])['12-11']).toBeUndefined();
    expect(averageArchive([])).toEqual({});
  });

  it('derives the three previous years and the month-day range from the trip', () => {
    expect(archiveYears(2026)).toEqual([2023, 2024, 2025]);
    expect(archiveRange(['2026-12-10', '2026-12-08', '2026-12-14'])).toEqual({ startMd: '12-08', endMd: '12-14' });
    expect(archiveRange([])).toBeNull();
    expect(formatYears([2023, 2024, 2025])).toBe('2023–2025');
    expect(formatYears([2023, 2025])).toBe('2023、2025');
    expect(formatYears([2024])).toBe('2024');
  });
});

describe('inForecastWindow', () => {
  it('covers today through today+15 only', () => {
    expect(inForecastWindow('2026-10-15', '2026-10-15')).toBe(true);
    expect(inForecastWindow('2026-10-30', '2026-10-15')).toBe(true);
    expect(inForecastWindow('2026-10-31', '2026-10-15')).toBe(false);
    expect(inForecastWindow('2026-10-14', '2026-10-15')).toBe(false);
    expect(inForecastWindow('2026-12-08', '2026-10-15')).toBe(false);
    expect(inForecastWindow('2026-12-08', '2026-11-23')).toBe(true);
  });
});

describe('clothingAdvice', () => {
  it('suggests heavy layers when the low is 3C or below', () => {
    expect(clothingAdvice(3, 8)).toBe('發熱衣＋羽絨外套＋手套');
    expect(clothingAdvice(1, 8)).toBe('發熱衣＋羽絨外套＋手套');
    expect(clothingAdvice(-1, 5)).toContain('厚羽絨外套');
  });

  it('scales down as it gets warmer', () => {
    expect(clothingAdvice(5, 11)).toBe('發熱衣＋保暖外套，早晚加圍巾');
    expect(clothingAdvice(10, 15)).toBe('長袖衣物＋薄外套');
    expect(clothingAdvice(15, 20)).toContain('輕便長袖');
  });

  it('adds notes for big daily swings and rain', () => {
    expect(clothingAdvice(3, 14)).toBe('發熱衣＋羽絨外套＋手套；溫差大，洋蔥式穿搭');
    expect(clothingAdvice(8, 12, 50)).toBe('長袖衣物＋薄外套；帶折疊傘');
    expect(clothingAdvice(8, 12, 49)).toBe('長袖衣物＋薄外套');
  });
});

describe('typicalCondition', () => {
  it('describes the rain tendency when there is no weather code', () => {
    expect(typicalCondition(0).icon).toBe('cloud-sun');
    expect(typicalCondition(24).label).toBe('多半不下雨');
    expect(typicalCondition(25).label).toBe('晴雨不定');
    expect(typicalCondition(50).icon).toBe('cloud-rain');
    expect(typicalCondition(null).label).toBe('天氣不定');
  });
});

describe('resolveDayWeather: forecast > archive > normal', () => {
  const forecast: ForecastData = {
    current: null,
    days: [{ date: '2026-12-08', code: 63, highC: 9.6, lowC: 2.4, rainPct: 80 }],
  };
  // 12-08 有兩年資料（14/4 無雨、10/2 下雨 3mm），12-09 只有 2023 一年
  const archive = averageArchive([
    [
      { date: '2023-12-08', highC: 14, lowC: 4, precipMm: 0 },
      { date: '2023-12-09', highC: 12, lowC: 6, precipMm: 0 },
    ],
    [{ date: '2024-12-08', highC: 10, lowC: 2, precipMm: 3 }],
  ]);

  it('uses the forecast when it covers the date', () => {
    const w = resolveDayWeather({ date: '2026-12-08', city: 'kyoto', forecast, archive });
    expect(w?.source).toBe('forecast');
    expect(w?.highC).toBe(10);
    expect(w?.lowC).toBe(2);
    expect(w?.label).toBe('下雨');
    expect(w?.icon).toBe('cloud-rain');
    expect(w?.rain).toEqual({ kind: 'chance', pct: 80 });
    expect(w?.advice).toBe('發熱衣＋羽絨外套＋手套；帶折疊傘');
  });

  it('falls back to the past-years average when the forecast misses the date', () => {
    const w = resolveDayWeather({ date: '2026-12-09', city: 'kyoto', forecast, archive });
    expect(w?.source).toBe('archive');
    expect(w?.highC).toBe(12);
    expect(w?.lowC).toBe(6);
    expect(w?.rain).toEqual({ kind: 'ratio', pct: 0 });
  });

  it('uses average temps and rain ratio of every available year', () => {
    const w = resolveDayWeather({ date: '2026-12-08', city: 'kyoto', forecast: null, archive });
    expect(w?.source).toBe('archive');
    expect(w?.highC).toBe(12); // (14+10)/2
    expect(w?.lowC).toBe(3); // (4+2)/2
    expect(w?.rain).toEqual({ kind: 'ratio', pct: 50 });
  });

  it('uses the built-in December climate when nothing was fetched', () => {
    const n = DECEMBER_CLIMATE.kyoto!;
    const w = resolveDayWeather({ date: '2026-12-10', city: 'kyoto', forecast: null, archive: null });
    expect(w?.source).toBe('normal');
    expect(w?.highC).toBe(n.highC);
    expect(w?.lowC).toBe(n.lowC);
    expect(w?.rain).toEqual({ kind: 'approx', pct: n.rainChancePct });
  });

  it('does not use the archive for a date it has no data for', () => {
    const w = resolveDayWeather({ date: '2026-12-12', city: 'nara', forecast: null, archive });
    expect(w?.source).toBe('normal');
  });
});

describe('buildWeatherRows and summarizeWeather', () => {
  const forecast: ForecastData = {
    current: null,
    days: [{ date: '2026-12-08', code: 0, highC: 12, lowC: 4, rainPct: 10 }],
  };
  const data: TripWeather = {
    kyoto: { ...emptyCityWeather(), forecast, forecastAt: 2000, forecastFromCache: true },
    nara: {
      ...emptyCityWeather(),
      archive: averageArchive([[{ date: '2024-12-12', highC: 11, lowC: 3, precipMm: 0 }]]),
      archiveAt: 1000,
      archiveYears: [2023, 2025],
    },
  };
  const rows = buildWeatherRows(
    [
      { date: '2026-12-08', city: 'kyoto' },
      { date: '2026-12-12', city: 'nara' },
      { date: '2026-12-13', city: 'kobe' },
    ],
    data,
  );

  it('picks a source per row', () => {
    expect(rows.map((r) => r.weather?.source)).toEqual(['forecast', 'archive', 'normal']);
  });

  it('reports only the sources actually used, with stale flag and years', () => {
    const meta = summarizeWeather(rows, data);
    expect(meta).toMatchObject({
      usedForecast: true,
      usedArchive: true,
      usedNormal: true,
      forecastAt: 2000,
      archiveAt: 1000,
      stale: true,
      archiveYears: [2023, 2025],
    });
  });

  it('is not stale when only fresh data was used', () => {
    const fresh: TripWeather = { kyoto: { ...emptyCityWeather(), forecast, forecastAt: 5, forecastFromCache: false } };
    const r = buildWeatherRows([{ date: '2026-12-08', city: 'kyoto' }], fresh);
    expect(summarizeWeather(r, fresh).stale).toBe(false);
  });
});
