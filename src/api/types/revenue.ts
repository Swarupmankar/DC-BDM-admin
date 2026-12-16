import type { Day, Decimal, IsoTime, Month, SettleEvery } from "./common";

/** §10 revenue month. `netRevenue` is positive when clients lost. */
export interface RevenueMonth {
  month: Month;
  clientsWins: Decimal;
  clientsLosses: Decimal;
  clientsPnl: Decimal;
  swap: Decimal;
  commission: Decimal;
  netRevenue: Decimal;
  percent: Decimal | null;
  /** Null when no % was in force. */
  share: Decimal | null;
  settled: boolean;
  /** Shown separately; not taken off the share. */
  ibCommissionPaid: Decimal;
  ibCommissionByIb: { ibUserId: number; amount: Decimal; trades: number }[];
}

export interface RevenueRange {
  from?: Month;
  to?: Month;
}

/**
 * §10 settlement. A FAILED one has `error` set and can be rerun.
 * Weekly settlement (preview) adds `every`, `periodStart` and `periodEnd`;
 * without them a row is a whole month.
 */
export interface Settlement {
  id: number;
  bdmId: number;
  /** The month the period is in. A weekly period never crosses a month. */
  month: Month;
  every?: SettleEvery;
  periodStart?: Day;
  /** Last day, included. */
  periodEnd?: Day;
  clientsPnl: Decimal;
  swap: Decimal;
  commission: Decimal;
  netRevenue: Decimal;
  percent: Decimal | null;
  share: Decimal | null;
  ledgerId: string | null;
  status: "DONE" | "FAILED";
  error: string | null;
  ranAt: IsoTime;
}

/** Rerun a failed or missing period. A weekly period also sends its first day. */
export interface RerunSettlementBody {
  bdmId: number;
  month: Month;
  periodStart?: Day;
}
