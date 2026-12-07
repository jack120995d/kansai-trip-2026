import { z } from 'zod';
import type { DayPlan, Expense, TravelerId } from '@/types';

// 匯入資料的 schema 驗證：另一支手機匯出的檔案在合併前必須通過這裡

export const travelerIdSchema = z.enum(['me', 'wife', 'mom']);

export const expenseSchema = z.object({
  id: z.string().min(1),
  amount: z.number().finite().nonnegative(),
  currency: z.enum(['JPY', 'TWD']),
  category: z.enum(['food', 'transport', 'lodging', 'tickets', 'shopping', 'flight', 'other']),
  payer: travelerIdSchema,
  splitAmong: z.array(travelerIdSchema).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().optional(),
  dayId: z.string().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
  deleted: z.boolean().optional(),
  device: z.string().optional(),
});

const geoPointSchema = z.object({
  name: z.string(),
  nameJa: z.string().optional(),
  lat: z.number().finite(),
  lng: z.number().finite(),
  approx: z.boolean().optional(),
});

const itemSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    kind: z.enum(['flight', 'transport', 'sight', 'food', 'shopping', 'tour', 'hotel', 'rest', 'experience']),
    time: z.string().optional(),
    endTime: z.string().optional(),
    location: geoPointSchema.optional(),
  })
  .passthrough();

const daySchema = z
  .object({
    id: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    dayNumber: z.number(),
    title: z.string(),
    items: z.array(itemSchema),
  })
  .passthrough();

export const exportBundleSchema = z.object({
  app: z.literal('kansai-winter-trip'),
  schema: z.literal(1),
  exportedAt: z.number(),
  device: z.object({ id: z.string(), owner: travelerIdSchema }),
  expenses: z.array(expenseSchema),
  reminders: z.array(z.object({ id: z.string(), done: z.boolean() })).optional(),
  days: z.array(daySchema).optional(),
  daysUpdatedAt: z.number().optional(),
  itineraryRevision: z.number().int().optional(),
  variantByDay: z.record(z.string(), z.string()).optional(),
  legacyItinerary: z.object({ days: z.array(daySchema), variantByDay: z.record(z.string(), z.string()) }).optional(),
  previousItinerary: z.object({ days: z.array(daySchema), variantByDay: z.record(z.string(), z.string()) }).optional(),
});

/** 匯出檔格式（以領域型別描述；匯入時用上面的 schema 驗證） */
export interface ExportBundle {
  app: 'kansai-winter-trip';
  schema: 1;
  exportedAt: number;
  device: { id: string; owner: TravelerId };
  expenses: Expense[];
  reminders?: { id: string; done: boolean }[];
  days?: DayPlan[];
  daysUpdatedAt?: number;
  itineraryRevision?: number;
  variantByDay?: Record<string, string>;
  legacyItinerary?: { days: DayPlan[]; variantByDay: Record<string, string> };
  previousItinerary?: { days: DayPlan[]; variantByDay: Record<string, string> };
}
