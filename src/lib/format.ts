import { getAppTimezone } from "@/lib/env";

export function money(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 2
  }).format(value || 0);
}

export function localDateKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: getAppTimezone(),
    year: "numeric", month: "2-digit", day: "2-digit"
  }).format(date);
}
