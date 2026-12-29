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
  dipCm: z.number().nonnegative().max(1_000),
  reason: z.string().trim().min(1).max(500),
});

export const fuelTankCalibrationSchema = z.object({
  fuelType: fuelTypeSchema,
  points: z.array(z.object({
    dipCm: z.number().nonnegative().max(1_000),
    litres: z.number().nonnegative().max(1_000_000),
  })).min(3).max(2_001).superRefine((points, context) => {
    if (points[0].dipCm !== 0 || points[0].litres !== 0) {
      context.addIssue({
        code: "custom",
        message: "The first calibration point must be 0 cm = 0 litres.",
      });
    }
    points.forEach((point, index) => {
      if (index > 0 && (
        point.dipCm <= points[index - 1].dipCm ||
        point.litres < points[index - 1].litres
      )) {
        context.addIssue({
          code: "custom",
          path: [index],
          message: "Dip values must increase and litre values must not decrease at every point.",
        });
      }
    });
  }),
});

export type FuelPurchaseInput = z.infer<typeof fuelPurchaseSchema>;
export type FuelStockCountInput = z.infer<typeof fuelStockCountSchema>;
export type FuelTankCalibrationInput = z.infer<typeof fuelTankCalibrationSchema>;
