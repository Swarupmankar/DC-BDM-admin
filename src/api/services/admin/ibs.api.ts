import { api } from "../../api";
import { EP } from "../../endpoints";
import type { IbAssignment, IbRow } from "../../types";

/** §5.6 IBs across BDMs, and giving IBs to a BDM. */
export const adminIbsApi = api.injectEndpoints({
  endpoints: (b) => ({
    ibs: b.query<IbRow[], { bdmId?: number } | void>({
      query: (params) => ({ url: EP.admin.ibs, params: params ?? undefined }),
      providesTags: ["Ib"],
    }),
    /** Each must already be that BDM's client. 409 if an IB of another BDM. */
    setBdmIbs: b.mutation<IbAssignment[], { id: number; ibUserIds: number[] }>({
      query: ({ id, ibUserIds }) => ({ url: EP.admin.bdmIbs(id), method: "PUT", body: { ibUserIds } }),
      invalidatesTags: ["Ib", "Client", "Audit"],
    }),
  }),
});

export const { useIbsQuery, useSetBdmIbsMutation } = adminIbsApi;
