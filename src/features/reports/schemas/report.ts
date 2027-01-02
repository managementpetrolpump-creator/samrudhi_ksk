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

const fuelProfitLineSchema = z.object({
  litres: z.number().nonnegative(),
  revenuePaise: z.number().int().nonnegative(),
  costOfSalesPaise: z.number().int().nonnegative().nullable(),
  openingStockLitres: z.number().nonnegative().nullable(),
  openingStockValuePaise: z.number().int().nonnegative().nullable(),
  closingStockLitres: z.number().nonnegative().nullable(),
  closingStockValuePaise: z.number().int().nonnegative().nullable(),
});

const inventoryOpeningReportSchema = z.object({
  dateKey: z.string(),
  msOpeningLitres: z.number().nonnegative(),
  msOpeningValuePaise: z.number().int().nonnegative(),
  hsdOpeningLitres: z.number().nonnegative(),
  hsdOpeningValuePaise: z.number().int().nonnegative(),
  note: z.string(),
});

const fuelPurchaseReportSchema = z.object({
  _id: z.string(),
  dateKey: z.string(),
  fuelType: z.enum(["MS", "HSD"]),
  supplierName: z.string(),
  litres: z.number().nonnegative(),
  buyingPricePaise: z.number().int().nonnegative(),
  totalCostPaise: z.number().int().nonnegative(),
  invoiceNumber: z.string(),
  remarks: z.string(),
});

const indianOilReportSchema = z.object({
  _id: z.string(),
  dateKey: z.string(),
  amountPaise: z.number().int().nonnegative(),
  paymentMode: z.string(),
  referenceNumber: z.string(),
  remarks: z.string(),
});

const salaryReportSchema = z.object({
  _id: z.string(),
  dateKey: z.string(),
  employeeName: z.string(),
  month: z.string(),
  paidAmountPaise: z.number().int().nonnegative(),
  paymentMethod: z.string(),
  remarks: z.string(),
});

const stockCountReportSchema = z.object({
  _id: z.string(),
  dateKey: z.string(),
  fuelType: z.enum(["MS", "HSD"]),
  physicalLitres: z.number().nonnegative(),
  varianceLitres: z.number(),
  reason: z.string(),
});

export const profitLossReportSchema = z.object({
  status: z.enum(["ready", "setup_required", "outside_coverage", "inventory_incomplete"]),
  message: z.string(),
  method: z.literal("moving_weighted_average"),
  periodFrom: z.string(),
  periodTo: z.string(),
  openingInventory: inventoryOpeningReportSchema.nullable(),
  sales: z.object({
    MS: fuelProfitLineSchema,
    HSD: fuelProfitLineSchema,
  }),
  fuelRevenuePaise: z.number().int().nonnegative(),
  commissionIncomePaise: z.number().int().nonnegative(),
  fuelCostOfSalesPaise: z.number().int().nonnegative().nullable(),
  inventoryLossPaise: z.number().int().nonnegative().nullable(),
  operatingExpensesPaise: z.number().int().nonnegative(),
  advancesExcludedPaise: z.number().int().nonnegative(),
  salaryPaidPaise: z.number().int().nonnegative(),
  netProfitPaise: z.number().int().nullable(),
  fuelPurchasesPaise: z.number().int().nonnegative(),
  supplierPaymentsPaise: z.number().int().nonnegative(),
  inventoryIssues: z.array(z.object({
    fuelType: z.enum(["MS", "HSD"]),
    dateKey: z.string(),
    message: z.string(),
    litres: z.number().nonnegative().optional(),
  })),
  fuelPurchaseRecords: z.array(fuelPurchaseReportSchema),
  commissionRecords: z.array(indianOilReportSchema),
  supplierPaymentRecords: z.array(indianOilReportSchema),
  salaryRecords: z.array(salaryReportSchema),
  operatingExpenseRecords: z.array(expenseRecordSchema),
  advanceRecords: z.array(expenseRecordSchema),
  stockCountRecords: z.array(stockCountReportSchema),
  inventoryLossByFuel: z.object({
    MS: z.number().int().nonnegative(),
    HSD: z.number().int().nonnegative(),
  }).nullable(),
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
  profitLoss: profitLossReportSchema,
});

export type ReportSummary = z.infer<typeof reportSummarySchema>;
