import { api } from "../../api";
import { EP } from "../../endpoints";
import type { TradeFilters, TradesResponse } from "../../types";

/** §6.7 The BDM's clients' trades on real accounts. */
export const bdmTradesApi = api.injectEndpoints({
  endpoints: (b) => ({
    myTrades: b.query<TradesResponse, Omit<TradeFilters, "bdmId">>({
      query: (params) => ({ url: EP.bdm.trades, params }),
      providesTags: ["Trade"],
    }),
  }),
});

export const { useMyTradesQuery } = bdmTradesApi;
