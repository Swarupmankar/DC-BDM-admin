/**
 * Every backend path, in one place (BDM_FRONTEND_INTEGRATION.md §3–§6).
 * Paths are relative to API_BASE_URL, which already ends in /v1.
 */
type Id = number | string;

export const EP = {
  auth: {
    login: "/broker/auth/login",
    refresh: "/broker/auth/refresh-tokens",
    logout: "/broker/auth/logout",
  },

  /** Main admin (broker) only. §5 */
  admin: {
    dashboard: "/broker/bdm-dashboard",

    bdms: "/broker/bdms",
    bdm: (id: Id) => `/broker/bdms/${id}`,
    bdmShare: (id: Id) => `/broker/bdms/${id}/share`,
    /** Weekly settlement (preview). */
    bdmSettleEvery: (id: Id) => `/broker/bdms/${id}/settle-every`,
    bdmActive: (id: Id) => `/broker/bdms/${id}/active`,
    bdmPassword: (id: Id) => `/broker/bdms/${id}/password`,
    bdmTopups: (id: Id) => `/broker/bdms/${id}/topups`,
    bdmCorrections: (id: Id) => `/broker/bdms/${id}/corrections`,
    bdmLedger: (id: Id) => `/broker/bdms/${id}/ledger`,
    bdmPaymentMethods: (id: Id) => `/broker/bdms/${id}/payment-methods`,
    bdmIbs: (id: Id) => `/broker/bdms/${id}/ibs`,
    bdmMoveClients: (id: Id) => `/broker/bdms/${id}/move-clients`,
    bdmRevenue: (id: Id) => `/broker/bdms/${id}/revenue`,
    bdmCheck: (id: Id) => `/broker/bdms/${id}/check`,

    topups: "/broker/topups",
    topupConfirm: (id: Id) => `/broker/topups/${id}/confirm`,
    topupReject: (id: Id) => `/broker/topups/${id}/reject`,

    moneyBack: "/broker/money-back",
    moneyBackPaid: (id: Id) => `/broker/money-back/${id}/paid`,
    moneyBackReject: (id: Id) => `/broker/money-back/${id}/reject`,

    paymentMethods: "/broker/payment-methods",
    paymentMethodAdminOff: (id: Id) => `/broker/payment-methods/${id}/admin-off`,

    requests: "/broker/requests",
    clients: "/broker/clients",
    clientPassword: (userId: Id) => `/broker/clients/${userId}/password`,
    trades: "/broker/trades",
    ibs: "/broker/ibs",

    settlements: "/broker/settlements",
    settlementRerun: "/broker/settlements/rerun",

    plans: "/broker/plans/all",
    planCreate: "/broker/plans/create",
    planUpdate: (id: Id) => `/broker/plans/update/${id}`,
    planToggle: (id: Id) => `/broker/plans/${id}/toggle`,
    planDelete: (id: Id) => `/broker/plans/delete/${id}`,

    audit: "/broker/audit",
    fx: "/broker/settings/fx",
    defaultShare: "/broker/settings/default-share",
  },

  /** Signed-in BDM only. §6 */
  bdm: {
    me: "/broker/bdm/me",
    password: "/broker/bdm/password",

    ledger: "/broker/bdm/ledger",
    topups: "/broker/bdm/topups",
    moneyBack: "/broker/bdm/money-back",

    paymentMethods: "/broker/bdm/payment-methods",
    paymentMethod: (id: Id) => `/broker/bdm/payment-methods/${id}`,
    paymentMethodQr: (id: Id) => `/broker/bdm/payment-methods/${id}/qr`,

    requests: "/broker/bdm/requests",
    requestApprove: (id: Id) => `/broker/bdm/requests/${id}/approve`,
    requestReject: (id: Id) => `/broker/bdm/requests/${id}/reject`,
    credits: "/broker/bdm/credits",

    clients: "/broker/bdm/clients",
    clientTradingAccounts: (userId: Id) => `/broker/bdm/clients/${userId}/trading-accounts`,
    clientReferrer: (userId: Id) => `/broker/bdm/clients/${userId}/referrer`,
    clientPassword: (userId: Id) => `/broker/bdm/clients/${userId}/password`,
    clientIb: (userId: Id) => `/broker/bdm/clients/${userId}/ib`,

    ibs: "/broker/bdm/ibs",
    ibRates: (ibUserId: Id) => `/broker/bdm/ibs/${ibUserId}/rates`,

    trades: "/broker/bdm/trades",
    revenue: "/broker/bdm/revenue",
  },

  /** Either token. */
  meta: "/broker/meta",
} as const;
