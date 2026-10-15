import type { CityId } from '@/types';

// 12 月上中旬氣候概略值（°C／降雨機率），只在即時天氣與往年資料都取不到時使用。
// 依日本氣象廳平年值概略整理，畫面上會標示「概略值」。
export interface ClimateNormal {
  highC: number;
  lowC: number;
  rainChancePct: number;
  sunset: string;
}

export const DECEMBER_CLIMATE: Partial<Record<CityId, ClimateNormal>> = {
  kyoto: { highC: 12, lowC: 3, rainChancePct: 30, sunset: '16:45' },
  uji: { highC: 12, lowC: 3, rainChancePct: 30, sunset: '16:45' },
  nara: { highC: 11, lowC: 2, rainChancePct: 30, sunset: '16:45' },
  osaka: { highC: 13, lowC: 5, rainChancePct: 30, sunset: '16:50' },
  kobe: { highC: 12, lowC: 5, rainChancePct: 30, sunset: '16:52' },
  amanohashidate: { highC: 10, lowC: 3, rainChancePct: 55, sunset: '16:45' },
  kix: { highC: 13, lowC: 6, rainChancePct: 30, sunset: '16:52' },
};
