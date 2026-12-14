import { daysLeftBelowZero } from "@/domain/money";

/** Days left before automatic deactivation, in words. */
export function daysLeftText(d: number | null) {
  if (d === null) return null;
  if (d <= 0) return "Deactivates today";
  return `${d} ${d === 1 ? "day" : "days"} left to top up`;
}

/** Days left to top up, for a BDM below zero; null otherwise. */
export function bdmDaysLeft(b: { belowZeroSince: string | null }): number | null {
  return daysLeftBelowZero(b.belowZeroSince, Date.now());
}
