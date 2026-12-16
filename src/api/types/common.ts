/** Money and percentages arrive as decimal strings ("10000.5"), never numbers (§1). */
export type Decimal = string;
/** "YYYY-MM", India time. */
export type Month = string;
/** "YYYY-MM-DD", India time. */
export type Day = string;
/** How often a BDM's share is settled. */
export type SettleEvery = "MONTH" | "WEEK";
/** ISO-8601 UTC. */
export type IsoTime = string;

/** Paged lists (§1). */
export interface Paged<T> {
  results: T[];
  total: number;
  page: number;
  limit: number;
}

export interface PageParams {
  page?: number;
  /** 1–200, default 50. */
  limit?: number;
}

export interface TokenPair {
  access: { token: string; expires: IsoTime };
  refresh: { token: string; expires: IsoTime };
}

/** The 403 code sent while a password must change (§3.4). */
export const PASSWORD_CHANGE_REQUIRED = "PASSWORD_CHANGE_REQUIRED";

/** What every failed call resolves to. `status` 0 means the server couldn't be reached. */
export interface ApiError {
  status: number;
  data: { message: string; code?: string | number };
}

export type PayoutKind = "UPI" | "BANK" | "CRYPTO";
export type CryptoAsset = "USDT" | "USDC";
export type CryptoNetwork = "TRC20" | "ERC20" | "BEP20";

/** §10 payout details. */
export type PayoutDetails =
  | { upiId: string; payeeName?: string }
  | { accountName: string; accountNumber: string; ifsc: string; bankName?: string }
  | { asset: CryptoAsset; network: CryptoNetwork; walletAddress: string };
