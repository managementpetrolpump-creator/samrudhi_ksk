import { z } from "zod";
import { dateKeySchema } from "@/lib/validation/date";

export const dailyEntrySchema = z.object({
  dateKey: dateKeySchema,
  dispenser1: z.object({
    MS: z.object({ closing: z.number().nonnegative(), sellingPrice: z.number().positive() }),
    HSD: z.object({ closing: z.number().nonnegative(), sellingPrice: z.number().positive() }),
  }),
  dispenser2: z.object({
    MS: z.object({ closing: z.number().nonnegative(), sellingPrice: z.number().positive() }),
    HSD: z.object({ closing: z.number().nonnegative(), sellingPrice: z.number().positive() }),
  }),
  cashCollection: z.number().nonnegative(),
  onlineCollection: z.number().nonnegative(),
  openingCounterCash: z.number().nonnegative(),
  remarks: z.string().max(1000).optional(),
});

export type DailyEntryInput = z.infer<typeof dailyEntrySchema>;
