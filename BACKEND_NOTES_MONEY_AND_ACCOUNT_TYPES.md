# BDM admin: money changes and account types, backend notes

15 Dec 2026

## Summary

The admin app now lets the main admin give, set or remove a BDM's platform money, each with a required reason. It uses the existing corrections endpoint, so no new backend work is needed to ship it. Two changes went to `main` of `DC-BDM-admin` on 15 Dec 2026:

| Change | Commit | Backend needed |
| --- | --- | --- |
| Give, set and remove a BDM's platform money | `0c4f25c` | Nothing new. Uses `POST /broker/bdms/:bdmId/corrections`. A dedicated "set balance" endpoint is recommended (see below). |
| Account types page (main admin) | `cb8861f` | `/broker/plans/*` working for BDM-model brokers. The page is switched off until then. |

The BDM's own top-up request is unchanged: the BDM pays Dream Capital outside the app, sends a request, and the admin confirms or rejects it.

What we need from the backend team: confirm the logging below, decide on a set-balance endpoint, and confirm when the plans endpoints are ready for BDM brokers.

## How the money moves

Every hand change to platform money writes a ledger line and an audit line.

```mermaid
flowchart TD
  subgraph BDM["BDM asks for a top-up"]
    A1["1. BDM sends a top-up request<br/>Pays Dream Capital outside the app first<br/>POST /broker/bdm/topups"] --> A2["2. Admin confirms or rejects<br/>POST /broker/topups/:id/confirm<br/>A reject changes no money"]
  end
  subgraph ADMIN["Admin changes it directly"]
    B1["1. Admin picks give, set or remove<br/>A reason is required every time<br/>Set reads GET /broker/bdms/:id first"] --> B2["2. App sends one correction<br/>POST /broker/bdms/:id/corrections<br/>CREDIT or DEBIT; set sends the difference"]
  end
  A2 -->|confirmed| T["3. Backend: one database transaction<br/>Lock the BDM row and change the balance<br/>Write the ledger line and the audit line"]
  B2 --> T
  T --> L["Ledger line<br/>kind TOPUP or ADMIN_CORRECTION<br/>note = the reason, plus balanceAfter<br/>createdBy broker:#lt;id#gt;"]
  T --> AU["Audit line<br/>TOPUP_CONFIRMED or BDM_ADMIN_CORRECTION<br/>before and after: balance, amount, reason<br/>actorRole BROKER, actorId"]
  L --> S["Shown in: the admin's BDM ledger, the BDM's own ledger, the audit log, the admin's check"]
  AU --> S
```

Both paths end in the same backend transaction: the balance changes, and a ledger line and an audit line are written together.

## API calls the admin app makes

Give, set and remove all end in one call to the corrections endpoint. Paths start after `/v1`.

| Action | Who | Call | Body |
| --- | --- | --- | --- |
| Give money | Main admin | `POST /broker/bdms/:bdmId/corrections` | `{ "direction": "CREDIT", "amountUsd": 250, "reason": "Advance agreed for December" }` |
| Remove money | Main admin | `POST /broker/bdms/:bdmId/corrections` | `{ "direction": "DEBIT", "amountUsd": 100, "reason": "Top-up of 3 Dec entered $100 too high" }` |
| Set balance | Main admin | `GET /broker/bdms/:bdmId`, then `POST /broker/bdms/:bdmId/corrections` | The difference from the balance just read. Example, $504.95 to $1,000: `{ "direction": "CREDIT", "amountUsd": 495.05, "reason": "Set balance to $1,000.00 (was $504.95): Opening balance agreed" }` |
| Request a top-up | BDM | `POST /broker/bdm/topups` (multipart) | Unchanged |
| Confirm or reject a top-up | Main admin | `POST /broker/topups/:topupId/confirm` or `/reject` | Unchanged |
| Record a top-up already received | Main admin | `POST /broker/bdms/:bdmId/topups` (multipart) | Unchanged |

Checks the app makes before sending:

- Give and remove need an amount above $0, rounded to cents. Set takes $0 or more.
- A reason is required every time. Set sends nothing when the new balance equals the current one.
- Remove may take a BDM below zero. The app warns, then sends it, since the guide says corrections may go below zero.

After a change the app refetches the dashboard, the BDM, the ledger, the admin's check and the audit log.

## Set balance: today and a safer version

Set works today, but it can land on the wrong figure if the balance moves while the admin is typing. The app reads the balance when the dialog opens and sends the difference, so anything in between is not counted.

Example: the dialog opens at $504.95 and the admin types $1,000. Meanwhile the BDM approves a $100 deposit, so the balance is $404.95. The app still sends +$495.05, and the BDM ends at $900.00, not $1,000.00.

Proposed fix: let the corrections endpoint take an optional expected balance and refuse when it no longer matches.

```json
POST /broker/bdms/:bdmId/corrections
{ "direction": "CREDIT", "amountUsd": 495.05, "reason": "Set balance to $1,000.00 (was $504.95): Opening balance agreed",
  "expectedBalanceUsd": "504.95" }
```

- Lock the BDM's balance row, compare it with `expectedBalanceUsd`, then write the ledger line in the same transaction.
- On a mismatch, answer 409 with the current balance, for example "The balance is now $404.95". The app then shows the new figure and asks again.
- Without `expectedBalanceUsd`, behave as today, so give and remove are unaffected.

The app switches to this as soon as it exists; it is a one-line change on our side.

## What must be logged

Every give, set and remove must leave one ledger line and one audit line, written in the same transaction as the balance change. The app reads these fields; please confirm each is filled.

| Record | Field | Expected value | Shown in the app as |
| --- | --- | --- | --- |
| Ledger line | `kind` | `ADMIN_CORRECTION` | "Admin change" |
| Ledger line | `amountUsd`, `direction` | Positive amount, `1` for give, `-1` for remove | +$250.00 or −$100.00 |
| Ledger line | `balanceAfter` | Balance right after this line | Balance after |
| Ledger line | `note` | The reason exactly as sent, including the "Set balance to …" prefix | Reference / note |
| Ledger line | `createdBy` | `broker:<id>` | "Admin" |
| Audit line | `action` | `BDM_ADMIN_CORRECTION` | Audit log entry |
| Audit line | `actorRole`, `actorId` | `BROKER` and the admin's id | Who |
| Audit line | `before`, `after` | Balance before and after, plus amount, direction and reason | Change details |

The BDM sees the same ledger line in their own Platform money page, reason included. The admin's check counts these lines under `right.adminCorrections`.

## Account types page (switched off)

The main admin's Account types page is built but switched off until `/broker/plans/*` is ready for BDM-model brokers. It matches the Movement Markets admin and calls the same endpoints:

| Action | Call |
| --- | --- |
| List | `GET /broker/plans/all`, answering `{ message, templates: [...] }` |
| Create | `POST /broker/plans/create` |
| Edit | `PUT /broker/plans/update/:id` (no `takerFeed`; it is fixed at create) |
| Activate or deactivate | `PATCH /broker/plans/:id/toggle` |
| Delete | `DELETE /broker/plans/delete/:id` |

Create and edit send `name`, `description`, `minDeposit`, `leverage`, `commission`, `accountType` (`REAL` or `DEMO`) and `defaultSwapFree`. Create also sends `takerFeed`.

While `ACCOUNT_TYPES_LIVE` in `src/api/config.ts` is `false`, the page shows a "Preview" notice, calls nothing and cannot save. On the test backend (192.168.1.10) `GET /broker/plans/all` already answered 200 with an empty list. Tell us when create and the rest are ready, and we set the switch to `true`.

## Open questions for the backend team

- [ ] Does the corrections endpoint store the reason in the ledger line's `note`, and write the `BDM_ADMIN_CORRECTION` audit line with balance before and after?
- [ ] Can the corrections endpoint take `expectedBalanceUsd` and answer 409 on a mismatch? If you prefer a separate set-balance endpoint, give us its path and body.
- [ ] Should a remove be allowed to take a BDM below zero, or refused? The app allows it today, following the guide.
- [ ] Is there an upper limit on one give or remove (for example $100,000) the backend will enforce?
- [ ] When will `/broker/plans/*` (create, update, toggle, delete) work for BDM-model brokers, and does create still answer 503 until the broker's price gateway runs?
