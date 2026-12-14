import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQuery } from "./baseQuery";
import { CACHE_SECONDS } from "./config";
import { TAGS } from "./tags";

/**
 * The one RTK Query instance. It has no endpoints of its own: each file in
 * ./services injects its group, so every area lives in its own file.
 */
export const api = createApi({
  reducerPath: "api",
  baseQuery,
  tagTypes: TAGS,
  keepUnusedDataFor: CACHE_SECONDS,
  refetchOnFocus: true,
  refetchOnReconnect: true,
  endpoints: () => ({}),
});
