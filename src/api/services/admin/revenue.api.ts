import { api } from "../../api";
import { EP } from "../../endpoints";
import { MONEY_MOVED } from "../../tags";
import type { Month, RerunSettlementBody, RevenueMonth, RevenueRange, Settlement } from "../../types";

/** §5.7 Revenue per BDM, monthly settlements and reruns. */
export const adminRevenueApi = api.injectEndpoints({
  endpoints: (b) => ({
    bdmRevenue: b.query<RevenueMonth[], { id: number } & RevenueRange>({
      query: ({ id, ...params }) => ({ url: EP.admin.bdmRevenue(id), params }),
      providesTags: ["Revenue"],
    }),
    settlements: b.query<Settlement[], { month?: Month } | void>({
      query: (params) => ({ url: EP.admin.settlements, params: params ?? undefined }),
      providesTags: ["Settlement"],
    }),
    /** Failed or missing past periods only: 409 if already settled, 400 if the period hasn't ended. */
    rerunSettlement: b.mutation<Settlement, RerunSettlementBody>({
      query: (body) => ({ url: EP.admin.settlementRerun, method: "POST", body }),
      invalidatesTags: ["Settlement", "Revenue", ...MONEY_MOVED],
    }),
  }),
});

export const { useBdmRevenueQuery, useSettlementsQuery, useRerunSettlementMutation } = adminRevenueApi;
