import { api } from "../api";
import { EP } from "../endpoints";
import type { ChangeOwnPasswordBody, ChangeOwnPasswordResponse, LoginBody, LoginResponse } from "../types";

/** Sign-in for the main admin and BDMs (one form), sign-out, and the BDM's own password (§3.1, §6.1). */
export const authApi = api.injectEndpoints({
  endpoints: (b) => ({
    login: b.mutation<LoginResponse, LoginBody>({
      query: (body) => ({ url: EP.auth.login, method: "POST", body }),
    }),
    logout: b.mutation<void, { refreshToken: string }>({
      query: (body) => ({ url: EP.auth.logout, method: "POST", body }),
    }),
    /** Works while the password must change. Answers new tokens that replace the stored ones. */
    changeMyPassword: b.mutation<ChangeOwnPasswordResponse, ChangeOwnPasswordBody>({
      query: (body) => ({ url: EP.bdm.password, method: "POST", body }),
    }),
  }),
});

export const { useLoginMutation, useLogoutMutation, useChangeMyPasswordMutation } = authApi;
