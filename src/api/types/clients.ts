import type { Decimal, IsoTime, PageParams } from "./common";

export type ReferrerType = "BDM" | "IB" | "CLIENT";

/** What to send: `BDM` has no id. */
export type ReferrerInput = { type: "BDM" } | { type: "IB" | "CLIENT"; id: number };

export interface ClientTradingAccount {
  id: number;
  tradingUsername: string;
  accountType: "REAL" | "DEMO";
  accountStatus: string;
  fundsAvailable: Decimal;
}

/** §10 client row. `fundsAvailable` is the wallet. */
export interface ClientRow {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  isActive: boolean;
  fundsAvailable: Decimal;
  createdAt: IsoTime;
  bdmId: number;
  bdm: { name: string } | null;
  tradingAccounts: ClientTradingAccount[];
  referrer: { type: ReferrerType; id: number | null; since: IsoTime } | null;
  isIb: boolean;
  approvedDeposits: Decimal;
  directCredits: Decimal;
}

export interface ClientFilters extends PageParams {
  bdmId?: number;
  /** Name, email or phone. */
  search?: string;
}

export interface CreateClientBody {
  firstName: string;
  lastName: string;
  email: string;
  /** 6–15 digits. */
  phoneNumber: string;
  phoneCountryCode?: string;
  country?: string;
  password: string;
  mustChange?: boolean;
  referrer?: ReferrerInput;
}

export interface CreatedClient {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  country: string | null;
  mustChangePassword: boolean;
  createdAt: IsoTime;
  referrer: { referrerType: ReferrerType; referrerId: number | null };
}

export interface OpenAccountBody {
  accountTypeId: number;
  nickname?: string;
  /** 8–50 characters. */
  tradingPassword: string;
}

export interface SetReferrerResult {
  type: ReferrerType;
  id: number | null;
  since: IsoTime;
}
