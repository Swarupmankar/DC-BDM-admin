> **Superseded 11 Dec 2026.** This describes the sample-data build. The app now uses the real backend; see README.md and BDM_FRONTEND_INTEGRATION.md.

# Hand-over: Dream Capital BDM admin (frontend on sample data)

Written 7 Dec 2026, updated 8 Dec 2026. Source of truth: the Claude Doc "Dream Capital BDM Admin: Developer Guide" (rev 89, 51 decisions). This file lists what the build added beyond the guide and records how the 15 questions, the one raised after them and decisions 50–51 were settled. Decisions 47–49 (a separate IB portal copy, only the BDM opens trading accounts, an email code on withdrawals) need nothing in this app.

## State

- Frontend only, React 18 + TypeScript + Vite. Runs on sample data in the browser; no network calls to any backend. See [README.md](README.md) to run it (port 5196).
- Not a git repository yet: nothing is committed. Never commit `.env*` files or `.claude/`.
- `npm test` (21 tests) covers:
  - the guide's worked example, with exact numbers, through the endpoints
  - a replay of the full sample that must balance for every BDM
  - BDM scoping (403/404) and reference reuse
  - each decision settled on 8 Dec 2026, including decisions 46, 50 and 51 (`src/sample/decisions.test.ts`)
  - every crypto wallet address in both sample data sets fitting its network
  - the demo tools' worked-example steps
- The tests pass with the machine set to IST, UTC, Los Angeles and UTC+14, so nothing depends on the browser's time zone.
- Sample data saved in a browser by an earlier build starts fresh: the stored shape changed (version 3, for `recordedBy` on top-ups).

## Endpoints the build added

The guide lists the first eight; the ninth was added for decision 50. Same base paths and the same auth rules (admin endpoints are 403 for a BDM token; a BDM only ever sees their own network).

| Method | Path | Why |
|---|---|---|
| GET | `/broker/bdms/:id` | One BDM's page: profile, `left`, `belowZeroSince`, share % and its history, IBs, login status. |
| GET | `/broker/payment-methods` | Every BDM's methods with their change history, for the admin's Payment methods page. |
| GET | `/broker/ibs` | `bdmId?`. Every IB with its current BDM, for "Give IBs to BDMs". |
| POST | `/broker/settlements/rerun` | `{ bdmId, month }`. Failed months only: 409 if the month already settled, 400 if it never ran. |
| GET | `/broker/bdm/topups` | The BDM's own top-ups and their status. |
| GET | `/broker/bdm/money-back` | The BDM's own money-back requests and their status. |
| POST | `/broker/bdm/password` | `{ currentPassword, password }`. Changes the BDM's own password and clears "must change". |
| GET | `/broker/meta` | Account types and symbols, for the IB rates grid and "open trading account". |
| POST | `/broker/bdms/:id/topups` | Decision 50. Admin only. `{ amountUsd, currency?, amountLocal?, method, reference, proof? }`, with the same checks as the BDM's own top-up (`currency` defaults to USD). It records money Dream Capital already received, already `CONFIRMED`, and writes the TOPUP ledger line in the same transaction. It works for a deactivated BDM and doesn't reactivate them. Answers the top-up. |

Smaller additions to listed endpoints, for the backend team to confirm:

- **Login.** `POST /broker/auth/login` returns `user.mustChange`, so the app can show the password change at once. In sample mode it takes `{ demoUserId }` (the demo picker); live mode sends `{ username, password }` as the guide says.
- **Forced password change.** The 403 sent while a password must change has `{ message, code: "PASSWORD_CHANGE_REQUIRED" }`. The app watches for that code.
- **Settlements.** `GET /broker/settlements` returns one array of rows, each with `status` (`done` | `failed`) and `error`.
- **Moving clients.** `POST /broker/bdms/:id/move-clients` answers `{ clients, requests, balanceUsd }`.
- **The admin's check.** `GET /broker/bdms/:id/check` adds `balancesMovedIn` and `balancesMovedOut`.
- **Crypto requests.** Request rows carry `asset` and `network`. A withdrawal names them; a crypto deposit copies them from the BDM's method when it is sent. `client_requests` needs both columns. A crypto withdrawal's address gets the same network check as a payment method (decision 46); spaces are taken out before it is checked and stored.
- **Default share.** `GET /broker/settings/default-share` also returns `setBy` and `setAt`, so Settings can show who last changed it.
- **Top-ups.** Every top-up row carries `recordedBy` (a name) and `recordedByAdmin`. `bdm_topups` needs a `recorded_by` user id: the BDM, or the admin for decision 50.
- **Request filters.** `GET /broker/requests` also takes `userId`.
- **BDM request list.** `GET /broker/bdm/requests` returns `{ items, total, page, limit }`. Every request row carries a `late` flag.
- **Names.** Every list returns names next to ids (`bdmName`, `clientName`, `ibName`).

Sample-only endpoints, under `/sample/*`, never exist on the real server. They are:

- session options for the picker
- reset or switch the data set
- client transfers and trades, standing in for the client portal and the web terminal
- "settle a month now"

They are exempt from the forced-password 403, because they stand in for other systems.

## The 15 questions: settled 8 Dec 2026

| # | Question | Answer | In the build |
|---|---|---|---|
| 1 | Which approvals does below zero block? | **Every one**: deposit approvals, withdrawal approvals and direct credits (decision 28). | The server refuses all three with "You have −$X left. Top up first." The BDM's Approve buttons are disabled with a note. The full sample approves nothing for Imran while he's below zero: his client Zoya's USDC withdrawal waits. |
| 2 | Reactivating a BDM still below zero | **Kept as built**: a fresh 7 days (decision 33). | Unchanged. |
| 3 | IB commission for people a client referred before becoming an IB | **From the day they're made an IB**, for everyone they already referred. Earlier trades earn nothing (decision 34). | Commission goes to whoever referred the client, if that person is an IB now. Nobody has to be moved. In the full sample, Kabir became an IB 3 days ago and earns on Dev's trades from then. |
| 4 | Taking IB status away | **Kept as built**: referred clients keep the link, rates are kept, commission stops (decision 35). | Unchanged. A former IB now shows as "Client" under "Referred by". |
| 5 | Where IB commission lands | **Kept as built**: the IB's normal wallet. The IB portal's IB Wallet page is a history view (decision 36). | Unchanged. |
| 6 | Crypto withdrawals have no coin | **Add `asset` (USDT, USDC) and `network` (TRC20, ERC20, BEP20)**, both required for crypto (decision 41). | Validated by the server. The "starts with usdc" guess is gone. The coin and network show on request rows in both menus and in the demo tools' withdrawal form. |
| 7 | Time zone | **IST (Asia/Kolkata)** for month ends, "today" and the 24-hour late rule. Screens show IST (decision 38). | Every date and time is computed and shown in IST. Every page's footer says so. |
| 8 | The check after a client move | **Moving is admin-only and a last resort**, for a deactivated BDM. Each move records the client's balance; the check gets "balances moved in" and "balances moved out" (decision 40). | `bdm_client_moves` rows are recorded. The move needs a reason, shows a last-resort warning and asks to confirm. It's offered only on a deactivated BDM's page; the dashboard link is gone. Both BDMs balance on their own afterwards (tested). |
| 9 | Failed settlements | **Rows in `bdm_settlements`** with `status` and `error`; only a failed row can be rerun (decision 45). | The separate list is gone. A rerun fills the same row. The screens look the same. |
| 10 | Default share % | **The main admin can edit it** in Settings. It applies only to BDMs created after the change (decision 39). | Settings has the form. It also prefills the "Add BDM" dialog. |
| 11 | Rounding | **Kept as built**: cents, half away from zero, at each ledger line (decision 44). | Unchanged. |
| 12 | Dream Capital's payment details for a top-up | **No setting.** They're shared with BDMs outside the app (decision 37). | Unchanged: the dialog says "Pay Dream Capital first". |
| 13 | Several money-back requests at once | **A new request can't exceed `left` minus the requests already waiting.** It's checked again when the admin pays (decision 42). | The server checks both. The dialog shows how much can still be asked for. |
| 14 | Must-change password | **The server refuses every other call (403)** until it's changed (decision 43). | The sample server does, for BDMs and clients. The app shows a "Change your password first" page in place of every page; it replaces the banner. The change asks for the current password. |
| 15 | Web addresses | **Still to be decided** later. | Not needed for this build. |

### Choices made while building these

- **The current password can't be checked in the sample.** It keeps no passwords, so it accepts any current password that isn't empty and keeps nothing. The real server checks the hash.
- **Clients who must change their password are blocked too.** Decision 43 says "a user", so `/client/bdm/*` answers 403 for them. Kabir and Arnav are two such clients. The demo tools say so instead of offering their deposit and withdrawal forms.
- **Amit no longer has to change his password** in the worked example, so his steps go through.
- **A move needs at least one client.** It's refused for a BDM with no clients left.
- **A failed settlement row keeps the month's figures** worked out when it failed, with `ledgerId: null`. Revenue counts a month as settled only when its row is `done`.
- **"Referred by" shows what the referrer is now.** It says IB or Client; the stored referrer row never changes.

### The question raised while building: settled 8 Dec 2026

| Question | Answer | In the build |
|---|---|---|
| Should a crypto withdrawal's wallet address be checked against its network? | **Yes**, with the same check the payment methods use (decision 46). | `POST /client/bdm/withdrawal-requests` answers 400 for a wrong address, with the payment method's message (for example "A TRC20 address starts with T and has 34 characters."). It uses the same validator, `walletProblem` in `src/domain/money.ts`. The demo tools' withdrawal form shows the same message under the address field before anything is sent. |

Notes on this one:

- **The sample's wallet addresses already fit their networks.** That's 3 BDM methods (two TRC20, one ERC20) and 2 crypto withdrawals (Kabir's TRC20, Zoya's ERC20). A test now keeps it that way.
- **The 0x value on a TRC20 deposit row is a transaction reference, not an address.** It's Nikhil Rao's waiting $800 USDT deposit to Imran's TRC20 method, reference `0x4c1d…0f19`. It was left as it is. The other sample USDT references (crypto deposits, Sana's direct credit and the USDT top-ups) are 0x too. A real Tron transaction ID is 64 hex characters without the 0x.
- **Grammar fix in the shared validator:** "A BEP20 address…" (it said "An BEP20"). This also changes the payment-method message.

## Decisions 50 and 51: settled 8 Dec 2026

| # | Decision | In the build |
|---|---|---|
| 50 | A deactivated BDM can't sign in to record a top-up, so the main admin records it and confirms it in one step. Reactivating stays separate. | `POST /broker/bdms/:id/topups` (above). On a BDM's page, "Record a top-up" sits next to Reactivate in the deactivated note. It's also in the below-zero note and on the Platform money tab, for any BDM. The dialog says it's only for money Dream Capital already received. The Top-ups page and the BDM's own list mark these rows "Recorded by admin". Audit action: `TOPUP_RECORDED_BY_ADMIN`. Reaching $0 clears `belowZeroSince`, as any ledger line does. |
| 51 | A negative balance left after a move stays owed to Dream Capital and is collected outside the app. If it's never paid, the admin closes it with an admin correction and a reason, such as "Written off". | No change needed. The existing correction works on a deactivated BDM, both + and − (tested). After a move, a + correction brings the old BDM to $0 and their check still balances. |

Choices made for these:

- **The admin's dialog is the BDM's top-up dialog with admin wording.** It has the same fields and the same rupee conversion at today's rate: the screen works out the dollars, as the BDM's dialog does, and the server stores them. The button reads "Record and confirm".
- **Recording one for a deactivated BDM who is still below zero** clears below zero only if it reaches $0. If the admin later reactivates someone still below zero, they get a fresh 7 days (decision 33), as before.

## How the sample server works (for whoever builds the real one)

- `src/sample/engine.ts` is the rule book: every action the guide lists, with the same checks and error messages the real server should give (for example "You have $X left. Top up first.").
- Platform money is never stored: it's the last `balanceAfter` in the BDM's ledger. Each call runs as one transaction; if a check fails, nothing is written.
- On every call it first runs the time rules: deactivate a BDM 7 days after going below zero, and settle each finished month on the 1st (IST).
- `src/sample/seed.ts` builds the full sample by replaying about three months of events through the same rules, so every book balances. The worked example has its own small data set.

## Not in this app

The client portal, the IB portal and the web terminal are separate apps. The demo tools ("Sample data" label → Client tab) stand in for what clients do there, so the BDM screens have requests and trades to work with.
