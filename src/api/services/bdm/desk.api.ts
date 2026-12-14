import { api } from "../../api";
import { EP } from "../../endpoints";
import type { BdmMe } from "../../types";

/** §6.1 The BDM's desk: balance, badges, this month. Poll it for the menu badge. */
export const bdmDeskApi = api.injectEndpoints({
  endpoints: (b) => ({
    me: b.query<BdmMe, void>({ query: () => EP.bdm.me, providesTags: ["BdmMe"] }),
  }),
});

export const { useMeQuery } = bdmDeskApi;
