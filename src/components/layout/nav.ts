import { ACCOUNT_TYPES_LIVE } from "@/api/config";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  History,
  Briefcase,
  CalendarCheck,
  CandlestickChart,
  Contact,
  CreditCard,
  HandCoins,
  Inbox,
  Landmark,
  Layers,
  LayoutDashboard,
  Network,
  Settings,
  TrendingUp,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Shows the count of waiting requests (BDM menu only). */
  count?: "requests";
  /** A small tag after the label, e.g. "Preview" for a screen whose backend isn't ready. */
  tag?: string;
  end?: boolean;
}

/** The main admin's menu (a BDM's page opens from BDMs). */
export const ADMIN_NAV: NavItem[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/bdms", label: "BDMs", icon: Users },
  { to: "/admin/topups", label: "Top-ups", icon: ArrowDownToLine },
  { to: "/admin/money-back", label: "Money back", icon: HandCoins },
  { to: "/admin/clients", label: "Clients", icon: Contact },
  { to: "/admin/requests", label: "Deposits and withdrawals", icon: ArrowLeftRight },
  { to: "/admin/trades", label: "Trades", icon: CandlestickChart },
  { to: "/admin/account-types", label: "Account types", icon: Layers, tag: ACCOUNT_TYPES_LIVE ? undefined : "Preview" },
  { to: "/admin/payment-methods", label: "Payment methods", icon: CreditCard },
  { to: "/admin/settlements", label: "Settlements", icon: CalendarCheck },
  { to: "/admin/audit", label: "Audit log", icon: History },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

/** A BDM's menu. */
export const BDM_NAV: NavItem[] = [
  { to: "/bdm", label: "My desk", icon: Briefcase, end: true },
  { to: "/bdm/requests", label: "Requests", icon: Inbox, count: "requests" },
  { to: "/bdm/clients", label: "Clients", icon: Users },
  { to: "/bdm/ibs", label: "IBs and rates", icon: Network },
  { to: "/bdm/trades", label: "Trades", icon: CandlestickChart },
  { to: "/bdm/revenue", label: "Revenue", icon: TrendingUp },
  { to: "/bdm/payment-methods", label: "Payment methods", icon: Wallet },
  { to: "/bdm/platform-money", label: "Platform money", icon: Landmark },
  { to: "/bdm/profile", label: "Profile", icon: UserCog },
];
