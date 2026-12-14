import type { Decimal, IsoTime } from "./common";

/** The rupee rate in force: rupees per $1, null until the main admin sets it. One rate for all the broker's BDMs. */
export interface FxSettings {
  currency: "INR";
  rate: number | null;
  setAt: IsoTime | null;
}

/** GET /broker/settings/fx: the rate in force with the main admin's last 50 changes, newest first. */
export interface BrokerFx extends FxSettings {
  history: { id: number; currency: "INR"; rate: Decimal; setAt: IsoTime }[];
}

export interface DefaultShare {
  percent: Decimal | number;
}

/** GET /broker/meta: dropdowns for account types and symbols. */
export interface AccountType {
  id: number;
  name: string;
  accountType: "REAL" | "DEMO";
  leverage: number;
}

export interface Meta {
  accountTypes: AccountType[];
  symbols: string[];
}
