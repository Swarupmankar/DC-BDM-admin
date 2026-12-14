import { api } from "../../api";
import { EP } from "../../endpoints";
import type { AuditFilters, AuditLine, Paged } from "../../types";

/** §5.8 Read-only audit log. */
export const adminAuditApi = api.injectEndpoints({
  endpoints: (b) => ({
    audit: b.query<Paged<AuditLine>, AuditFilters>({
      query: (params) => ({ url: EP.admin.audit, params }),
      providesTags: ["Audit"],
    }),
  }),
});

export const { useAuditQuery } = adminAuditApi;
