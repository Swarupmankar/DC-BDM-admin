/**
 * Cache tags, one per resource. A mutation refreshes only the resources it
 * changes, so one click never refetches every screen.
 */
export const TAGS = [
  "Dashboard",
  "Bdm",
  "BdmMe",
  "Ledger",
  "Topup",
  "MoneyBack",
  "PaymentMethod",
  "Request",
  "Client",
  "Trade",
  "Ib",
  "IbRate",
  "Revenue",
  "Settlement",
  "Check",
  "Audit",
  "Settings",
  "Meta",
  "Plan",
] as const;

export type Tag = (typeof TAGS)[number];

/** Anything that moves platform money changes balances, ledgers, the dashboard, the admin's check and the audit log. */
export const MONEY_MOVED: Tag[] = ["Dashboard", "Bdm", "BdmMe", "Ledger", "Check", "Audit"];
