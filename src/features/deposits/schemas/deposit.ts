import { z } from "zod";
import { dateKeySchema } from "@/lib/validation/date";

export const depositSchema = z.object({
  dateKey: dateKeySchema,
  depositDate: dateKeySchema,
  amount: z.number().positive(),
  source: z.enum(["cash", "online"]),
  bankName: z.string().trim().min(1).max(100),
  referenceNumber: z.string().max(100).optional(),
  remarks: z.string().max(500).optional(),
});

export type DepositInput = z.infer<typeof depositSchema>;
