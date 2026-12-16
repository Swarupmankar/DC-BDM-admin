import type { Day, Decimal, IsoTime, Month, SettleEvery } from "./common";

/** §10 BDM object. */
export interface Bdm {
  id: number;
  username: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  deactivatedReason: string | null;
  mustChangePassword: boolean;
  createdAt: IsoTime;
  /** Platform money left. */
  balance: Decimal;
  /** Starts the 7-day clock. */
  belowZeroSince: IsoTime | null;
}

/** GET /broker/bdms (plain array). */
export interface BdmListItem extends Bdm {
  /** Share in force this month. */
  percent: Decimal;
  clientCount: number;
  /** This month's net revenue. */
  monthResult: Decimal;
  /** Weekly settlement (preview): missing means monthly. */
  settleEvery?: SettleEvery;
}

/**
 * Weekly settlement (preview). The period being earned now: the whole month
 * for a monthly BDM; Monday to Sunday for a weekly one, cut at the month's ends.
 */
export interface PeriodNow {
  every: SettleEvery;
  start: Day;
  /** Last day, included. */
  end: Day;
  netRevenue: Decimal;
  shareSoFar: Decimal;
}

/** A schedule change that counts from the 1st of `fromMonth`. */
export interface SettleEveryNext {
  every: SettleEvery;
  fromMonth: Month;
}

export interface ShareHistoryRow {
  percent: Decimal;
  fromMonth: Month;
  setBy: string;
  setAt: IsoTime;
}

/** GET /broker/bdms/:id */
export interface BdmDetail extends Bdm {
  percent: Decimal;
  shareHistory: ShareHistoryRow[];
  clientCount: number;
  thisMonth: { month: Month; netRevenue: Decimal; shareSoFar: Decimal };
  /** Weekly settlement (preview): missing means monthly. */
  settleEvery?: SettleEvery;
  settleEveryNext?: SettleEveryNext | null;
  thisPeriod?: PeriodNow;
}

export interface CreateBdmBody {
  name: string;
  username: string;
  email: string;
  phone?: string;
  password: string;
  mustChange?: boolean;
  percent?: number;
  /** Weekly settlement (preview). Left out means monthly. */
  settleEvery?: SettleEvery;
}

export type UpdateBdmBody = Partial<Pick<Bdm, "name" | "username" | "email">> & { phone?: string };

export type SetBdmActiveBody = { active: false; reason: string } | { active: true };

export interface ShareResult {
  percent: Decimal | number;
  fromMonth: Month;
  setAt: IsoTime;
}

export interface SettleEveryResult {
  every: SettleEvery;
  fromMonth: Month;
  setAt: IsoTime;
}

export interface MoveClientsBody {
  toBdmId: number;
  reason: string;
}

export interface MoveClientsResult {
  moved: number;
  balanceUsd: Decimal;
}

/** GET /broker/bdms/:id/check (§5.7). Negative values on the right are money going out. */
export interface BdmCheck {
  ledgerMatchesBalance: boolean;
  left: {
    platformMoney: Decimal;
    wallets: Decimal;
    heldWithdrawals: Decimal;
    tradingAccounts: Decimal;
    marginInOpenPositions: Decimal;
    total: Decimal;
  };
  right: {
    topups: Decimal;
    moneyBack: Decimal;
    adminCorrections: Decimal;
    partnershipSettled: Decimal;
    clientsTradingResult: Decimal;
    balancesMovedIn: Decimal;
    balancesMovedOut: Decimal;
    total: Decimal;
  };
  difference: Decimal;
  balanced: boolean;
}

/** GET /broker/bdm/me (§6.1). */
export interface BdmMe {
  id: number;
  brokerId: number;
  username: string;
  name: string;
  email: string;
  phone: string | null;
  mustChangePassword: boolean;
  percent: Decimal;
  balance: Decimal;
  belowZeroSince: IsoTime | null;
  /** Days before automatic deactivation while below zero. */
  daysLeftToTopUp: number | null;
  pendingTopups: number;
  pendingMoneyBack: number;
  /** Menu badge. */
  waitingRequests: number;
  lateRequests: number;
  thisMonth: { month: Month; netRevenue: Decimal; shareSoFar: Decimal };
  /** Weekly settlement (preview): missing means monthly. */
  settleEvery?: SettleEvery;
  settleEveryNext?: SettleEveryNext | null;
  thisPeriod?: PeriodNow;
  /** The rupee rate the main admin set (rupees per $1), the same for every BDM; null until set. */
  fxRate: number | null;
  fxRateSetAt: IsoTime | null;
}

/** GET /broker/bdm-dashboard (§5.1). */
export interface AdminDashboard {
  platformMoneyHeld: Decimal;
  waitingTopups: number;
  waitingMoneyBack: number;
  depositsToday: { count: number; amountUsd: Decimal };
  withdrawalsToday: { count: number; amountUsd: Decimal };
  lateRequests: number;
  thisMonth: { month: Month; netResult: Decimal; bdmsShare: Decimal; brokerShare: Decimal };
  belowZero: { id: number; name: string; isActive: boolean; balance: Decimal; belowZeroSince: IsoTime; daysLeftToTopUp: number }[];
}
