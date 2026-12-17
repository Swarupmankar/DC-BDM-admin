import type { Decimal, IsoTime, PageParams, PayoutDetails, PayoutKind } from "./common";

export type LedgerKind =
  | "TOPUP"
  | "DEPOSIT_APPROVAL"
  | "DIRECT_CREDIT"
  | "WITHDRAWAL_PAID"
  | "IB_COMMISSION"
  | "PARTNERSHIP_PROFIT"
  | "PARTNERSHIP_LOSS"
  | "MONEY_BACK"
  | "ADMIN_CORRECTION";

/** §10 ledger line. `id` is a string (64-bit). */
export interface LedgerLine {
  id: string;
  bdmId: number;
  kind: LedgerKind;
  /** Always positive; `direction` says which way. */
  amountUsd: Decimal;
  direction: 1 | -1;
  balanceAfter: Decimal;
  topupId: number | null;
  moneyBackId: number | null;
  requestId: number | null;
  clientUserId: number | null;
  ibLedgerId: number | string | null;
  settlementId: number | null;
  reference: string | null;
  note: string | null;
  /** "broker:<id>", "bdm:<id>" or "system". */
  createdBy: string;
  createdAt: IsoTime;
}

export interface LedgerFilters extends PageParams {
  from?: string;
  to?: string;
  kind?: LedgerKind;
}

export type TopupStatus = "PENDING" | "CONFIRMED" | "REJECTED";
export type TopupCurrency = "USD" | "INR" | "USDT" | "USDC";

/** §10 top-up (list shape). */
export interface Topup {
  id: number;
  bdmId: number;
  amountUsd: Decimal;
  amountLocal: Decimal | null;
  currency: TopupCurrency;
  method: string;
  reference: string;
  recordedByRole: "BDM" | "BROKER";
  recordedById: number;
  status: TopupStatus;
  reason: string | null;
  decidedBy: string | number | null;
  decidedAt: IsoTime | null;
  createdAt: IsoTime;
  bdmName?: string;
  recordedBy?: string;
  recordedByAdmin?: boolean;
  /** Short-lived signed link. */
  proofUrl?: string | null;
}

/** Multipart top-up (BDM's own, or the admin's record-and-confirm). */
export interface TopupForm {
  amountUsd: number;
  amountLocal?: number;
  currency?: TopupCurrency;
  method: string;
  reference: string;
  proof?: File | null;
}

export type MoneyBackStatus = "PENDING" | "PAID" | "REJECTED";

/** §10 money-back request. `bdm` appears in lists only. */
export interface MoneyBack {
  id: number;
  bdmId: number;
  amountUsd: Decimal;
  payoutKind: PayoutKind;
  payoutDetails: PayoutDetails;
  status: MoneyBackStatus;
  paidReference: string | null;
  reason: string | null;
  decidedBy: string | number | null;
  decidedAt: IsoTime | null;
  createdAt: IsoTime;
  bdm?: { name: string };
}

export interface MoneyBackBody {
  amountUsd: number;
  payoutKind: PayoutKind;
  payoutDetails: PayoutDetails;
}

export interface CorrectionBody {
  direction: "CREDIT" | "DEBIT";
  amountUsd: number;
  reason: string;
  /** "Set balance" only: the balance the admin saw; 409 BALANCE_CHANGED if it moved since. */
  expectedBalanceUsd?: number;
}

export interface StatusFilter<S> extends PageParams {
  status?: S;
  bdmId?: number;
}
