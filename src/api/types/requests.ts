import type { CryptoAsset, CryptoNetwork, Decimal, IsoTime, PageParams } from "./common";

export type RequestType = "DEPOSIT" | "WITHDRAW" | "DIRECT_CREDIT";
export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED";
export type RequestMode = "UPI" | "BANK" | "CRYPTO" | "INTERNAL";

/** §10 request. `amount` is always USD. */
export interface ClientRequest {
  id: number;
  transactionType: RequestType;
  transactionStatus: RequestStatus;
  mode: RequestMode;
  amount: Decimal;
  inrAmount: Decimal | null;
  fxRate: Decimal | null;
  /** The client's payment reference (deposits and direct credits). */
  utrNo: string | null;
  upiId: string | null;
  bankName: string | null;
  bankAccountName: string | null;
  bankAccountNo: string | null;
  bankIfsc: string | null;
  cryptoAsset: CryptoAsset | null;
  cryptoNetwork: CryptoNetwork | null;
  cryptoAddress: string | null;
  paymentMethodId: number | null;
  /** The BDM's payout reference (withdrawals). */
  payoutReference: string | null;
  rejectionReason: string | null;
  note: string | null;
  userId: number;
  bdmId: number;
  decidedByBdmId: number | null;
  toAccountId: number | null;
  createdAt: IsoTime;
  updatedAt: IsoTime;
}

/** List rows carry the joined names, the late flag and the proof link. */
export interface RequestRow extends ClientRequest {
  user: { id: number; firstName: string; lastName: string; email: string };
  paymentMethod: { id: number; label: string; kind: string } | null;
  bdm: { id: number; name: string } | null;
  /** Waiting more than 24 hours. */
  late: boolean;
  proofUrl: string | null;
}

export interface RequestFilters extends PageParams {
  type?: RequestType;
  status?: RequestStatus;
  bdmId?: number;
  userId?: number;
  late?: boolean;
  from?: string;
  to?: string;
}

export type BdmRequestFilters = Pick<RequestFilters, "type" | "status" | "late" | "page" | "limit">;

export type CreditBody =
  | { userId: number; target: "WALLET"; amountUsd: number; reference: string; note?: string }
  | { userId: number; target: "TRADING"; tradingAccountId: number; amountUsd: number; reference: string; note?: string };
