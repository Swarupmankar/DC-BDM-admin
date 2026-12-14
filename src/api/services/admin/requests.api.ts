import { api } from "../../api";
import { EP } from "../../endpoints";
import type { Paged, RequestFilters, RequestRow } from "../../types";

/** §5.5 Client requests, view only: only the BDM approves or rejects. */
export const adminRequestsApi = api.injectEndpoints({
  endpoints: (b) => ({
    requests: b.query<Paged<RequestRow>, RequestFilters>({
      query: (params) => ({ url: EP.admin.requests, params }),
      providesTags: ["Request"],
    }),
  }),
});

export const { useRequestsQuery } = adminRequestsApi;
