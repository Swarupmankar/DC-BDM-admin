import type { Decimal, PeriodNow, Settlement, SettleEvery } from "@/api/types";
import { dayOf, firstDayOf, lastDayOf, periodOf, runDayOf, type Period } from "@/domain/money";

/**
 * Weekly settlement (preview). The backend may not send the schedule yet:
 * a BDM without `settleEvery` is monthly, and a settlement row without
 * `periodStart` / `periodEnd` is a whole month.
 */
export function everyOf(x: { settleEvery?: SettleEvery } | null | undefined): SettleEvery {
  return x?.settleEvery ?? "MONTH";
}

export function settlementPeriod(s: Pick<Settlement, "month" | "periodStart" | "periodEnd">): Period {
  return s.periodStart && s.periodEnd ? { start: s.periodStart, end: s.periodEnd } : { start: firstDayOf(s.month), end: lastDayOf(s.month) };
}

/**
 * The period a BDM is earning in now, the day it settles and its figures so
 * far. Figures are null for a weekly BDM when the backend hasn't sent
 * `thisPeriod`: callers then show the month instead.
 */
export function periodNow(x: {
  settleEvery?: SettleEvery;
  thisPeriod?: PeriodNow;
  thisMonth: { netRevenue: Decimal; shareSoFar: Decimal };
}): { every: SettleEvery; period: Period; runDay: string; figures: { netRevenue: Decimal; shareSoFar: Decimal } | null } {
  const every = everyOf(x);
  const period = x.thisPeriod ? { start: x.thisPeriod.start, end: x.thisPeriod.end } : periodOf(every, dayOf(Date.now()));
  return { every, period, runDay: runDayOf(period), figures: x.thisPeriod ?? (every === "MONTH" ? x.thisMonth : null) };
}
