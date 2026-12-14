import { api } from "../../api";
import { EP } from "../../endpoints";
import { toFormData } from "../../formData";
import type { PaymentMethod, PaymentMethodBody, PaymentMethodPatch } from "../../types";

/** §6.3 The BDM's payment methods. Changes are live for clients at once. */
export const bdmPaymentMethodsApi = api.injectEndpoints({
  endpoints: (b) => ({
    myPaymentMethods: b.query<PaymentMethod[], void>({ query: () => EP.bdm.paymentMethods, providesTags: ["PaymentMethod"] }),
    addPaymentMethod: b.mutation<PaymentMethod, PaymentMethodBody>({
      query: (body) => ({ url: EP.bdm.paymentMethods, method: "POST", body }),
      invalidatesTags: ["PaymentMethod", "Audit"],
    }),
    /** 403 when turning on a method the admin switched off. */
    editPaymentMethod: b.mutation<PaymentMethod, { id: number } & PaymentMethodPatch>({
      query: ({ id, ...body }) => ({ url: EP.bdm.paymentMethod(id), method: "PATCH", body }),
      invalidatesTags: ["PaymentMethod", "Audit"],
    }),
    deletePaymentMethod: b.mutation<void, number>({
      query: (id) => ({ url: EP.bdm.paymentMethod(id), method: "DELETE" }),
      invalidatesTags: ["PaymentMethod", "Audit"],
    }),
    /** UPI only. PNG or JPG, 1 MB or less. */
    uploadQr: b.mutation<{ qrImageUrl: string }, { id: number; image: File }>({
      query: ({ id, image }) => ({ url: EP.bdm.paymentMethodQr(id), method: "POST", body: toFormData({ image }) }),
      invalidatesTags: ["PaymentMethod", "Audit"],
    }),
  }),
});

export const {
  useMyPaymentMethodsQuery,
  useAddPaymentMethodMutation,
  useEditPaymentMethodMutation,
  useDeletePaymentMethodMutation,
  useUploadQrMutation,
} = bdmPaymentMethodsApi;
