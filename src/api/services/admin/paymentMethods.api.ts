import { api } from "../../api";
import { EP } from "../../endpoints";
import type { AdminOffBody, AdminPaymentMethod, PaymentMethod } from "../../types";

/** §5.4 Every BDM's methods (removed ones included) with their change log; the admin's off switch. */
export const adminPaymentMethodsApi = api.injectEndpoints({
  endpoints: (b) => ({
    adminPaymentMethods: b.query<AdminPaymentMethod[], { bdmId?: number } | void>({
      query: (params) => ({ url: EP.admin.paymentMethods, params: params ?? undefined }),
      providesTags: ["PaymentMethod"],
    }),
    adminSwitchMethod: b.mutation<PaymentMethod, { id: number } & AdminOffBody>({
      query: ({ id, ...body }) => ({ url: EP.admin.paymentMethodAdminOff(id), method: "POST", body }),
      invalidatesTags: ["PaymentMethod", "Audit"],
    }),
  }),
});

export const { useAdminPaymentMethodsQuery, useAdminSwitchMethodMutation } = adminPaymentMethodsApi;
