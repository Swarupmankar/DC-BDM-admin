import { api } from "../../api";
import { EP } from "../../endpoints";
import type { IbAssignment, IbRate, IbRateInput, IbRow } from "../../types";

/** §6.6 IBs and their commission rates. */
export const bdmIbsApi = api.injectEndpoints({
  endpoints: (b) => ({
    myIbs: b.query<IbRow[], void>({ query: () => EP.bdm.ibs, providesTags: ["Ib"] }),
    /** 409 if they're an IB of another BDM. */
    makeIb: b.mutation<IbAssignment, number>({
      query: (userId) => ({ url: EP.bdm.clientIb(userId), method: "POST" }),
      invalidatesTags: ["Ib", "Client", "Audit"],
    }),
    removeIb: b.mutation<void, number>({
      query: (userId) => ({ url: EP.bdm.clientIb(userId), method: "DELETE" }),
      invalidatesTags: ["Ib", "Client", "Audit"],
    }),
    ibRates: b.query<IbRate[], number>({ query: (ibUserId) => EP.bdm.ibRates(ibUserId), providesTags: ["IbRate"] }),
    /** Applies to trades closed after it's saved. Answers the rates in force. */
    setIbRates: b.mutation<IbRate[], { ibUserId: number; rates: IbRateInput[] }>({
      query: ({ ibUserId, rates }) => ({ url: EP.bdm.ibRates(ibUserId), method: "PUT", body: { rates } }),
      invalidatesTags: ["IbRate", "Audit"],
    }),
  }),
});

export const { useMyIbsQuery, useMakeIbMutation, useRemoveIbMutation, useIbRatesQuery, useSetIbRatesMutation } = bdmIbsApi;
