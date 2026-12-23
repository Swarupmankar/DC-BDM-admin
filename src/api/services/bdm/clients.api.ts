import { api } from "../../api";
import { EP } from "../../endpoints";
import type { ClientFilters, ClientRow, ClientTradingAccount, CreateClientBody, CreatedClient, OpenAccountBody, Paged, ReferrerInput, SetPasswordBody, SetReferrerResult } from "../../types";

/** §6.5 The BDM's clients. */
export const bdmClientsApi = api.injectEndpoints({
  endpoints: (b) => ({
    myClients: b.query<Paged<ClientRow>, Omit<ClientFilters, "bdmId"> | void>({
      query: (params) => ({ url: EP.bdm.clients, params: params ?? undefined }),
      providesTags: ["Client"],
    }),
    addClient: b.mutation<CreatedClient, CreateClientBody>({
      query: (body) => ({ url: EP.bdm.clients, method: "POST", body }),
      invalidatesTags: ["Client", "Ib", "Audit"],
    }),
    /** Leverage comes from the account type. */
    openAccount: b.mutation<Pick<ClientTradingAccount, "id" | "tradingUsername">, { userId: number } & OpenAccountBody>({
      query: ({ userId, ...body }) => ({ url: EP.bdm.clientTradingAccounts(userId), method: "POST", body }),
      invalidatesTags: ["Client"],
    }),
    setReferrer: b.mutation<SetReferrerResult, { userId: number; referrer: ReferrerInput }>({
      query: ({ userId, referrer }) => ({ url: EP.bdm.clientReferrer(userId), method: "PUT", body: { referrer } }),
      invalidatesTags: ["Client", "Ib", "Audit"],
    }),
    /** Signs the client out everywhere. */
    setClientPassword: b.mutation<void, { userId: number } & SetPasswordBody>({
      query: ({ userId, ...body }) => ({ url: EP.bdm.clientPassword(userId), method: "POST", body }),
      invalidatesTags: ["Audit"],
    }),
  }),
});

export const { useMyClientsQuery, useAddClientMutation, useOpenAccountMutation, useSetReferrerMutation, useSetClientPasswordMutation } = bdmClientsApi;
