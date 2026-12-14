import type { CryptoAsset, CryptoNetwork, IsoTime, PayoutKind } from "./common";
import type { AuditLine } from "./audit";

/** §10 payment method. Clients see it only when `active && !adminOff && !deletedAt`. */
export interface PaymentMethod {
  id: number;
  bdmId: number;
  kind: PayoutKind;
  label: string;
  active: boolean;
  adminOff: boolean;
  adminOffReason: string | null;
  upiId: string | null;
  payeeName: string | null;
  qrImageUrl: string | null;
  accountName: string | null;
  accountNumber: string | null;
  ifsc: string | null;
  bankName: string | null;
  asset: CryptoAsset | null;
  network: CryptoNetwork | null;
  walletAddress: string | null;
  note: string | null;
  deletedAt: IsoTime | null;
  createdAt: IsoTime;
  updatedAt: IsoTime;
}

/** The admin's lists: removed ones included, with the change log (newest first). */
export interface AdminPaymentMethod extends PaymentMethod {
  bdmName: string;
  history: AuditLine[];
}

interface MethodCommon {
  label: string;
  note?: string;
  active?: boolean;
}

/** POST /broker/bdm/payment-methods. Fields from another kind are refused. */
export type PaymentMethodBody =
  | (MethodCommon & { kind: "UPI"; upiId?: string; payeeName?: string })
  | (MethodCommon & { kind: "BANK"; accountName: string; accountNumber: string; ifsc: string; bankName?: string })
  | (MethodCommon & { kind: "CRYPTO"; asset: CryptoAsset; network: CryptoNetwork; walletAddress: string });

/** PATCH: any editable field; the kind never changes. */
export type PaymentMethodPatch = Partial<
  Omit<PaymentMethod, "id" | "bdmId" | "kind" | "adminOff" | "adminOffReason" | "qrImageUrl" | "deletedAt" | "createdAt" | "updatedAt">
>;

export type AdminOffBody = { off: true; reason: string } | { off: false };
