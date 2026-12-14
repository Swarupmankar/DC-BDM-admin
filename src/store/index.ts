import { configureStore, createListenerMiddleware } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import { useDispatch, useSelector, type TypedUseSelectorHook } from "react-redux";
import { api } from "@/api/api";
import { authReducer, signedIn, signedOut } from "./authSlice";
import { saveSession } from "./session";

// A new or ended session must never show the previous user's cached data.
const listener = createListenerMiddleware();
listener.startListening({
  predicate: (a) => signedOut.match(a) || signedIn.match(a),
  effect: (_a, { dispatch }) => {
    dispatch(api.util.resetApiState());
  },
});

export const store = configureStore({
  reducer: { auth: authReducer, [api.reducerPath]: api.reducer },
  middleware: (gdm) => gdm().prepend(listener.middleware).concat(api.middleware),
});

// Persist only when the auth state object changes.
let lastAuth = store.getState().auth;
store.subscribe(() => {
  const auth = store.getState().auth;
  if (auth !== lastAuth) saveSession((lastAuth = auth));
});

// Refetch on window focus and when the network comes back.
setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
export const useSession = () => useAppSelector((s) => s.auth);

export * from "./authSlice";
export { HOME } from "./session";
export type { Role, SessionUser } from "./session";
