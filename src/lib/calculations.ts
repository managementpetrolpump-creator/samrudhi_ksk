export interface FuelInput {
  opening: number;
  closing: number;
  price: number;
}

export interface DipCalibrationPoint {
  dipCm: number;
  litres: number;
}

export function calculateLitresFromDip(points: DipCalibrationPoint[], dipCm: number) {
  if (!Number.isFinite(dipCm) || dipCm < 0) {
    throw new Error("Dip measurement must be a valid non-negative number.");
  }
  if (
    points.length < 3 ||
    points[0].dipCm !== 0 ||
    points[0].litres !== 0 ||
    points.some((point, index) =>
      !Number.isFinite(point.dipCm) ||
      !Number.isFinite(point.litres) ||
      point.dipCm < 0 ||
      point.litres < 0 ||
      (index > 0 && (
        point.dipCm <= points[index - 1].dipCm ||
        point.litres < points[index - 1].litres
      )),
    )
  ) {
    throw new Error("A valid tank dip chart is required to calculate stock.");
  }

  const lastPoint = points[points.length - 1];
  if (dipCm > lastPoint.dipCm) {
    throw new Error(`Dip measurement exceeds the calibrated tank depth of ${lastPoint.dipCm} cm.`);
  }
  const upperIndex = points.findIndex(point => point.dipCm >= dipCm);
  if (upperIndex === 0) return 0;
  const lower = points[upperIndex - 1];
  const upper = points[upperIndex];
  const fraction = (dipCm - lower.dipCm) / (upper.dipCm - lower.dipCm);
  return Number((lower.litres + fraction * (upper.litres - lower.litres)).toFixed(3));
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
