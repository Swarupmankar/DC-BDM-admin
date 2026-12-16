# Dream Capital admin (BDM model)

The admin site for a BDM broker: one app with two menus.

- **Main admin**: Dashboard, BDMs (and one BDM's page), Top-ups, Money back, Clients, Deposits and withdrawals, Trades, Payment methods, Settlements, Audit log, Settings.
- **BDM** (sub-admin): My desk, Requests, Clients, IBs and rates, Trades, Revenue, Payment methods, Platform money, Profile.

It talks to the real backend (`xnoma-fx-ts-backend-server`, branch `new_broker_related_changes`). The API contract is **BDM_FRONTEND_INTEGRATION.md**; where it and the older Developer Guide differ, the integration doc wins.

## Run it

Copy `.env.example` to `.env.local` and set the backend URL, including `/v1`. Never commit env files.

```bash
npm install
npm run dev
```

Then open http://localhost:5196 and sign in with a broker username (main admin) or a BDM username. The app is only for brokers created with `model: "BDM"`; a standard broker's admin is refused at sign-in.

```bash
npm run build   # typecheck + build into dist/
npm test        # vitest: auth refresh/sign-out flow, password rule, money display
```

The sample-data build that came before this is in `backup-before-live-api-2026-12-11.zip`.

## Not connected yet

- **Account types** (main admin menu, tagged "Preview"): the screens are built to match the Movement Markets admin (`/broker/plans/*`), but this backend doesn't have them yet. While `ACCOUNT_TYPES_LIVE` in `src/api/config.ts` is `false`, the page shows a notice, loads nothing and saves nothing. Set it to `true` when the backend is ready.
- **Weekly settlement** (preview): each BDM can be settled monthly or weekly (Monday to Sunday, cut at month ends). Weekly rows and periods the backend sends are always shown; the admin's "Change" button and the "Settled" choice when adding a BDM stay off until `VITE_WEEKLY_SETTLEMENT_LIVE=true` is set in `.env.local`. See `BACKEND_NOTES_WEEKLY_SETTLEMENT.md` for what the backend needs.

## The API layer (`src/api/`)

One RTK Query instance; each area injects its own endpoints, so every file has one job.

| File | What |
|---|---|
| `config.ts` | Base URL, cache time, badge polling interval. |
| `endpoints.ts` | Every backend path in one place (`EP.admin.*`, `EP.bdm.*`, `EP.auth.*`). |
| `tags.ts` | Cache tags per resource; `MONEY_MOVED` lists what any platform-money change refreshes. |
| `baseQuery.ts` | Bearer token, refresh on 401 (one shared refresh, then retry once), sign-out when that fails, 403 `PASSWORD_CHANGE_REQUIRED` handling, error normalising. |
| `errors.ts` | `errorMessage`, `isConflict` (409), `isNotReady` (503), `isNotFound` (404). |
| `formData.ts` | Multipart bodies for uploads (top-up proofs, QR images). |
| `api.ts` | The empty `createApi`: refetch on focus and reconnect, 60 s cache. |
| `types/` | Request and response shapes per domain, exactly as the integration doc gives them. Money is a decimal string. |
| `services/auth.api.ts`, `meta.api.ts` | Sign-in, sign-out, own password; account types and symbols. |
| `services/admin/*.api.ts` | Main admin: dashboard, BDMs, money, payment methods, requests, clients, trades, IBs, revenue, audit, settings. |
| `services/bdm/*.api.ts` | BDM: desk, money, payment methods, requests, clients, IBs, trades, revenue. |
| `index.ts` | One import for screens: `import { useBdmsQuery, errorMessage } from "@/api"`. |

### Auth

- The session (access and refresh tokens, who is signed in) is in `src/store/`: `session.ts` (sessionStorage), `authSlice.ts` (actions), `index.ts` (store). Closing the tab signs out.
- **401** on any call: one refresh with the refresh token, then the call is retried. If the refresh fails, the session is cleared and the router sends the user to `/sign-in`. The cache is reset so the next user never sees the last one's data.
- **403** never signs out. `PASSWORD_CHANGE_REQUIRED` replaces every page with the password change; the change answers new tokens, which replace the stored ones.
- Sign-out also calls `POST /broker/auth/logout`.

### Freshness

- A mutation refreshes only the tags it changes; money moves refresh balances, ledgers, the dashboard, the admin's check and the audit log together.
- Queries refetch on window focus and reconnect. The BDM's waiting-requests badge and the admin dashboard poll every 30 s.
- Money is never shown before the server confirms it (no optimistic updates).

## Where things are

| Path | What |
|---|---|
| `src/api/` | API layer (above). |
| `src/store/` | Session and Redux store. |
| `src/domain/money.ts` | Money formatting (takes decimal strings), IST months, the 7-day rule, password and IFSC/UPI/wallet checks. |
| `src/pages/admin/`, `src/pages/bdm/` | The two menus' pages. |
| `src/components/shared/` | Tables used by both menus (requests, ledger, trades, revenue, payment methods). |
| `src/components/ui/` | shadcn/Radix building blocks. |

Stack: React 18, TypeScript, Vite 5, Tailwind 3, shadcn/Radix, RTK Query, react-router 6. Dream Capital look: dark by default (orange #FF8C27 on #050505), light theme in the header; fonts Plus Jakarta Sans and Poppins.
