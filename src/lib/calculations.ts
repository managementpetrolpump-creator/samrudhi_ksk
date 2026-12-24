export interface FuelInput {
  opening: number;
  closing: number;
  price: number;
}

export function calculateFuel(input: FuelInput) {
  if (![input.opening, input.closing, input.price].every(Number.isFinite)) {
    throw new Error("Fuel readings and price must be valid numbers.");
  }
  if (input.closing < input.opening) throw new Error("Closing reading cannot be below opening reading.");
  if (input.price <= 0) throw new Error("Selling price must be greater than zero.");
  const litresSold = Number((input.closing - input.opening).toFixed(3));
  const totalSalesPaise = Math.round(litresSold * input.price * 100);
  return { litresSold, totalSalesPaise, totalSales: totalSalesPaise / 100 };
}

export function calculateClosingCash(opening: number, cashCollection: number, cashDeposits: number) {
  const closing = opening + cashCollection - cashDeposits;
  if (closing < 0) throw new Error("Cash deposits exceed available counter cash.");
  return Number(closing.toFixed(2));
}
