import type { IsoTime, PageParams } from "./common";

/** Trade values are numbers (the existing all-trades shape, §1). */
export interface Trade {
  id: number;
  symbol: string;
  side: string;
  status: string;
  executionType: string | null;
  lots: number;
  openLots: number;
  contractSize: number;
  entryPrice: number | null;
  exitPrice: number | null;
  sl: number | null;
  tp: number | null;
  /** Null when an open position has no fresh quote. */
  pnl: number | null;
  currentPrice?: number | null;
  commission: number;
  swap: number;
  margin: number;
  openedAt: IsoTime;
  closedAt: IsoTime | null;
  closeReason: string | null;
  account: { id: number; tradingUsername: string; accountType: string; leverage: number; fundsAvailable: number };
  client: { id: number; name: string; email: string };
}

export type TradeStatusFilter = "all" | "open" | "closed" | "pending" | "cancelled";

export interface TradesResponse {
  trades: Trade[];
  counts: Record<TradeStatusFilter, number>;
  totals: { commission: number; swap: number };
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/** Date filters aren't supported by the backend yet. */
export interface TradeFilters extends PageParams {
  bdmId?: number;
  clientId?: number;
  status?: TradeStatusFilter;
  search?: string;
}
