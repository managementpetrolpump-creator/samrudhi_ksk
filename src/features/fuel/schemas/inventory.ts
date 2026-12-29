import { z } from "zod";
import { dateKeySchema } from "@/lib/validation/date";

export const fuelTypeSchema = z.enum(["MS", "HSD"]);
export type FuelType = z.infer<typeof fuelTypeSchema>;

export const fuelPurchaseSchema = z.object({
  fuelType: fuelTypeSchema,
  dateKey: dateKeySchema,
  supplierName: z.string().trim().min(1).max(150),
  litres: z.number().positive().max(1_000_000),
  buyingPrice: z.number().positive().max(1_000_000),
  invoiceNumber: z.string().trim().max(100).optional(),
  remarks: z.string().trim().max(500).optional(),
});

export const fuelStockCountSchema = z.object({
  fuelType: fuelTypeSchema,
  dateKey: dateKeySchema,
  physicalLitres: z.number().nonnegative().max(1_000_000),
  reason: z.string().trim().min(1).max(500),
});

export type FuelPurchaseInput = z.infer<typeof fuelPurchaseSchema>;
export type FuelStockCountInput = z.infer<typeof fuelStockCountSchema>;
