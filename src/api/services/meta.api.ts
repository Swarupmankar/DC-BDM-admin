import { api } from "../api";
import { EP } from "../endpoints";
import type { Meta } from "../types";

/** Account types and symbols for dropdowns. Main admin or BDM token. Rarely changes, so cached for an hour. */
export const metaApi = api.injectEndpoints({
  endpoints: (b) => ({
    meta: b.query<Meta, void>({ query: () => EP.meta, providesTags: ["Meta"], keepUnusedDataFor: 3600 }),
  }),
});

export const { useMetaQuery } = metaApi;
