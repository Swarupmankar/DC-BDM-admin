import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import type { Role } from "@/store";
import { Loading } from "@/components/common/bits";
import { AppShell } from "@/components/layout/AppShell";
import { HOME, useSession } from "@/store";
import SignIn from "@/pages/SignIn";

const page = <T extends { default: React.ComponentType }>(load: () => Promise<T>) => lazy(load);

// Main admin: twelve pages.
const AdminDashboard = page(() => import("@/pages/admin/Dashboard"));
const AdminBdms = page(() => import("@/pages/admin/Bdms"));
const AdminBdm = page(() => import("@/pages/admin/BdmPage"));
const AdminTopups = page(() => import("@/pages/admin/Topups"));
const AdminMoneyBack = page(() => import("@/pages/admin/MoneyBack"));
const AdminClients = page(() => import("@/pages/admin/Clients"));
const AdminRequests = page(() => import("@/pages/admin/Requests"));
const AdminTrades = page(() => import("@/pages/admin/Trades"));
const AdminPaymentMethods = page(() => import("@/pages/admin/PaymentMethods"));
const AdminAccountTypes = page(() => import("@/pages/admin/AccountTypes"));
const AdminSettlements = page(() => import("@/pages/admin/Settlements"));
const AdminSettings = page(() => import("@/pages/admin/Settings"));
const AdminAudit = page(() => import("@/pages/admin/Audit"));

// BDM: nine pages.
const BdmDesk = page(() => import("@/pages/bdm/Desk"));
const BdmRequests = page(() => import("@/pages/bdm/Requests"));
const BdmClients = page(() => import("@/pages/bdm/Clients"));
const BdmIbs = page(() => import("@/pages/bdm/IbsRates"));
const BdmTrades = page(() => import("@/pages/bdm/Trades"));
const BdmRevenue = page(() => import("@/pages/bdm/Revenue"));
const BdmPaymentMethods = page(() => import("@/pages/bdm/PaymentMethods"));
const BdmPlatformMoney = page(() => import("@/pages/bdm/PlatformMoney"));
const BdmProfile = page(() => import("@/pages/bdm/Profile"));

/**
 * Only the given role gets in; anyone else goes to their own home. This
 * mirrors the server's check (a BDM token gets 403 on admin endpoints); it
 * isn't the security itself.
 */
function RequireRole({ role }: { role: Role }) {
  const { user } = useSession();
  if (!user) return <Navigate to="/sign-in" replace />;
  if (user.role !== role) return <Navigate to={HOME[user.role]} replace />;
  return (
    <AppShell>
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
    </AppShell>
  );
}

function Home() {
  const { user } = useSession();
  return <Navigate to={user ? HOME[user.role] : "/sign-in"} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/sign-in" element={<SignIn />} />
        <Route path="/admin" element={<RequireRole role="ADMIN" />}>
          <Route index element={<AdminDashboard />} />
          <Route path="bdms" element={<AdminBdms />} />
          <Route path="bdms/:id" element={<AdminBdm />} />
          <Route path="topups" element={<AdminTopups />} />
          <Route path="money-back" element={<AdminMoneyBack />} />
          <Route path="clients" element={<AdminClients />} />
          <Route path="requests" element={<AdminRequests />} />
          <Route path="trades" element={<AdminTrades />} />
          <Route path="account-types" element={<AdminAccountTypes />} />
          <Route path="payment-methods" element={<AdminPaymentMethods />} />
          <Route path="settlements" element={<AdminSettlements />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="audit" element={<AdminAudit />} />
        </Route>
        <Route path="/bdm" element={<RequireRole role="BDM" />}>
          <Route index element={<BdmDesk />} />
          <Route path="requests" element={<BdmRequests />} />
          <Route path="clients" element={<BdmClients />} />
          <Route path="ibs" element={<BdmIbs />} />
          <Route path="trades" element={<BdmTrades />} />
          <Route path="revenue" element={<BdmRevenue />} />
          <Route path="payment-methods" element={<BdmPaymentMethods />} />
          <Route path="platform-money" element={<BdmPlatformMoney />} />
          <Route path="profile" element={<BdmProfile />} />
        </Route>
        <Route path="*" element={<Home />} />
      </Routes>
      <Toaster position="top-right" richColors closeButton theme="system" />
    </BrowserRouter>
  );
}
