import type { Decimal, IsoTime } from "./common";

/** REAL or DEMO: which kind of trading account may be opened on a type. */
export type AccountKind = "REAL" | "DEMO";

/** An account type ("plan") as /broker/plans/* returns it. Main admin only. */
export interface BrokerPlan {
  id: number;
  brokerId: number;
  name: string;
  description: string;
  minDeposit: number;
  leverage: number;
  /** Per 1.00 lot, in USD, up to 2 decimals ("3.5"). */
  commission: Decimal;
  /** The Taker Feed this type's traders are priced on. Set on create, fixed after. */
  takerFeed: string;
  /** A copy of takerFeed made by the backend; it is what the trading JWT carries. */
  nameKey: string;
  accountType: AccountKind;
  isActive: boolean;
  /** Swap-free by default for every trading account on this type. */
  defaultSwapFree: boolean;
  createdAt: IsoTime;
  updatedAt: IsoTime;
}

/** Body of POST /broker/plans/create and PUT /broker/plans/update/:id. */
export interface PlanBody {
  name: string;
  description: string;
  minDeposit: number;
  leverage: number;
  commission: number;
  /** Required on create. Left out on update: the backend keeps the existing one. */
  takerFeed?: string;
  accountType?: AccountKind;
  defaultSwapFree?: boolean;
}

export interface PlanResponse {
  message: string;
  template: BrokerPlan;
}
