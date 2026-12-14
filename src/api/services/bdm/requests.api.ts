import { api } from "../../api";
import { EP } from "../../endpoints";
import { MONEY_MOVED } from "../../tags";
import type { BdmRequestFilters, ClientRequest, CreditBody, Paged, RequestRow } from "../../types";

/** §6.4 Client deposit and withdrawal requests, and direct credits. */
export const bdmRequestsApi = api.injectEndpoints({
  endpoints: (b) => ({
    myRequests: b.query<Paged<RequestRow>, BdmRequestFilters>({
      query: (params) => ({ url: EP.bdm.requests, params }),
      providesTags: ["Request"],
    }),
    /** A withdrawal needs `payoutReference`; a deposit takes `{}`. 409 if already decided. */
    approveRequest: b.mutation<ClientRequest, { id: number; payoutReference?: string }>({
      query: ({ id, ...body }) => ({ url: EP.bdm.requestApprove(id), method: "POST", body }),
      invalidatesTags: ["Request", "Client", ...MONEY_MOVED],
    }),
    /** Moves no platform money; a held withdrawal goes back to the wallet. */
    rejectRequest: b.mutation<ClientRequest, { id: number; reason: string }>({
      query: ({ id, reason }) => ({ url: EP.bdm.requestReject(id), method: "POST", body: { reason } }),
      invalidatesTags: ["Request", "Client", "BdmMe", "Dashboard", "Audit"],
    }),
    credit: b.mutation<ClientRequest, CreditBody>({
      query: (body) => ({ url: EP.bdm.credits, method: "POST", body }),
      invalidatesTags: ["Request", "Client", ...MONEY_MOVED],
    }),
  }),
});

export const { useMyRequestsQuery, useApproveRequestMutation, useRejectRequestMutation, useCreditMutation } = bdmRequestsApi;
