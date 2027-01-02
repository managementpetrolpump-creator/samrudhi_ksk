export interface FuelInput {
  opening: number;
  closing: number;
  price: number;
}

export interface DipCalibrationPoint {
  dipCm: number;
  litres: number;
}

const IOCL_20KL_DIAMETER_CM = 210;
const IOCL_20KL_RADIUS_CM = IOCL_20KL_DIAMETER_CM / 2;
const IOCL_20KL_DEADWOOD_LITRES = 18;
const IOCL_20KL_FULL_VOLUME_LITRES = 21_628.93;
// Derive effective length from the chart's full-dip row to preserve its listed capacity.
const IOCL_20KL_EFFECTIVE_LENGTH_CM =
  (IOCL_20KL_FULL_VOLUME_LITRES + IOCL_20KL_DEADWOOD_LITRES) * 1_000
  / (Math.PI * IOCL_20KL_RADIUS_CM ** 2);

export const IOCL_20KL_TANK_CHART: DipCalibrationPoint[] = Array.from(
  { length: IOCL_20KL_DIAMETER_CM + 1 },
  (_, dipCm) => {
    if (dipCm === 0) return { dipCm, litres: 0 };
    const radius = IOCL_20KL_RADIUS_CM;
    const segmentArea = radius ** 2 * Math.acos((radius - dipCm) / radius)
      - (radius - dipCm) * Math.sqrt(2 * radius * dipCm - dipCm ** 2);
    const litres = segmentArea * IOCL_20KL_EFFECTIVE_LENGTH_CM / 1_000
      - IOCL_20KL_DEADWOOD_LITRES * dipCm / IOCL_20KL_DIAMETER_CM;
    return { dipCm, litres: Number(litres.toFixed(2)) };
  },
);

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

export function resolveCurrentCounterBalancePaise(
  todayClosingPaise: number | null | undefined,
  latestClosingPaise: number | null | undefined,
  initialCounterCashPaise: number | null | undefined,
) {
  return todayClosingPaise ?? latestClosingPaise ?? initialCounterCashPaise ?? 0;
}
