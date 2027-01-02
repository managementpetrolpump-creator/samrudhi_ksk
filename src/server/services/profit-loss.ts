import DailyExpense from "@/server/models/DailyExpense";
import DailyRecord from "@/server/models/DailyRecord";
import FuelInventoryOpening from "@/server/models/FuelInventoryOpening";
import FuelPurchase from "@/server/models/FuelPurchase";
import FuelStockCount from "@/server/models/FuelStockCount";
import IndianOilTransaction from "@/server/models/IndianOilTransaction";
import SalaryRecord from "@/server/models/SalaryRecord";

type FuelType = "MS" | "HSD";
type ProfitLossStatus = "ready" | "setup_required" | "outside_coverage" | "inventory_incomplete";

interface InventoryIssue {
  fuelType: FuelType;
  dateKey: string;
  message: string;
  litres?: number;
}

interface InventoryState {
  litres: number;
  valuePaise: number;
  costOfSalesPaise: number;
  lossPaise: number;
  openingLitres: number | null;
  openingValuePaise: number | null;
  issues: InventoryIssue[];
}

function roundLitres(litres: number) {
  return Number(litres.toFixed(3));
}

function salaryDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date);
}

function periodMatch(from: string, to: string) {
  return { $gte: from, $lte: to };
}

function calculateFuelInventory(
  fuelType: FuelType,
  openingLitres: number,
  openingValuePaise: number,
  from: string,
  to: string,
  purchases: Array<{ dateKey: string; litres: number; totalCostPaise: number; createdAt?: Date }>,
  records: Array<{ dateKey: string; readings: Record<FuelType, { litresSold: number }> }>,
  stockCounts: Array<{ dateKey: string; physicalLitres: number; createdAt?: Date }>,
): InventoryState {
  const events: Array<{
    dateKey: string;
    order: number;
    createdAt: number;
    litres: number;
    valuePaise?: number;
    type: "purchase" | "sale" | "count";
  }> = [];

  for (const purchase of purchases) {
    events.push({
      dateKey: purchase.dateKey,
      order: 0,
      createdAt: purchase.createdAt?.getTime() ?? 0,
      litres: purchase.litres,
      valuePaise: purchase.totalCostPaise,
      type: "purchase",
    });
  }
  for (const record of records) {
    events.push({
      dateKey: record.dateKey,
      order: 1,
      createdAt: 0,
      litres: record.readings[fuelType]?.litresSold ?? 0,
      type: "sale",
    });
  }
  for (const count of stockCounts) {
    events.push({
      dateKey: count.dateKey,
      order: 2,
      createdAt: count.createdAt?.getTime() ?? 0,
      litres: count.physicalLitres,
      type: "count",
    });
  }
  events.sort((left, right) =>
    left.dateKey.localeCompare(right.dateKey)
    || left.order - right.order
    || left.createdAt - right.createdAt,
  );

  let litres = roundLitres(openingLitres);
  let valuePaise = openingValuePaise;
  let costOfSalesPaise = 0;
  let lossPaise = 0;
  let openingPeriodLitres: number | null = null;
  let openingPeriodValuePaise: number | null = null;
  const issues: InventoryIssue[] = [];

  for (const event of events) {
    if (event.dateKey > to) break;
    if (event.dateKey < from) {
      applyEvent(event, false);
      continue;
    }
    if (openingPeriodLitres === null) {
      openingPeriodLitres = litres;
      openingPeriodValuePaise = valuePaise;
    }
    applyEvent(event, true);
  }
  if (openingPeriodLitres === null && from >= to) {
    openingPeriodLitres = litres;
    openingPeriodValuePaise = valuePaise;
  } else if (openingPeriodLitres === null) {
    const lastEarlierEvent = [...events].reverse().find(event => event.dateKey < from);
    if (lastEarlierEvent) {
      openingPeriodLitres = litres;
      openingPeriodValuePaise = valuePaise;
    } else {
      openingPeriodLitres = roundLitres(openingLitres);
      openingPeriodValuePaise = openingValuePaise;
    }
  }

  return {
    litres,
    valuePaise,
    costOfSalesPaise,
    lossPaise,
    openingLitres: openingPeriodLitres,
    openingValuePaise: openingPeriodValuePaise,
    issues,
  };

  function applyEvent(
    event: (typeof events)[number],
    includeInPeriod: boolean,
  ) {
    if (event.type === "purchase") {
      litres = roundLitres(litres + event.litres);
      valuePaise += event.valuePaise ?? 0;
      return;
    }

    if (event.type === "sale") {
      if (event.litres <= 0) return;
      if (event.litres > litres + 0.0005) {
        issues.push({
          fuelType,
          dateKey: event.dateKey,
          litres: roundLitres(event.litres - litres),
          message: `${fuelType === "MS" ? "Petrol" : "Diesel"} sales exceed the inventory available in the recorded history.`,
        });
      }
      const soldLitres = Math.min(event.litres, litres);
      const cost = litres > 0
        ? Math.min(valuePaise, Math.round(soldLitres * valuePaise / litres))
        : 0;
      if (includeInPeriod) costOfSalesPaise += cost;
      litres = roundLitres(Math.max(0, litres - soldLitres));
      valuePaise = Math.max(0, valuePaise - cost);
      if (litres === 0) valuePaise = 0;
      return;
    }

    const physicalLitres = roundLitres(event.litres);
    const differenceLitres = roundLitres(physicalLitres - litres);
    if (differenceLitres < 0) {
      const loss = litres > 0
        ? Math.min(valuePaise, Math.round(Math.abs(differenceLitres) * valuePaise / litres))
        : 0;
      if (includeInPeriod) lossPaise += loss;
      valuePaise = Math.max(0, valuePaise - loss);
    } else if (differenceLitres > 0) {
      if (litres <= 0 || valuePaise <= 0) {
        issues.push({
          fuelType,
          dateKey: event.dateKey,
          litres: differenceLitres,
          message: "A positive stock-count adjustment has no known average cost.",
        });
      } else {
        valuePaise += Math.round(differenceLitres * valuePaise / litres);
      }
    }
    litres = physicalLitres;
    if (litres === 0) valuePaise = 0;
  }
}

export async function getProfitLossReport(from?: string | null, to?: string | null) {
  const opening = await FuelInventoryOpening.findOne({ key: "main" }).lean();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const periodTo = to ?? today;
  const periodFrom = from ?? opening?.dateKey ?? "0001-01-01";
  const period = periodMatch(periodFrom, periodTo);
  const expenseFilter = { dateKey: period, deletedAt: { $exists: false }, reversedAt: { $exists: false } };
  const salaryFilter = {
    paymentDate: {
      $gte: new Date(`${periodFrom}T00:00:00+05:30`),
      $lte: new Date(`${periodTo}T23:59:59+05:30`),
    },
  };

  const [periodRecords, periodPurchases, commissions, supplierPayments, expenses, salaryRecords, periodStockCounts] = await Promise.all([
    DailyRecord.find({ dateKey: period }).select("dateKey readings").sort({ dateKey: 1 }).lean(),
    FuelPurchase.find({ dateKey: period }).sort({ dateKey: 1, createdAt: 1 }).lean(),
    IndianOilTransaction.find({ dateKey: period, entryType: "commission", reversedAt: { $exists: false } }).sort({ dateKey: 1, createdAt: 1 }).lean(),
    IndianOilTransaction.find({ dateKey: period, entryType: "payment", reversedAt: { $exists: false } }).sort({ dateKey: 1, createdAt: 1 }).lean(),
    DailyExpense.find(expenseFilter).sort({ dateKey: 1, createdAt: 1 }).lean(),
    SalaryRecord.find(salaryFilter).sort({ paymentDate: 1, createdAt: 1 }).lean(),
    FuelStockCount.find({ dateKey: period }).sort({ dateKey: 1, createdAt: 1 }).lean(),
  ]);

  const openingDate = opening?.dateKey;
  const inventoryData = openingDate && periodTo >= openingDate
    ? await Promise.all([
      FuelPurchase.find({ dateKey: { $gte: openingDate, $lte: periodTo } }).sort({ dateKey: 1, createdAt: 1 }).lean(),
      DailyRecord.find({ dateKey: { $gte: openingDate, $lte: periodTo } }).select("dateKey readings").sort({ dateKey: 1 }).lean(),
      FuelStockCount.find({ dateKey: { $gte: openingDate, $lte: periodTo } }).sort({ dateKey: 1, createdAt: 1 }).lean(),
    ])
    : null;
  const inventoryPurchases = inventoryData?.[0] ?? [];
  const inventoryRecords = inventoryData?.[1] ?? [];
  const stockCounts = inventoryData?.[2] ?? [];

  const inventoryByFuel = opening && openingDate
    ? {
      MS: calculateFuelInventory(
        "MS",
        opening.msOpeningLitres,
        opening.msOpeningValuePaise,
        periodFrom,
        periodTo,
        inventoryPurchases.filter(purchase => purchase.fuelType === "MS"),
        inventoryRecords,
        stockCounts.filter(count => count.fuelType === "MS"),
      ),
      HSD: calculateFuelInventory(
        "HSD",
        opening.hsdOpeningLitres,
        opening.hsdOpeningValuePaise,
        periodFrom,
        periodTo,
        inventoryPurchases.filter(purchase => purchase.fuelType === "HSD"),
        inventoryRecords,
        stockCounts.filter(count => count.fuelType === "HSD"),
      ),
    }
    : null;

  const sales = {
    MS: {
      litres: periodRecords.reduce((sum, record) => sum + record.readings.MS.litresSold, 0),
      revenuePaise: periodRecords.reduce((sum, record) => sum + record.readings.MS.totalSalesPaise, 0),
      costOfSalesPaise: inventoryByFuel?.MS.costOfSalesPaise ?? null,
      openingStockLitres: inventoryByFuel?.MS.openingLitres ?? null,
      openingStockValuePaise: inventoryByFuel?.MS.openingValuePaise ?? null,
      closingStockLitres: inventoryByFuel?.MS.litres ?? null,
      closingStockValuePaise: inventoryByFuel?.MS.valuePaise ?? null,
    },
    HSD: {
      litres: periodRecords.reduce((sum, record) => sum + record.readings.HSD.litresSold, 0),
      revenuePaise: periodRecords.reduce((sum, record) => sum + record.readings.HSD.totalSalesPaise, 0),
      costOfSalesPaise: inventoryByFuel?.HSD.costOfSalesPaise ?? null,
      openingStockLitres: inventoryByFuel?.HSD.openingLitres ?? null,
      openingStockValuePaise: inventoryByFuel?.HSD.openingValuePaise ?? null,
      closingStockLitres: inventoryByFuel?.HSD.litres ?? null,
      closingStockValuePaise: inventoryByFuel?.HSD.valuePaise ?? null,
    },
  };
  const fuelRevenuePaise = sales.MS.revenuePaise + sales.HSD.revenuePaise;
  const commissionIncomePaise = commissions.reduce((sum, entry) => sum + entry.amountPaise, 0);
  const operatingExpenseRecords = expenses.filter(expense => expense.category !== "advance" && expense.category !== "staff_advance");
  const advanceRecords = expenses.filter(expense => expense.category === "advance" || expense.category === "staff_advance");
  const operatingExpensesPaise = operatingExpenseRecords.reduce((sum, expense) => sum + expense.amountPaise, 0);
  const advancesExcludedPaise = advanceRecords.reduce((sum, expense) => sum + expense.amountPaise, 0);
  const salaryPaidPaise = salaryRecords.reduce((sum, salary) => sum + salary.paidAmountPaise, 0);
  const inventoryIssues = inventoryByFuel
    ? [...inventoryByFuel.MS.issues, ...inventoryByFuel.HSD.issues]
    : [];
  const coverageStart = openingDate ? periodFrom >= openingDate : false;
  const status: ProfitLossStatus = !opening
    ? "setup_required"
    : !coverageStart || (openingDate !== undefined && periodTo < openingDate)
      ? "outside_coverage"
      : inventoryIssues.length > 0
        ? "inventory_incomplete"
        : "ready";
  const profitLossReady = status === "ready" && inventoryByFuel !== null;
  const fuelCostOfSalesPaise = profitLossReady
    ? inventoryByFuel.MS.costOfSalesPaise + inventoryByFuel.HSD.costOfSalesPaise
    : null;
  const inventoryLossPaise = profitLossReady
    ? inventoryByFuel.MS.lossPaise + inventoryByFuel.HSD.lossPaise
    : null;
  const netProfitPaise = profitLossReady && fuelCostOfSalesPaise !== null && inventoryLossPaise !== null
    ? fuelRevenuePaise + commissionIncomePaise - fuelCostOfSalesPaise - inventoryLossPaise - operatingExpensesPaise - salaryPaidPaise
    : null;
  const message = status === "setup_required"
    ? "Set the opening petrol and diesel stock quantity and value to calculate profit/loss."
    : status === "outside_coverage"
      ? `Inventory costing starts on ${openingDate ?? "the opening stock date"}. Set the report start date on or after that date.`
      : status === "inventory_incomplete"
        ? "Inventory history is incomplete. Correct the stock or purchase records before relying on profit/loss."
        : "Fuel cost uses moving weighted-average inventory. Deliveries are added before that date's sales; stock-count losses are shown separately.";

  return {
    status,
    message,
    method: "moving_weighted_average" as const,
    periodFrom,
    periodTo,
    openingInventory: opening ? {
      dateKey: opening.dateKey,
      msOpeningLitres: opening.msOpeningLitres,
      msOpeningValuePaise: opening.msOpeningValuePaise,
      hsdOpeningLitres: opening.hsdOpeningLitres,
      hsdOpeningValuePaise: opening.hsdOpeningValuePaise,
      note: opening.note,
    } : null,
    sales,
    fuelRevenuePaise,
    commissionIncomePaise,
    fuelCostOfSalesPaise,
    inventoryLossPaise,
    operatingExpensesPaise,
    advancesExcludedPaise,
    salaryPaidPaise,
    netProfitPaise,
    fuelPurchasesPaise: periodPurchases.reduce((sum, purchase) => sum + purchase.totalCostPaise, 0),
    supplierPaymentsPaise: supplierPayments.reduce((sum, payment) => sum + payment.amountPaise, 0),
    inventoryIssues,
    fuelPurchaseRecords: periodPurchases.map(purchase => ({
      _id: purchase._id.toString(),
      dateKey: purchase.dateKey,
      fuelType: purchase.fuelType,
      supplierName: purchase.supplierName,
      litres: purchase.litres,
      buyingPricePaise: purchase.buyingPricePaise,
      totalCostPaise: purchase.totalCostPaise,
      invoiceNumber: purchase.invoiceNumber,
      remarks: purchase.remarks,
    })),
    commissionRecords: commissions.map(entry => ({
      _id: entry._id.toString(),
      dateKey: entry.dateKey,
      amountPaise: entry.amountPaise,
      paymentMode: entry.paymentMode,
      referenceNumber: entry.referenceNumber,
      remarks: entry.remarks,
    })),
    supplierPaymentRecords: supplierPayments.map(entry => ({
      _id: entry._id.toString(),
      dateKey: entry.dateKey,
      amountPaise: entry.amountPaise,
      paymentMode: entry.paymentMode,
      referenceNumber: entry.referenceNumber,
      remarks: entry.remarks,
    })),
    salaryRecords: salaryRecords.map(salary => ({
      _id: salary._id.toString(),
      dateKey: salaryDateKey(salary.paymentDate),
      employeeName: salary.employeeName,
      month: salary.month,
      paidAmountPaise: salary.paidAmountPaise,
      paymentMethod: salary.paymentMethod,
      remarks: salary.remarks ?? "",
    })),
    operatingExpenseRecords: operatingExpenseRecords.map(expense => ({
      _id: expense._id.toString(),
      dateKey: expense.dateKey,
      category: expense.category,
      description: expense.description,
      amountPaise: expense.amountPaise,
      partyName: expense.partyName ?? "",
      employeeName: expense.employeeName ?? "",
      paymentMethod: expense.paymentMethod,
      referenceNumber: expense.referenceNumber ?? "",
      status: expense.status,
    })),
    advanceRecords: advanceRecords.map(expense => ({
      _id: expense._id.toString(),
      dateKey: expense.dateKey,
      category: expense.category,
      description: expense.description,
      amountPaise: expense.amountPaise,
      partyName: expense.partyName ?? "",
      employeeName: expense.employeeName ?? "",
      paymentMethod: expense.paymentMethod,
      referenceNumber: expense.referenceNumber ?? "",
      status: expense.status,
    })),
    stockCountRecords: periodStockCounts.map(count => ({
        _id: count._id.toString(),
        dateKey: count.dateKey,
        fuelType: count.fuelType,
        physicalLitres: count.physicalLitres,
        varianceLitres: count.varianceLitres,
        reason: count.reason,
      })),
    inventoryLossByFuel: inventoryByFuel ? {
      MS: inventoryByFuel.MS.lossPaise,
      HSD: inventoryByFuel.HSD.lossPaise,
    } : null,
  };
}
