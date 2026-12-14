import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { LoginResponse, TokenPair } from "@/api/types";
import { EMPTY, loadSession, type AuthState, type SessionUser } from "./session";

function userFrom(res: LoginResponse): SessionUser {
  return res.role === "BROKER"
    ? { id: res.broker.id, name: res.broker.name, username: res.broker.username, role: "ADMIN", mustChange: res.mustChangePassword }
    : { id: res.bdm.id, name: res.bdm.name, username: res.bdm.username, role: "BDM", bdmId: res.bdmId, mustChange: res.mustChangePassword };
}

const authSlice = createSlice({
  name: "auth",
  initialState: loadSession,
  reducers: {
    signedIn(_s, a: PayloadAction<LoginResponse>) {
      return { accessToken: a.payload.tokens.access.token, refreshToken: a.payload.tokens.refresh.token, user: userFrom(a.payload) };
    },
    tokensRefreshed(s, a: PayloadAction<TokenPair>) {
      s.accessToken = a.payload.access.token;
      s.refreshToken = a.payload.refresh.token;
    },
    /** The server answered 403 PASSWORD_CHANGE_REQUIRED. */
    mustChangeDetected(s) {
      if (s.user) s.user.mustChange = true;
    },
    /** The BDM changed their own password: older sessions ended, these tokens replace them. */
    passwordChanged(s, a: PayloadAction<TokenPair>) {
      s.accessToken = a.payload.access.token;
      s.refreshToken = a.payload.refresh.token;
      if (s.user) s.user.mustChange = false;
    },
    signedOut: (): AuthState => EMPTY,
  },
});

export const { signedIn, tokensRefreshed, mustChangeDetected, passwordChanged, signedOut } = authSlice.actions;
export const authReducer = authSlice.reducer;
