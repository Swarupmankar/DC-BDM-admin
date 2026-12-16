import { api } from "../../api";
import { EP } from "../../endpoints";
import type {
  Bdm,
  BdmCheck,
  BdmDetail,
  BdmListItem,
  CreateBdmBody,
  MoveClientsBody,
  MoveClientsResult,
  SetBdmActiveBody,
  SetPasswordBody,
  SettleEvery,
  SettleEveryResult,
  ShareResult,
  UpdateBdmBody,
} from "../../types";

/** §5.2 BDMs, §5.6 moving clients, §5.7 the admin's check. */
export const adminBdmsApi = api.injectEndpoints({
  endpoints: (b) => ({
    bdms: b.query<BdmListItem[], void>({ query: () => EP.admin.bdms, providesTags: ["Bdm"] }),
    bdm: b.query<BdmDetail, number>({ query: (id) => EP.admin.bdm(id), providesTags: ["Bdm"] }),
    createBdm: b.mutation<Bdm & { percent: string }, CreateBdmBody>({
      query: (body) => ({ url: EP.admin.bdms, method: "POST", body }),
      invalidatesTags: ["Bdm", "Dashboard", "Audit"],
    }),
    updateBdm: b.mutation<Bdm, { id: number } & UpdateBdmBody>({
      query: ({ id, ...body }) => ({ url: EP.admin.bdm(id), method: "PATCH", body }),
      invalidatesTags: ["Bdm", "Audit"],
    }),
    /** Counts from next month. */
    setShare: b.mutation<ShareResult, { id: number; percent: number }>({
      query: ({ id, percent }) => ({ url: EP.admin.bdmShare(id), method: "PUT", body: { percent } }),
      invalidatesTags: ["Bdm", "Revenue", "Audit"],
    }),
    /** Weekly settlement (preview). Counts from next month, like a new %. */
    setSettleEvery: b.mutation<SettleEveryResult, { id: number; every: SettleEvery }>({
      query: ({ id, every }) => ({ url: EP.admin.bdmSettleEvery(id), method: "PUT", body: { every } }),
      invalidatesTags: ["Bdm", "Revenue", "Settlement", "Audit"],
    }),
    setBdmActive: b.mutation<Bdm, { id: number } & SetBdmActiveBody>({
      query: ({ id, ...body }) => ({ url: EP.admin.bdmActive(id), method: "POST", body }),
      invalidatesTags: ["Bdm", "Dashboard", "PaymentMethod", "Audit"],
    }),
    setBdmPassword: b.mutation<void, { id: number } & SetPasswordBody>({
      query: ({ id, ...body }) => ({ url: EP.admin.bdmPassword(id), method: "POST", body }),
      invalidatesTags: ["Bdm", "Audit"],
    }),
    /** Deactivated BDM only; 409 while clients have open trades or unsettled commission. */
    moveClients: b.mutation<MoveClientsResult, { id: number } & MoveClientsBody>({
      query: ({ id, ...body }) => ({ url: EP.admin.bdmMoveClients(id), method: "POST", body }),
      invalidatesTags: ["Bdm", "Client", "Ib", "Request", "Ledger", "Check", "Dashboard", "Audit"],
    }),
    bdmCheck: b.query<BdmCheck, number>({ query: (id) => EP.admin.bdmCheck(id), providesTags: ["Check"] }),
  }),
});

export const {
  useBdmsQuery,
  useBdmQuery,
  useCreateBdmMutation,
  useUpdateBdmMutation,
  useSetShareMutation,
  useSetSettleEveryMutation,
  useSetBdmActiveMutation,
  useSetBdmPasswordMutation,
  useMoveClientsMutation,
  useBdmCheckQuery,
} = adminBdmsApi;
