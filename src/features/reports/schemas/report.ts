import { z } from "zod";

const reportRecordSchema = z.object({
  dateKey: z.string(),
  readings: z.object({
    MS: z.object({ litresSold: z.number(), sellingPrice: z.number(), totalSalesPaise: z.number() }),
    HSD: z.object({ litresSold: z.number(), sellingPrice: z.number(), totalSalesPaise: z.number() }),
  }),
  totalFuelSalesPaise: z.number(),
  cashCollectionPaise: z.number(),
  onlineCollectionPaise: z.number(),
  closingCounterCashPaise: z.number(),
  bankDepositPaise: z.number(),
  counterAfterDepositPaise: z.number(),
});

export const reportSummarySchema = z.object({
  count: z.number().int().nonnegative(),
  totalFuelSales: z.number(),
  cashCollection: z.number(),
  onlineCollection: z.number(),
  cashDeposits: z.number(),
  onlineDeposits: z.number(),
  records: z.array(reportRecordSchema),
});

export type ReportSummary = z.infer<typeof reportSummarySchema>;
