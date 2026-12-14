import type { LedgerKind, PayoutKind, RequestRow } from "@/api/types";

import { TIME_ZONE, dayOf } from "@/domain/money";

export { fmtUsd, fmtLocal, fmtNum, monthLabel } from "@/domain/money";

/** Every date and time on screen is India time (IST); the page footer says so. */
export function fmtDateTime(at: string | null | undefined): string {
  if (!at) return "—";
  return new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
}

export function fmtDate(at: string | null | undefined): string {
  if (!at) return "—";
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE });
}

/** "8 Dec": a short date in IST. */
export function fmtShortDate(at: string | null | undefined): string {
  if (!at) return "—";
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TIME_ZONE });
}

/** "5 min ago", "3 h ago", "2 days ago". */
export function timeAgo(at: string | null | undefined, now = Date.now()): string {
  if (!at) return "—";
  const ms = now - new Date(at).getTime();
  const min = Math.round(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.floor(h / 24)} days ago`;
}

/** "YYYY-MM-DD" in IST: "today" for the date filters. */
export function isoDay(d: Date | number = Date.now()): string {
  return dayOf(d);
}

export const LEDGER_KIND: Record<LedgerKind, string> = {
  TOPUP: "Top-up",
  DEPOSIT_APPROVAL: "Deposit approved",
  DIRECT_CREDIT: "Direct credit",
  WITHDRAWAL_PAID: "Withdrawal paid",
  IB_COMMISSION: "IB commission",
  PARTNERSHIP_PROFIT: "Partnership profit",
  PARTNERSHIP_LOSS: "Partnership loss",
  MONEY_BACK: "Money back",
  ADMIN_CORRECTION: "Admin correction",
};

export const PAY_KIND: Record<PayoutKind, string> = { UPI: "UPI", BANK: "Bank", CRYPTO: "Crypto" };

/** "Amit K" from first and last name. */
export function fullName(u: { firstName: string; lastName: string } | null | undefined): string {
  return u ? `${u.firstName} ${u.lastName}`.trim() : "—";
}

/** "USDT on TRC20" for a crypto request; null otherwise. */
export function coinText(r: Pick<RequestRow, "cryptoAsset" | "cryptoNetwork">): string | null {
  return r.cryptoAsset ? `${r.cryptoAsset} on ${r.cryptoNetwork ?? "?"}` : null;
}

/** Where a withdrawal is paid, in one line: UPI ID, bank account or wallet address. */
export function payoutDetailsText(r: RequestRow): string {
  if (r.mode === "UPI") return r.upiId ?? "—";
  if (r.mode === "BANK") return [r.bankAccountName, r.bankAccountNo, r.bankIfsc, r.bankName].filter(Boolean).join(" · ") || "—";
  if (r.mode === "CRYPTO") return r.cryptoAddress ?? "—";
  return "—";
}

/** How a request is paid: "UPI", "Bank", "USDT on TRC20", or "Direct credit". */
export function modeText(r: RequestRow): string {
  if (r.mode === "INTERNAL") return "Direct credit";
  if (r.mode === "CRYPTO") return coinText(r) ?? PAY_KIND.CRYPTO;
  return PAY_KIND[r.mode];
}

/** Takes the API's decimal strings too. */
export function percentText(p: number | string | null | undefined): string {
  if (p === null || p === undefined || p === "") return "—";
  const n = Number(p);
  return `${Number.isInteger(n) ? n : n.toFixed(2)}%`;
}

/** "Rohan · BDM #1": a BDM's name with their number, so two BDMs never look alike. */
export function bdmLabel(name: string | null | undefined, id: number | null | undefined): string {
  if (id === null || id === undefined) return name ?? "—";
  return name ? `${name} · BDM #${id}` : `BDM #${id}`;
}
