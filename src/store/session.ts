/**
 * The signed-in session, kept in sessionStorage so a reload stays signed in
 * and closing the tab signs out. Passwords are never kept.
 */
/** ADMIN is the broker's main admin; BDM is a sub-admin the main admin adds. */
export type Role = "ADMIN" | "BDM";

/** Where each role lands after sign-in. */
export const HOME: Record<Role, string> = { ADMIN: "/admin", BDM: "/bdm" };

export interface SessionUser {
  id: number;
  name: string;
  username: string;
  role: Role;
  bdmId?: number;
  /** Every other call answers 403 PASSWORD_CHANGE_REQUIRED until it's changed. */
  mustChange: boolean;
}

export interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: SessionUser | null;
}

const KEY = "dc.admin.session.v2";
export const EMPTY: AuthState = { accessToken: null, refreshToken: null, user: null };

export function loadSession(): AuthState {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as AuthState | null;
    if (s?.accessToken && s.refreshToken && s.user) return s;
  } catch {
    /* no session */
  }
  return EMPTY;
}

export function saveSession(s: AuthState): void {
  try {
    if (s.accessToken) sessionStorage.setItem(KEY, JSON.stringify(s));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* lasts until reload */
  }
}
