import { api } from "../../api";
import { EP } from "../../endpoints";
import { toFormData } from "../../formData";
import type { LedgerFilters, LedgerLine, MoneyBack, MoneyBackBody, MoneyBackStatus, Paged, StatusFilter, Topup, TopupForm, TopupStatus } from "../../types";

/** §6.2 The BDM's platform money: ledger, top-ups ("I've paid"), money back. */
export const bdmMoneyApi = api.injectEndpoints({
  endpoints: (b) => ({
    myLedger: b.query<Paged<LedgerLine>, LedgerFilters>({
      query: (params) => ({ url: EP.bdm.ledger, params }),
      providesTags: ["Ledger"],
    }),
    /** Multipart. Waits for the admin's confirm. 409 if the reference was used. */
    recordTopup: b.mutation<Topup, TopupForm>({
      query: (f) => ({ url: EP.bdm.topups, method: "POST", body: toFormData({ ...f }) }),
      invalidatesTags: ["Topup", "BdmMe", "Dashboard"],
    }),
    myTopups: b.query<Topup[], Omit<StatusFilter<TopupStatus>, "bdmId"> | void>({
      query: (params) => ({ url: EP.bdm.topups, params: params ?? undefined }),
      providesTags: ["Topup"],
    }),
    askMoneyBack: b.mutation<MoneyBack, MoneyBackBody>({
      query: (body) => ({ url: EP.bdm.moneyBack, method: "POST", body }),
      invalidatesTags: ["MoneyBack", "BdmMe", "Dashboard"],
    }),
    myMoneyBack: b.query<MoneyBack[], Omit<StatusFilter<MoneyBackStatus>, "bdmId"> | void>({
      query: (params) => ({ url: EP.bdm.moneyBack, params: params ?? undefined }),
      providesTags: ["MoneyBack"],
    }),
  }),
});

export const { useMyLedgerQuery, useRecordTopupMutation, useMyTopupsQuery, useAskMoneyBackMutation, useMyMoneyBackQuery } = bdmMoneyApi;
