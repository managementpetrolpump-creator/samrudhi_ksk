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
  salaryPaidPaise: z.number(),
  salaryCashPaise: z.number(),
  salaryOnlinePaise: z.number(),
  counterAfterSalaryPaise: z.number(),
});

const expenseRecordSchema = z.object({
  _id: z.string(),
  dateKey: z.string(),
  category: z.string(),
  description: z.string(),
  amountPaise: z.number(),
  partyName: z.string().optional(),
  employeeName: z.string().optional(),
  paymentMethod: z.string(),
  referenceNumber: z.string().optional(),
  status: z.string(),
});

const partyPaymentRecordSchema = z.object({
  _id: z.string(),
  partyName: z.string(),
  amountPaise: z.number(),
  paymentDate: z.string(),
  method: z.string(),
  referenceNumber: z.string().optional(),
  remarks: z.string().optional(),
});

const partyAdvanceRecordSchema = z.object({
  _id: z.string(),
  partyName: z.string(),
  amountPaise: z.number(),
  usedPaise: z.number(),
  remainingPaise: z.number(),
  paymentDate: z.string(),
  method: z.string(),
  referenceNumber: z.string().optional(),
  status: z.string(),
});

const partyBalanceSchema = z.object({
  _id: z.string(),
  name: z.string(),
  totalCreditPaise: z.number(),
  paidPaise: z.number(),
  outstandingPaise: z.number(),
  advancePaise: z.number(),
  status: z.string(),
});

export const reportSummarySchema = z.object({
  count: z.number().int().nonnegative(),
  totalFuelSales: z.number(),
  cashCollection: z.number(),
  onlineCollection: z.number(),
  cashDeposits: z.number(),
  onlineDeposits: z.number(),
  salaryPaid: z.number(),
  salaryCashPaid: z.number(),
  salaryOnlinePaid: z.number(),
  dailyExpenses: z.number().optional(),
  monthlyExpenses: z.number().optional(),
  partyOutstanding: z.number().optional(),
  partyPayments: z.number().optional(),
  partyAdvances: z.number().optional(),
  pendingPartyPayments: z.number().optional(),
  settledTransactions: z.number().optional(),
  records: z.array(reportRecordSchema),
  expenseRecords: z.array(expenseRecordSchema),
  partyPaymentRecords: z.array(partyPaymentRecordSchema),
  partyAdvanceRecords: z.array(partyAdvanceRecordSchema),
  partyBalances: z.array(partyBalanceSchema),
});

export type ReportSummary = z.infer<typeof reportSummarySchema>;
