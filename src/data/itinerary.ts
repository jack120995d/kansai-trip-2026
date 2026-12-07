import type { DayPlan } from '@/types';
import { FINAL_DAYS_12 } from './finalDays12';
import { FINAL_DAYS_34 } from './finalDays34';
import { FINAL_DAYS_56 } from './finalDays56';

export const SEED_DAYS: DayPlan[] = [...FINAL_DAYS_12, ...FINAL_DAYS_34, ...FINAL_DAYS_56];
