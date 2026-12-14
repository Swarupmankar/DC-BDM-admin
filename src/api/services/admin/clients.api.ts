import { api } from "../../api";
import { EP } from "../../endpoints";
import type { ClientFilters, ClientRow, Paged, SetPasswordBody } from "../../types";

/** §5.6 Every BDM's clients. */
export const adminClientsApi = api.injectEndpoints({
  endpoints: (b) => ({
    clients: b.query<Paged<ClientRow>, ClientFilters>({
      query: (params) => ({ url: EP.admin.clients, params }),
      providesTags: ["Client"],
    }),
    /** Signs the client out everywhere. */
    setClientPasswordAdmin: b.mutation<void, { userId: number } & SetPasswordBody>({
      query: ({ userId, ...body }) => ({ url: EP.admin.clientPassword(userId), method: "POST", body }),
      invalidatesTags: ["Audit"],
    }),
  }),
});

export const { useClientsQuery, useSetClientPasswordAdminMutation } = adminClientsApi;
