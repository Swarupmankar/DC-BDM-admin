import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// config.ts reads the base URL when it loads, so set it before importing anything.
vi.stubEnv("VITE_API_BASE_URL", "http://api.test/v1");

type Reply = { status: number; body?: unknown };
let replies: Record<string, Reply[]> = {};
const calls: { url: string; auth: string | null }[] = [];

function mockFetch() {
  vi.stubGlobal("fetch", async (input: Request) => {
    const path = new URL(input.url).pathname.replace("/v1", "");
    calls.push({ url: path, auth: input.headers.get("Authorization") });
    const r = replies[path]?.shift() ?? { status: 500, body: { message: "unexpected call" } };
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status, headers: { "Content-Type": "application/json" } });
  });
}

const tokens = (n: number) => ({ access: { token: `a${n}`, expires: "" }, refresh: { token: `r${n}`, expires: "" } });
const bdmLogin = { role: "BDM", bdmId: 3, mustChangePassword: false, bdm: { id: 3, brokerId: 1, username: "rohan", name: "Rohan", email: "r@x", phone: null, mustChangePassword: false }, tokens: tokens(1) } as const;

let mod: typeof import("@/store") & typeof import("@/api");
beforeAll(async () => {
  mod = { ...(await import("@/store")), ...(await import("@/api")) };
});
afterEach(() => {
  replies = {};
  calls.length = 0;
  vi.unstubAllGlobals();
});

async function signIn() {
  mod.store.dispatch(mod.signedIn(bdmLogin as never));
  // resetApiState runs on sign-in; let it settle.
  await Promise.resolve();
}

describe("baseQuery auth", () => {
  it("refreshes once on 401 and retries with the new token", async () => {
    mockFetch();
    await signIn();
    replies = { "/broker/bdm/me": [{ status: 401 }, { status: 200, body: { id: 3 } }], "/broker/auth/refresh-tokens": [{ status: 200, body: tokens(2) }] };
    const res = await mod.store.dispatch(mod.bdmDeskApi.endpoints.me.initiate(undefined, { forceRefetch: true }));
    expect(res.data).toEqual({ id: 3 });
    expect(calls.map((c) => c.url)).toEqual(["/broker/bdm/me", "/broker/auth/refresh-tokens", "/broker/bdm/me"]);
    expect(calls[2].auth).toBe("Bearer a2");
    expect(mod.store.getState().auth.accessToken).toBe("a2");
  });

  it("signs out when the refresh fails (the router then shows sign-in; the cache is cleared)", async () => {
    mockFetch();
    await signIn();
    replies = { "/broker/bdm/me": [{ status: 401 }], "/broker/auth/refresh-tokens": [{ status: 401, body: { code: 401, message: "Please authenticate" } }] };
    await mod.store.dispatch(mod.bdmDeskApi.endpoints.me.initiate(undefined, { forceRefetch: true }));
    expect(mod.store.getState().auth.user).toBeNull();
  });

  it("runs one refresh for many calls that hit 401 together", async () => {
    mockFetch();
    await signIn();
    replies = {
      "/broker/bdm/me": [{ status: 401 }, { status: 200, body: { id: 3 } }],
      "/broker/bdm/ibs": [{ status: 401 }, { status: 200, body: [] }],
      "/broker/auth/refresh-tokens": [{ status: 200, body: tokens(2) }],
    };
    await Promise.all([
      mod.store.dispatch(mod.bdmDeskApi.endpoints.me.initiate(undefined, { forceRefetch: true })),
      mod.store.dispatch(mod.bdmIbsApi.endpoints.myIbs.initiate(undefined, { forceRefetch: true })),
    ]);
    expect(calls.filter((c) => c.url === "/broker/auth/refresh-tokens")).toHaveLength(1);
    expect(mod.store.getState().auth.user).not.toBeNull();
  });

  it("keeps the session on 403 and flags a forced password change", async () => {
    mockFetch();
    await signIn();
    replies = { "/broker/bdm/me": [{ status: 403, body: { code: "PASSWORD_CHANGE_REQUIRED", message: "Change your password to continue" } }] };
    const res = await mod.store.dispatch(mod.bdmDeskApi.endpoints.me.initiate(undefined, { forceRefetch: true }));
    expect(res.error).toMatchObject({ status: 403, data: { message: "Change your password to continue" } });
    expect(mod.store.getState().auth.user?.mustChange).toBe(true);
  });
});
