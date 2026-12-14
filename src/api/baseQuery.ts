import { fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from "@reduxjs/toolkit/query/react";
import { mustChangeDetected, signedOut, tokensRefreshed } from "@/store/authSlice";
import type { AuthState } from "@/store/session";
import { API_BASE_URL } from "./config";
import { EP } from "./endpoints";
import { PASSWORD_CHANGE_REQUIRED, type ApiError, type TokenPair } from "./types";

type State = { auth: AuthState };
type Api = Parameters<BaseQueryFn>[1];

const raw = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  timeout: 30_000,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as State).auth.accessToken;
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return headers;
  },
});

/** Calls that must never trigger a refresh: they are the sign-in itself. */
const NO_REAUTH = new Set<string>([EP.auth.login, EP.auth.refresh, EP.auth.logout]);

/**
 * One refresh at a time: when ten calls hit 401 together, they all wait on the
 * same refresh and then retry once.
 */
let refreshing: Promise<boolean> | null = null;

async function refresh(api: Api, extra: object): Promise<boolean> {
  const refreshToken = (api.getState() as State).auth.refreshToken;
  if (!refreshToken) return false;
  const res = await raw({ url: EP.auth.refresh, method: "POST", body: { refreshToken } }, api, extra);
  if (!res.data) return false;
  api.dispatch(tokensRefreshed(res.data as TokenPair));
  return true;
}

function normalise(e: FetchBaseQueryError): ApiError {
  if (typeof e.status === "number") {
    const d = e.data as { message?: string; code?: string | number } | undefined;
    return { status: e.status, data: { message: d?.message ?? `The server answered ${e.status}.`, code: d?.code } };
  }
  if (e.status === "TIMEOUT_ERROR") return { status: 0, data: { message: "The server took too long to answer. Try again." } };
  if (e.status === "FETCH_ERROR") return { status: 0, data: { message: "Can't reach the server. Check your connection." } };
  return { status: 0, data: { message: "The server's answer couldn't be read." } };
}

/**
 * Bearer token → on 401, refresh once and retry → still 401, or nothing to
 * refresh with → sign out, which sends the user to /sign-in.
 * A 403 never signs out; PASSWORD_CHANGE_REQUIRED opens the password change.
 */
export const baseQuery: BaseQueryFn<string | FetchArgs, unknown, ApiError> = async (args, api, extra) => {
  const url = typeof args === "string" ? args : args.url;
  let res = await raw(args, api, extra as object);

  if (res.error?.status === 401 && !NO_REAUTH.has(url)) {
    if ((api.getState() as State).auth.accessToken) {
      refreshing ??= refresh(api, extra as object).finally(() => (refreshing = null));
      if (await refreshing) res = await raw(args, api, extra as object);
    }
    if (res.error?.status === 401) {
      api.dispatch(signedOut());
      return { error: { status: 401, data: { message: "Your session ended. Sign in again." } } };
    }
  }

  if (res.error) {
    const err = normalise(res.error);
    if (err.status === 403 && err.data.code === PASSWORD_CHANGE_REQUIRED) api.dispatch(mustChangeDetected());
    return { error: err };
  }
  return { data: res.data };
};
