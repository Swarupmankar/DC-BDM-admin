import { api } from "../../api";
import { EP } from "../../endpoints";
import type { AdminDashboard } from "../../types";

/** §5.1 */
export const adminDashboardApi = api.injectEndpoints({
  endpoints: (b) => ({
    adminDashboard: b.query<AdminDashboard, void>({ query: () => EP.admin.dashboard, providesTags: ["Dashboard"] }),
  }),
});

export const { useAdminDashboardQuery } = adminDashboardApi;
