import type { Decimal, IsoTime } from "./common";

/** IB status record, as answered by make-IB and give-IBs. */
export interface IbAssignment {
  ibUserId: number;
  bdmId: number;
  since: IsoTime;
  removedAt: IsoTime | null;
  createdBy: string;
}

/** §10 IB row. `clientIds` are the clients whose current referrer is this IB. */
export interface IbRow extends IbAssignment {
  user: { id: number; firstName: string; lastName: string; email: string };
  clientIds: number[];
  commissionPaid: Decimal;
}

/** Rates in force now. `rate` is USD per closed lot. */
export interface IbRate {
  id: number;
  bdmId: number;
  ibUserId: number;
  accountTypeId: number;
  symbol: string;
  rate: Decimal;
  fromTime: IsoTime;
}

export interface IbRateInput {
  accountTypeId: number;
  /** A symbol from /broker/meta, e.g. "EURUSD". */
  symbolId: string;
  rate: number;
}
