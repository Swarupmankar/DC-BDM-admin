import { api } from "../../api";
import { EP } from "../../endpoints";
import type { TradeFilters, TradesResponse } from "../../types";

/** §5.6 Trades of every BDM's clients. */
export const adminTradesApi = api.injectEndpoints({
  endpoints: (b) => ({
    trades: b.query<TradesResponse, TradeFilters>({
      query: (params) => ({ url: EP.admin.trades, params }),
      providesTags: ["Trade"],
    }),
  }),
});

export const { useTradesQuery } = adminTradesApi;
