import { api } from "../../api";
import { EP } from "../../endpoints";
import { toFormData } from "../../formData";
import { MONEY_MOVED } from "../../tags";
import type {
  CorrectionBody,
  LedgerFilters,
  LedgerLine,
  MoneyBack,
  MoneyBackStatus,
  Paged,
  StatusFilter,
  Topup,
  TopupForm,
  TopupStatus,
} from "../../types";

/** §5.3 Platform money: top-ups, money back, corrections, ledgers. */
export const adminMoneyApi = api.injectEndpoints({
  endpoints: (b) => ({
    topups: b.query<Topup[], StatusFilter<TopupStatus>>({
      query: (params) => ({ url: EP.admin.topups, params }),
      providesTags: ["Topup"],
    }),
    confirmTopup: b.mutation<LedgerLine, number>({
      query: (id) => ({ url: EP.admin.topupConfirm(id), method: "POST" }),
      invalidatesTags: ["Topup", ...MONEY_MOVED],
    }),
    rejectTopup: b.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({ url: EP.admin.topupReject(id), method: "POST", body: { reason } }),
      invalidatesTags: ["Topup", "Dashboard", "BdmMe", "Audit"],
    }),
    /** Records and confirms in one step; the only way to top up a deactivated BDM. Multipart. */
    adminRecordTopup: b.mutation<LedgerLine, { id: number } & TopupForm>({
      query: ({ id, ...f }) => ({ url: EP.admin.bdmTopups(id), method: "POST", body: toFormData({ ...f }) }),
      invalidatesTags: ["Topup", ...MONEY_MOVED],
    }),

    moneyBack: b.query<MoneyBack[], StatusFilter<MoneyBackStatus>>({
      query: (params) => ({ url: EP.admin.moneyBack, params }),
      providesTags: ["MoneyBack"],
    }),
    payMoneyBack: b.mutation<LedgerLine, { id: number; paidReference: string }>({
      query: ({ id, paidReference }) => ({ url: EP.admin.moneyBackPaid(id), method: "POST", body: { paidReference } }),
      invalidatesTags: ["MoneyBack", ...MONEY_MOVED],
    }),
    rejectMoneyBack: b.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({ url: EP.admin.moneyBackReject(id), method: "POST", body: { reason } }),
      invalidatesTags: ["MoneyBack", "Dashboard", "BdmMe", "Audit"],
    }),

    addCorrection: b.mutation<LedgerLine, { id: number } & CorrectionBody>({
      query: ({ id, ...body }) => ({ url: EP.admin.bdmCorrections(id), method: "POST", body }),
      invalidatesTags: MONEY_MOVED,
    }),
    bdmLedger: b.query<Paged<LedgerLine>, { id: number } & LedgerFilters>({
      query: ({ id, ...params }) => ({ url: EP.admin.bdmLedger(id), params }),
      providesTags: ["Ledger"],
    }),
  }),
});

export const {
  useTopupsQuery,
  useConfirmTopupMutation,
  useRejectTopupMutation,
  useAdminRecordTopupMutation,
  useMoneyBackQuery,
  usePayMoneyBackMutation,
  useRejectMoneyBackMutation,
  useAddCorrectionMutation,
  useBdmLedgerQuery,
} = adminMoneyApi;
