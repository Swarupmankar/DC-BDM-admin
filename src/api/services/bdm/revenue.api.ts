import { api } from "../../api";
import { EP } from "../../endpoints";
import type { RevenueMonth, RevenueRange } from "../../types";

/** §6.8 Oldest first; default the last 12 months, at most 24. */
export const bdmRevenueApi = api.injectEndpoints({
  endpoints: (b) => ({
    myRevenue: b.query<RevenueMonth[], RevenueRange | void>({
      query: (params) => ({ url: EP.bdm.revenue, params: params ?? undefined }),
      providesTags: ["Revenue"],
    }),
  }),
});

export const { useMyRevenueQuery } = bdmRevenueApi;
