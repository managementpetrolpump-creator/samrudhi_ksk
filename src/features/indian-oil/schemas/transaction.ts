import { z } from "zod";
import { dateKeySchema } from "@/lib/validation/date";

export const indianOilEntryTypeSchema = z.enum(["payment", "commission", "log_charge", "emi"]);
export const indianOilPaymentModeSchema = z.enum(["NEFT", "RTGS", "Bank Transfer", "UPI", "Other"]);

export const indianOilTransactionSchema = z.object({
  entryType: indianOilEntryTypeSchema,
  dateKey: dateKeySchema,
  amount: z.number().positive(),
  paymentMode: indianOilPaymentModeSchema,
  referenceNumber: z.string().trim().max(100).optional(),
  remarks: z.string().trim().max(500).optional(),
});

export const indianOilTransactionEditSchema = indianOilTransactionSchema.omit({ entryType: true }).extend({
  reason: z.string().trim().min(1).max(500),
});

export const indianOilMonthKeySchema = z.string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .refine(value => {
    const [year, month] = value.split("-").map(Number);
    return year >= 1000 && year <= 9999 && month >= 1 && month <= 12;
  }, "Enter a valid calendar month.");

export type IndianOilEntryType = z.infer<typeof indianOilEntryTypeSchema>;
export type IndianOilPaymentMode = z.infer<typeof indianOilPaymentModeSchema>;
export type IndianOilTransactionInput = z.infer<typeof indianOilTransactionSchema>;
export type IndianOilTransactionEditInput = z.infer<typeof indianOilTransactionEditSchema>;

export type IndianOilSummary = {
  todayPaymentPaise: number;
  monthPaymentPaise: number;
  totalPaymentPaise: number;
  monthCommissionPaise: number;
  totalCommissionPaise: number;
  monthLogChargePaise: number;
  totalLogChargePaise: number;
  monthEmiPaise: number;
  totalEmiPaise: number;
};
