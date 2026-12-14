import type { Decimal, IsoTime, Month } from "./common";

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

/** §10 settlement. A FAILED month has `error` set and can be rerun. */
export interface Settlement {
  id: number;
  bdmId: number;
  month: Month;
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
