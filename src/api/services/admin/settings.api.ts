import { api } from "../../api";
import { EP } from "../../endpoints";
import type { BrokerFx, DefaultShare, FxSettings } from "../../types";

/** §5.2 default share; the rupee rate, which the main admin sets for all their BDMs. */
export const adminSettingsApi = api.injectEndpoints({
  endpoints: (b) => ({
    fx: b.query<BrokerFx, void>({ query: () => EP.admin.fx, providesTags: ["Settings"] }),
    /** Rupees per $1, 1 to 1000. Applies to new requests only; every BDM sees it at once. */
    setFx: b.mutation<FxSettings, { rate: number }>({
      query: ({ rate }) => ({ url: EP.admin.fx, method: "PUT", body: { currency: "INR", rate } }),
      invalidatesTags: ["Settings", "BdmMe", "Audit"],
    }),
    defaultShare: b.query<DefaultShare, void>({ query: () => EP.admin.defaultShare, providesTags: ["Settings"] }),
    /** Applies to BDMs created afterwards. */
    setDefaultShare: b.mutation<DefaultShare, { percent: number }>({
      query: (body) => ({ url: EP.admin.defaultShare, method: "PUT", body }),
      invalidatesTags: ["Settings", "Audit"],
    }),
  }),
});

export const { useFxQuery, useSetFxMutation, useDefaultShareQuery, useSetDefaultShareMutation } = adminSettingsApi;
