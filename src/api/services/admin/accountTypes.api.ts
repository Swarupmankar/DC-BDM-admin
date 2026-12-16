import { api } from "../../api";
import { EP } from "../../endpoints";
import type { BrokerPlan, PlanBody, PlanResponse } from "../../types";

/**
 * Account types ("plans"): what a trading account is opened on. Main admin only.
 * Any change also refreshes /broker/meta, which feeds the BDMs' dropdowns.
 */
export const adminAccountTypesApi = api.injectEndpoints({
  endpoints: (b) => ({
    accountTypes: b.query<BrokerPlan[], void>({
      query: () => EP.admin.plans,
      transformResponse: (r: { templates?: BrokerPlan[] }) => r.templates ?? [],
      providesTags: ["Plan"],
    }),
    createAccountType: b.mutation<PlanResponse, PlanBody>({
      query: (body) => ({ url: EP.admin.planCreate, method: "POST", body }),
      invalidatesTags: ["Plan", "Meta", "Audit"],
    }),
    updateAccountType: b.mutation<PlanResponse, { id: number; body: PlanBody }>({
      query: ({ id, body }) => ({ url: EP.admin.planUpdate(id), method: "PUT", body }),
      invalidatesTags: ["Plan", "Meta", "Audit"],
    }),
    toggleAccountType: b.mutation<PlanResponse, number>({
      query: (id) => ({ url: EP.admin.planToggle(id), method: "PATCH" }),
      invalidatesTags: ["Plan", "Meta", "Audit"],
    }),
    deleteAccountType: b.mutation<{ message: string }, number>({
      query: (id) => ({ url: EP.admin.planDelete(id), method: "DELETE" }),
      // Trading accounts open on it block the delete; the server only says "Invalid reference relationship".
      transformErrorResponse: (e) =>
        e.status === 400 && /reference relationship/i.test(String((e.data as { message?: string } | undefined)?.message))
          ? { ...e, data: { message: "Trading accounts are open on this type, so it can't be deleted. Deactivate it instead: no new accounts can be opened on it." } }
          : e,
      invalidatesTags: ["Plan", "Meta", "Audit"],
    }),
  }),
});

export const { useAccountTypesQuery, useCreateAccountTypeMutation, useUpdateAccountTypeMutation, useToggleAccountTypeMutation, useDeleteAccountTypeMutation } = adminAccountTypesApi;
