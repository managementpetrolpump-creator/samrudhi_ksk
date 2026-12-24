import { z } from "zod";

export const reportSummarySchema = z.object({
  count: z.number().int().nonnegative(),
  totalFuelSales: z.number(),
  cashCollection: z.number(),
  onlineCollection: z.number(),
  cashDeposits: z.number(),
  onlineDeposits: z.number(),
  records: z.array(z.unknown()),
});

export type ReportSummary = z.infer<typeof reportSummarySchema>;
