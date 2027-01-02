import { z } from "zod";
import { dateKeySchema } from "@/lib/validation/date";

export const pumpAccountOpeningBalanceSchema = z.object({
  dateKey: dateKeySchema,
  amount: z.number().nonnegative().max(1_000_000_000),
  note: z.string().trim().min(1).max(500),
});

export const pumpAccountMoneyInSchema = z.object({
  dateKey: dateKeySchema,
  amount: z.number().positive().max(1_000_000_000),
  note: z.string().trim().min(1).max(500),
});

export type PumpAccountOpeningBalanceInput = z.infer<typeof pumpAccountOpeningBalanceSchema>;
export type PumpAccountMoneyInInput = z.infer<typeof pumpAccountMoneyInSchema>;
