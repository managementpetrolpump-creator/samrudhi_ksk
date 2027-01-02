import { z } from "zod";
import { dateKeySchema } from "@/lib/validation/date";

const openingFuelStockSchema = z.object({
  litres: z.number().nonnegative().max(1_000_000)
    .refine(value => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-6, "Use up to three decimal places for litres."),
  value: z.number().nonnegative().max(1_000_000_000),
}).superRefine((stock, context) => {
  if ((stock.litres === 0) !== (stock.value === 0)) {
    context.addIssue({
      code: "custom",
      path: ["value"],
      message: "Enter both a positive stock quantity and its value, or enter zero for both.",
    });
  }
});

export const fuelInventoryOpeningSchema = z.object({
  dateKey: dateKeySchema,
  MS: openingFuelStockSchema,
  HSD: openingFuelStockSchema,
  note: z.string().trim().min(1).max(500),
});

export const fuelInventoryOpeningResponseSchema = z.object({
  openingInventory: z.object({
    dateKey: dateKeySchema,
    msOpeningLitres: z.number().nonnegative(),
    msOpeningValuePaise: z.number().int().nonnegative(),
    hsdOpeningLitres: z.number().nonnegative(),
    hsdOpeningValuePaise: z.number().int().nonnegative(),
    note: z.string(),
  }).nullable(),
});

export type FuelInventoryOpeningInput = z.infer<typeof fuelInventoryOpeningSchema>;
