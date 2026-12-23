# BDM broker: frontend integration guide

**For:** the frontend developers wiring the BDM apps to the real backend, and the AI assistants helping them.
**Backend:** `xnoma-fx-ts-backend-server`, branch `new_broker_related_changes` (commits `f8d486d`, `5637db0`). As of 10 Dec 2026.
**Spec this implements:** "Dream Capital BDM Admin: Developer Guide". This document is the source of truth wherever the two differ. Section 11 lists every difference.

The UI is already built on sample data. This guide gives every endpoint you need to replace that sample data: path, auth, request, response and errors. All of them were exercised end to end over HTTP against a running backend on 10 Dec 2026.

---

## Contents

1. [Conventions (read first)](#1-conventions-read-first)
2. [Which app uses which section](#2-which-app-uses-which-section)
3. [Sign-in, sessions and the forced password change](#3-sign-in-sessions-and-the-forced-password-change)
4. [Super admin](#4-super-admin)
5. [Main admin (the broker), in the new admin app](#5-main-admin-the-broker-in-the-new-admin-app)
6. [BDM panel, in the new admin app](#6-bdm-panel-in-the-new-admin-app)
7. [User portal (my.bdm-portal)](#7-user-portal-mybdm-portal)
8. [IB portal (partners.bdm-portal)](#8-ib-portal-partnersbdm-portal)
9. [Web terminal (bdm-terminal)](#9-web-terminal-bdm-terminal)
10. [Shared objects and enums](#10-shared-objects-and-enums)
11. [Differences from the developer guide](#11-differences-from-the-developer-guide)
12. [End-to-end check: the worked example](#12-end-to-end-check-the-worked-example)

---

## 1. Conventions (read first)

### Base URL
Every path below starts at `/v1`. Example: `POST /v1/broker/auth/login`. The host is your environment's backend URL.

### Auth header
`Authorization: Bearer <access token>` on every call except sign-in, refresh and logout.

### Tokens
Every sign-in and refresh returns this shape:

```json
{
  "access":  { "token": "eyJ...", "expires": "2026-12-10T12:30:00.000Z" },
  "refresh": { "token": "eyJ...", "expires": "2026-12-11T12:00:00.000Z" }
}
```

Refreshing keeps the session's original expiry. Each app keeps its own session.

### Money values are strings
Money and percentages come back as **decimal strings**, not numbers. For example, a balance arrives as `"10000.5"`, not `10000.5`. They aren't padded to two decimals. Parse them with your decimal library, or `Number()` for display only, and format to 2 decimals yourself.

When **sending** money, plain JSON numbers are fine (`"amountUsd": 600`), up to 2 decimals. Rates go up to 4 decimals and percentages up to 2.

The exceptions, which arrive as **numbers**:
- every IB portal endpoint (`/ib/bdm/*`);
- `rate` in `GET /client/bdm/payment-methods`, `/broker/settings/fx` and `/admin/settings/fx`;
- the existing trades list (`pnl`, `currentPrice`, `fundsAvailable`).

### IDs
IDs are integers, except **ledger line ids and audit ids, which are strings**. They're 64-bit in the database.

### Months and "today"
- Months are `"YYYY-MM"` strings in **India time (IST)**, for example `"2026-12"`.
- "This month", "today" and the 24-hour late rule all use IST.
- Timestamps are ISO-8601 UTC strings.

### Errors
Every error has this body:

```json
{ "code": 400, "message": "You have $500.00 left. Top up first." }
```

`code` is the HTTP status, with **one exception**: the forced password change sends `"code": "PASSWORD_CHANGE_REQUIRED"` (a string) with status 403. Show `message` to the user. It's written to be shown.

| Status | Means |
| --- | --- |
| 400 | Validation failed, or a business rule refused it. `message` says which |
| 401 | Not signed in, or the session ended: password changed, user or BDM deactivated. Send to sign-in |
| 403 | Signed in but not allowed. **Don't** sign the user out on a 403. Also `PASSWORD_CHANGE_REQUIRED`, see §3 |
| 404 | Not found, **or it belongs to someone else**. A BDM never gets a 403 for another BDM's client; they get 404 |
| 409 | Already done: a double click on approve or confirm, a reference already used, a month already settled, an IB of another BDM, a move blocked by open trades |
| 503 | A prerequisite isn't set up yet: no platform rate, or the broker's price gateway hasn't run |

### Double clicks are safe
Every approve, confirm, reject and "mark paid" can only succeed once. A second click gets 409 and changes nothing. Show "already done" and refresh the list.

### Pagination
- Lists that page return `{ "results": [...], "total": 42, "page": 1, "limit": 50 }`.
- Query parameters: `page` (from 1) and `limit` (1–200, default 50).
- A few lists return a plain array; each endpoint says which.

### File uploads
Uploads are `multipart/form-data`, with the other fields sent as form fields:
- **Payment proofs**, file field `proof`: PNG, JPG or PDF, at most 5 MB.
- **QR codes**, file field `image`: PNG or JPG, at most 1 MB.

---

## 2. Which app uses which section

| App | Who | Sections |
| --- | --- | --- |
| New admin app (`admin.dreamcapital`), main admin menu | Broker staff | §3.1, §5 |
| New admin app, BDM menu | BDMs | §3.1, §6 |
| User portal (`my.bdm-portal`) | Clients, and IBs as clients | §3.2, §7 |
| IB portal (`partners.bdm-portal`) | IBs | §3.3, §8 |
| Web terminal (`bdm-terminal`) | Clients | §9 |
| Super admin panel | Platform operator | §4 |

---

## 3. Sign-in, sessions and the forced password change

### 3.1 Admin app: one login form for the main admin and BDMs

**`POST /broker/auth/login`** (no auth)

```json
{ "username": "rohan", "password": "Rohan-pass1!" }
```

A broker username signs in as the main admin; any other username is tried as a BDM. Branch the UI on `role`.

Main admin, 200:
```json
{
  "role": "BROKER",
  "mustChangePassword": false,
  "broker": { "id": 1, "username": "dreamcap", "name": "Dream Capital", "model": "BDM", "isActive": true, "role": "BROKER", "...": "..." },
  "tokens": { "access": {...}, "refresh": {...} }
}
```
Show the BDM screens only when `broker.model === "BDM"`.

BDM, 200:
```json
{
  "role": "BDM",
  "bdmId": 3,
  "mustChangePassword": true,
  "bdm": { "id": 3, "brokerId": 1, "username": "rohan", "name": "Rohan", "email": "rohan@example.com", "phone": null, "mustChangePassword": true },
  "tokens": { "access": {...}, "refresh": {...} }
}
```

| Error | When |
| --- | --- |
| 401 | Wrong username or password |
| 403 | "BDM is deactivated" or "Broker is deactivated" (correct password, account off) |

**`POST /broker/auth/refresh-tokens`** `{ "refreshToken": "..." }` returns the token pair at the top level (`{ "access": ..., "refresh": ... }`). The same endpoint works for broker and BDM sessions.

**`POST /broker/auth/logout`** `{ "refreshToken": "..." }` returns 204.

**Wrong-menu calls:** a BDM calling a main-admin endpoint gets **403**, not 401, so don't sign them out. A main admin calling `/broker/bdm/*` gets 401.

### 3.2 User portal

These endpoints already existed and are unchanged, except for the forced password change:

| Call | Body | Answer |
| --- | --- | --- |
| `POST /users/auth/login` | `{ email, password }` | `{ user, tokens }`. `user` now includes `mustChangePassword` and `bdmId` |
| `POST /users/auth/refresh-tokens` | `{ refreshToken }` | `{ access, refresh }` |
| `POST /users/auth/logout` | `{ refreshToken }` | 204 |
| `POST /users/auth/change-password` | `{ currentPassword, newPassword }` | `{ message, passwordChangedAt }`. Clears `mustChangePassword`. Signs out every session, so **sign in again** afterwards |

**`POST /users/auth/register-request` is closed for a BDM broker** (403 "Sign-up is closed. Your BDM creates your login."). Hide sign-up.

### 3.3 IB portal

| Call | Body | Answer |
| --- | --- | --- |
| `POST /users/auth/ib-login` | `{ email, password }` | `{ message, portal: "IB_PORTAL", user, tokens }`. For a BDM broker, **403 "You are not an IB"** unless the user is an IB now |
| `POST /users/auth/refresh-tokens` | `{ refreshToken }` | `{ access, refresh }` (**not** `/refresh`) |
| `POST /users/auth/logout` | `{ refreshToken }` | 204 |
| `POST /users/auth/change-password` | `{ currentPassword, newPassword }` | As in §3.2; one password serves both portals |

### 3.4 The forced password change (all apps)
When `mustChangePassword` is `true`, **every other call answers 403** with `{"code":"PASSWORD_CHANGE_REQUIRED","message":"Change your password to continue"}`. On that code, show the change-password page.

| User | What still works |
| --- | --- |
| BDM | `POST /broker/bdm/password` (§6.1) and logout |
| Client or IB | `POST /users/auth/change-password` and logout |

### 3.5 Password rule (every password in these apps)
At least 8 characters, with an upper-case letter, a lower-case letter, a number and a special character. A weak password gets 400 with a message naming what's missing.

---

## 4. Super admin

Super-admin token from `POST /v1/admin/auth/login` (existing).

### Create a BDM broker
**`POST /admin/brokers`** (existing endpoint, new field)

```json
{ "username": "dreamcap", "name": "Dream Capital", "password": "Broker-pass1!", "model": "BDM" }
```

`model` is `"STANDARD"` (the default) or `"BDM"`, and **can't be changed later**. Returns 201 `{ broker: {..., "model": "BDM"}, apiKey, warning }`.

### The platform rupee rate (one rate for all BDM brokers)
**`GET /admin/settings/fx`** returns 200:

```json
{
  "currency": "INR",
  "rate": 84,
  "setAt": "2026-12-10T08:00:00.000Z",
  "history": [ { "id": 3, "currency": "INR", "rate": "84", "setByAdminId": 1, "setAt": "..." } ]
}
```

- `rate` is rupees per $1, or `null` before it's ever set.
- `history` holds the last 50 changes, newest first.

**`PUT /admin/settings/fx`** `{ "rate": 84 }` (1 to 1000; `currency` optional and always `"INR"`) returns `{ currency, rate, setAt }`.
- It applies to **new** requests only. Existing requests keep the rate they were made at.
- Until a rate is set, bank and UPI deposit and withdrawal requests answer 503.

---

## 5. Main admin (the broker), in the new admin app

All endpoints need a **main-admin token**. For a standard (non-BDM) broker they answer **404**. A BDM token gets 403.

### 5.1 Dashboard
**`GET /broker/bdm-dashboard`** returns 200:

```json
{
  "platformMoneyHeld": "10040",
  "waitingTopups": 1,
  "waitingMoneyBack": 0,
  "depositsToday":    { "count": 4, "amountUsd": "2400" },
  "withdrawalsToday": { "count": 1, "amountUsd": "800" },
  "lateRequests": 0,
  "thisMonth": { "month": "2026-12", "netResult": "-200", "bdmsShare": "-160", "brokerShare": "-40" },
  "belowZero": [
    { "id": 4, "name": "Priya", "isActive": true, "balance": "-50", "belowZeroSince": "...", "daysLeftToTopUp": 5 }
  ]
}
```

- `depositsToday` and `withdrawalsToday` count requests **made** today (IST).
- `lateRequests` counts requests waiting more than 24 hours.
- `netResult` is positive when clients lost; `brokerShare` is what the broker keeps.

### 5.2 BDMs

**`GET /broker/bdms`** returns a **plain array**, newest first. Each item is a [BDM object](#bdm) plus:
- `percent`: the share in force this month;
- `clientCount`;
- `monthResult`: this month's net revenue.

**`POST /broker/bdms`**
```json
{ "name": "Rohan", "username": "rohan", "email": "rohan@example.com", "phone": "9876543210",
  "password": "Rohan-pass1!", "mustChange": true, "percent": 80 }
```

| Field | Rules |
| --- | --- |
| `username` | 3–50 characters: letters, numbers, `.`, `_`, `-`. Must be unused by **any broker or BDM** |
| `phone` | Optional |
| `mustChange` | Defaults to `true` |
| `percent` | 0–100, defaults to the broker's default share |

Returns 201: a [BDM object](#bdm) + `percent`. 400 "Username already in use".

**`GET /broker/bdms/:bdmId`** returns the [BDM object](#bdm) plus:
- `percent`;
- `shareHistory: [{ percent, fromMonth, setBy, setAt }]`, newest first;
- `clientCount`;
- `thisMonth: { month, netRevenue, shareSoFar }`.

**`PATCH /broker/bdms/:bdmId`**: any of `{ name, username, email, phone }`, at least one. Returns the [BDM object](#bdm).

**`PUT /broker/bdms/:bdmId/share`** `{ "percent": 75 }`
- Counts from **next month**. A second change in the same month replaces the first.
- Returns `{ percent, fromMonth, setAt }`.

**`POST /broker/bdms/:bdmId/active`**
- To deactivate: `{ "active": false, "reason": "..." }` (reason required). This ends the BDM's sessions. Their clients keep trading, but deposits and withdrawals pause.
- To reactivate: `{ "active": true }`. If they're still below zero, they get a fresh 7 days.
- Returns the [BDM object](#bdm).

**`POST /broker/bdms/:bdmId/password`** `{ "password": "...", "mustChange": true }` returns 204 and ends their sessions.

**`GET /broker/settings/default-share`** returns `{ "percent": "80" }`.
**`PUT /broker/settings/default-share`** `{ "percent": 75 }` returns `{ "percent": 75 }`. It applies to BDMs created afterwards.

### 5.3 Platform money

**`GET /broker/topups?status=&bdmId=&page=&limit=`** returns a **plain array** of [top-up objects](#topup), newest first.
- `status` is `PENDING`, `CONFIRMED` or `REJECTED`.
- Show "Recorded by admin" when `recordedByAdmin` is true.

**`POST /broker/topups/:topupId/confirm`** adds the platform money. Returns the [ledger line](#ledger-line). A second confirm gets 409.

**`POST /broker/topups/:topupId/reject`** `{ "reason": "..." }` returns 204.

**`POST /broker/bdms/:bdmId/topups`** records and confirms in one step. This is the only way to top up a **deactivated** BDM, and it doesn't reactivate them. Multipart:

| Field | Rules |
| --- | --- |
| `amountUsd` | Required |
| `amountLocal` | Optional |
| `currency` | Default `USD` |
| `method` | Required |
| `reference` | Required, unique per BDM |
| `proof` | Optional file |

Returns 201 [ledger line](#ledger-line). 409 if the reference was already used.

**`GET /broker/money-back?status=&bdmId=&page=&limit=`** returns a **plain array** of [money-back objects](#money-back). `status` is `PENDING`, `PAID` or `REJECTED`.

**`POST /broker/money-back/:moneyBackId/paid`** `{ "paidReference": "NEFT-OUT-1" }`
- The admin pays the BDM outside the app, then calls this. It takes the platform money off.
- Returns the [ledger line](#ledger-line).
- 400 "You have $X left" if the BDM no longer has it.

**`POST /broker/money-back/:moneyBackId/reject`** `{ "reason": "..." }` returns 204.

**`POST /broker/bdms/:bdmId/corrections`**
```json
{ "direction": "CREDIT", "amountUsd": 50, "reason": "Fee refund" }
```
- `direction` is `CREDIT` or `DEBIT`.
- It may take the balance below zero, and it's also how an unpaid balance is written off.
- Returns 201 [ledger line](#ledger-line).

**`GET /broker/bdms/:bdmId/ledger?page=&limit=&from=&to=&kind=`** returns `{ results: [ledger line], total, page, limit }`, newest first.

### 5.4 Payment methods

**`GET /broker/payment-methods?bdmId=`** and **`GET /broker/bdms/:bdmId/payment-methods`** return a **plain array** of [payment methods](#payment-method), removed ones included. Each also has `bdmName` and `history: [audit line]`, newest first, which is the change log.

**`POST /broker/payment-methods/:methodId/admin-off`**
- To switch off: `{ "off": true, "reason": "..." }` (reason required).
- To switch back on: `{ "off": false }`.
- Returns the [payment method](#payment-method).
- A method the admin switched off stays off until the admin turns it on; the BDM can't.

### 5.5 Client requests (view only) and the rate

**`GET /broker/requests?type=&status=&bdmId=&userId=&late=&from=&to=&page=&limit=`** returns `{ results: [request], total, page, limit }`.
- `type` is `DEPOSIT`, `WITHDRAW` or `DIRECT_CREDIT`.
- `late=true` gives only requests waiting more than 24 hours.
- **The admin can't approve or reject.** Only the BDM can. The broker's old approval endpoint (`PATCH /broker/transaction/approval`) answers 403 for these requests.

**`GET /broker/settings/fx`** returns `{ "currency": "INR", "rate": 84, "setAt": "..." }`, **read only** (§4).

### 5.6 Clients, trades and IBs

**`GET /broker/clients?bdmId=&search=&page=&limit=`** returns `{ results: [client row], total, page, limit }`. A [client row](#client-row) includes `bdmId` and `bdm.name`. `search` matches name, email or phone.

**`POST /broker/clients/:userId/password`** `{ "password": "...", "mustChange": true }` returns 204. It signs the client out everywhere.

**`GET /broker/trades?bdmId=&clientId=&status=&search=&page=&limit=`** answers in the same shape as the existing `GET /broker/client/all-trades`: `{ trades, counts, totals, pagination }`. `status` is `all`, `open`, `closed`, `pending` or `cancelled`. Date filters aren't supported.

**`GET /broker/ibs?bdmId=`** returns a **plain array** of [IB rows](#ib-row).

**`PUT /broker/bdms/:bdmId/ibs`** `{ "ibUserIds": [12, 15] }` gives IBs to a BDM.
- Each must already be that BDM's client.
- Returns an array of `{ ibUserId, bdmId, since, removedAt, createdBy }`.
- 409 "User 12 is already an IB of Priya".

**`POST /broker/bdms/:bdmId/move-clients`** `{ "toBdmId": 7, "reason": "..." }`
- A last resort, for a **deactivated** BDM only. It moves their clients, IBs, IB rates and waiting requests.
- Returns `{ "moved": 12, "balanceUsd": "5400.5" }`.

| Status | Means |
| --- | --- |
| 409 "Only a deactivated BDM's clients can be moved" | The source BDM is still active |
| 409 naming clients | They still have open positions or pending orders, which must close first |
| 409 "...still being settled. Try again in a minute or two." | IB commission on recent closes isn't paid yet |
| 400 | The target BDM isn't another active BDM of this broker |

**`GET /broker/meta`** (main admin **or** BDM token) returns:
```json
{ "accountTypes": [ { "id": 3, "name": "Standard", "accountType": "REAL", "leverage": 100 } ],
  "symbols": ["EURUSD", "GBPUSD", "..."] }
```

### 5.7 Revenue, settlement and the admin's check

**`GET /broker/bdms/:bdmId/revenue?from=2026-01&to=2026-12`** returns a plain array of [revenue months](#revenue-month). It's the same as the BDM's own (§6.8).

**`GET /broker/settlements?month=2026-11`** returns a plain array of [settlements](#settlement).

**`POST /broker/settlements/rerun`** `{ "bdmId": 3, "month": "2026-11" }`
- Months settle automatically on the 1st (IST). This is for **failed** months.
- It also settles a past month that has no row yet.
- Returns the [settlement](#settlement).
- 409 "already settled"; 400 for a month that hasn't ended.

**`GET /broker/bdms/:bdmId/check`**, the admin's balance check:

```json
{
  "ledgerMatchesBalance": true,
  "left":  { "platformMoney": "0", "wallets": "0", "heldWithdrawals": "0", "tradingAccounts": "0",
             "marginInOpenPositions": "0", "total": "0" },
  "right": { "topups": "10000", "moneyBack": "-10040", "adminCorrections": "0", "partnershipSettled": "-160",
             "clientsTradingResult": "200", "balancesMovedIn": "0", "balancesMovedOut": "0", "total": "0" },
  "difference": "0",
  "balanced": true
}
```

- Show both sides term by term.
- `balanced` is false when `difference` isn't zero, or the stored balance doesn't match the ledger. That means a record is missing or wrong.
- Negative values in `right` are money going out.

### 5.8 Audit log
**`GET /broker/audit?objectType=&objectId=&action=&actorRole=&from=&to=&page=&limit=`** returns `{ results: [audit line], total, page, limit }`, newest first.
- `actorRole` is `BROKER`, `BDM` or `SYSTEM`.
- Read only. The database refuses edits.

---

## 6. BDM panel, in the new admin app

All endpoints need a **BDM token**, and every answer covers only the signed-in BDM. Another BDM's client, request or IB answers 404.

### 6.1 My desk and password

**`GET /broker/bdm/me`** returns 200:
```json
{
  "id": 3, "brokerId": 1, "username": "rohan", "name": "Rohan", "email": "rohan@example.com", "phone": null,
  "mustChangePassword": false,
  "percent": "80",
  "balance": "9400",
  "belowZeroSince": null,
  "daysLeftToTopUp": null,
  "pendingTopups": 0,
  "pendingMoneyBack": 0,
  "waitingRequests": 2,
  "lateRequests": 0,
  "thisMonth": { "month": "2026-12", "netRevenue": "-200", "shareSoFar": "-160" }
}
```

- `balance` is the platform money left.
- When below zero, show `daysLeftToTopUp`, the days before automatic deactivation.
- Use `waitingRequests` for the menu badge.

**`POST /broker/bdm/password`** `{ "currentPassword": "...", "password": "..." }` returns `{ "mustChangePassword": false, "tokens": {...} }`.
- **Replace the stored tokens with these.** Every older session has ended.
- This is the one call that works while the password must change.
- 403 if the current password is wrong; 400 if the new one is the same as the old.

### 6.2 Platform money

**`GET /broker/bdm/ledger?page=&limit=&from=&to=&kind=`** returns `{ results: [ledger line], total, page, limit }`.

**`POST /broker/bdm/topups`**, multipart: `amountUsd`, `amountLocal` (optional), `currency` (default `USD`), `method`, `reference`, and an optional `proof` file.
- This is "I've paid Dream Capital"; it waits for the admin.
- The screen should say "Pay Dream Capital first". Their bank details are shared outside the app.
- Returns 201 [top-up](#topup). 409 if the reference was already used.

**`GET /broker/bdm/topups?status=&page=&limit=`** returns a plain array of [top-ups](#topup).

**`POST /broker/bdm/money-back`**
```json
{ "amountUsd": 1000, "payoutKind": "UPI", "payoutDetails": { "upiId": "rohan@okhdfc" } }
```
- See [payout details](#payout-details) for each `payoutKind`.
- Returns 201 [money-back](#money-back).
- 400 "You can ask for at most $X": at most the money left minus requests already waiting.

**`GET /broker/bdm/money-back?status=&page=&limit=`** returns a plain array of [money-back](#money-back) objects.

### 6.3 Payment methods (live at once)

**`GET /broker/bdm/payment-methods`** returns a plain array of their [payment methods](#payment-method), removed ones excluded.

**`POST /broker/bdm/payment-methods`**, one of:
```json
{ "kind": "UPI",    "label": "Main UPI", "upiId": "rohan@okhdfc", "payeeName": "Rohan K" }
{ "kind": "BANK",   "label": "HDFC",     "accountName": "Rohan K", "accountNumber": "0012345678", "ifsc": "HDFC0001234", "bankName": "HDFC" }
{ "kind": "CRYPTO", "label": "USDT",     "asset": "USDT", "network": "TRC20", "walletAddress": "TJYeasTPa6gpEEfYqjZxyxxV6QJTaKZ6Bt" }
```
- Optional on any kind: `note`, and `active` (default true).
- A UPI method may be created without `upiId` and get a QR code instead. Clients don't see it until it has one or the other.
- Fields from another kind are refused.
- Returns 201 [payment method](#payment-method).

**`PATCH /broker/bdm/payment-methods/:methodId`**: any editable fields, including `active`.
- The kind never changes.
- The edited method is checked as a whole, so a TRC20 method can't take an `0x` address.
- 403 when turning on a method the admin switched off.

**`DELETE /broker/bdm/payment-methods/:methodId`** returns 204. The method is hidden and switched off, but kept, because requests point at it.

**`POST /broker/bdm/payment-methods/:methodId/qr`**, multipart field `image` (PNG or JPG, 1 MB or less), UPI methods only. Returns `{ "qrImageUrl": "https://..." }`.

### 6.4 Client requests

**`GET /broker/bdm/requests?type=&status=&late=&page=&limit=`** returns `{ results: [request], total, page, limit }`. `type` is `DEPOSIT` or `WITHDRAW`.

**`POST /broker/bdm/requests/:requestId/approve`**

| Request | Body | Effect |
| --- | --- | --- |
| Deposit | `{}` | Platform money down, client wallet up |
| Withdrawal | `{ "payoutReference": "UPI-PAYOUT-1" }`, **required** | The BDM pays the client first. Platform money goes back up; the amount was already held from the wallet |

Returns the updated [request](#request).

| Error | When |
| --- | --- |
| 400 "You have $X left. Top up first." | Not enough platform money for a deposit |
| 400 "Platform money is below zero..." | Approvals are blocked while below zero |
| 400 | A withdrawal without `payoutReference` |
| 409 | Already decided |

**`POST /broker/bdm/requests/:requestId/reject`** `{ "reason": "..." }` returns the [request](#request). It moves no platform money; a held withdrawal goes back to the client's wallet.

**`POST /broker/bdm/credits`**, a direct credit with no request:
```json
{ "userId": 5, "target": "WALLET", "amountUsd": 100, "reference": "CASH-17", "note": "Paid in person" }
{ "userId": 5, "target": "TRADING", "tradingAccountId": 70, "amountUsd": 100, "reference": "CASH-18", "note": "..." }
```
- `TRADING` needs one of the client's real, active accounts.
- The client sees "Added by your BDM".
- Returns 201 [request](#request) (`transactionType: "DIRECT_CREDIT"`).
- 400 when short or below zero; 409 if the reference was already used.

### 6.5 Clients

**`GET /broker/bdm/clients?search=&page=&limit=`** returns `{ results: [client row], total, page, limit }`.

**`POST /broker/bdm/clients`**
```json
{ "firstName": "Amit", "lastName": "K", "email": "amit@example.com", "phoneNumber": "9876543210",
  "phoneCountryCode": "+91", "country": "India", "password": "Amit-pass1!", "mustChange": true,
  "referrer": { "type": "IB", "id": 12 } }
```

| Field | Rules |
| --- | --- |
| `phoneNumber` | 6–15 digits, required |
| `phoneCountryCode`, `country` | Optional |
| `mustChange` | Defaults to `true` |
| `referrer` | Optional; defaults to the BDM (`{ "type": "BDM" }`) |
| `referrer.type` | `BDM` (no `id`), `IB` (one of this BDM's current IBs) or `CLIENT` (another of this BDM's clients) |

Returns 201:
```json
{ "id": 5, "firstName": "Amit", "lastName": "K", "email": "...", "phoneNumber": "...", "country": "India",
  "mustChangePassword": true, "createdAt": "...", "referrer": { "referrerType": "IB", "referrerId": 12 } }
```
400 if the email or phone is already in use, or the referrer is invalid.

**`POST /broker/bdm/clients/:userId/trading-accounts`**
```json
{ "accountTypeId": 3, "nickname": "Main", "tradingPassword": "..." }
```
- Real or demo, according to the account type.
- Leverage comes from the account type; a `leverage` field is ignored.
- `tradingPassword` is required, 8–50 characters. The BDM sets it; the server no longer makes one up.
- `nickname` is optional, at most 30 characters.
- Returns 201, the same body as the existing `POST /users/trading/create-account`: the account, with its `id` and `tradingUsername` (the login ID).

**`PUT /broker/bdm/clients/:userId/referrer`** `{ "referrer": { "type": "CLIENT", "id": 8 } }` returns `{ type, id, since }`. Commission already paid stays with the old referrer.

**`POST /broker/bdm/clients/:userId/password`** `{ "password": "...", "mustChange": true }` returns 204. It signs the client out everywhere.

### 6.6 IBs and rates

**`POST /broker/bdm/clients/:userId/ib`** makes the client an IB. Their referred clients earn them commission on trades closed **from now on**.
- Returns `{ ibUserId, bdmId, since, removedAt, createdBy }`.
- 409 if they're an IB of another BDM.

**`DELETE /broker/bdm/clients/:userId/ib`** takes IB status away and returns 204. Commission stops, but referrer links and rates are kept. 404 if the client isn't an IB.

**`GET /broker/bdm/ibs`** returns a plain array of [IB rows](#ib-row).

**`GET /broker/bdm/ibs/:ibUserId/rates`** returns the rates in force now:
```json
[ { "id": 9, "bdmId": 3, "ibUserId": 12, "accountTypeId": 3, "symbol": "EURUSD", "rate": "5", "fromTime": "..." } ]
```

**`PUT /broker/bdm/ibs/:ibUserId/rates`**
```json
{ "rates": [ { "accountTypeId": 3, "symbolId": "EURUSD", "rate": 5 } ] }
```
- `rate` is USD per closed lot, any amount from 0 up, to 4 decimals.
- `accountTypeId` must be one of the broker's REAL account types, and `symbolId` one of `GET /broker/meta`'s symbols. `EUR/USD` is accepted and stored as `EURUSD`.
- It applies to trades closed after it's saved, and returns the rates in force (as for GET).

### 6.7 Trades
**`GET /broker/bdm/trades?status=&clientId=&search=&page=&limit=`** covers the BDM's clients on **real** accounts. It answers in the same shape as `GET /broker/client/all-trades`.

### 6.8 Revenue
**`GET /broker/bdm/revenue?from=2026-01&to=2026-12`** returns a plain array of [revenue months](#revenue-month), oldest first.
- The default range is the last 12 months, including this one, with at most 24 months.
- A settled month shows the settled share; the current month shows the share so far.

### 6.9 Meta
**`GET /broker/meta`**, as in §5.6, for the account-type and symbol dropdowns.

---

## 7. User portal (my.bdm-portal)

Client token from §3.2. The client's BDM is always taken from their account, never from the request.

### 7.1 Deposit page
**`GET /client/bdm/payment-methods`** returns 200:
```json
{
  "methods": [
    { "id": 1, "kind": "UPI", "label": "Main UPI", "upiId": "rohan@okhdfc", "payeeName": "Rohan K", "qrImageUrl": null,
      "accountName": null, "accountNumber": null, "ifsc": null, "bankName": null,
      "asset": null, "network": null, "walletAddress": null, "note": null }
  ],
  "bdmActive": true,
  "bdmName": "Rohan",
  "rate": 84
}
```

- **`bdmActive: false`**: show "Your BDM is paused" and turn off the deposit and withdrawal forms. Trading carries on.
- **`rate`** is rupees per $1. It's `null` until the platform rate is set, so disable bank and UPI then.
- A client with no BDM gets `methods: []`.
- **UPI QR:** when `qrImageUrl` is null, build the QR yourself from `upi://pay?pa=<upiId>&pn=<payeeName>&cu=INR`.
- **Crypto:** show "Send USDT on TRC20 only", the wallet address with a copy button, and a QR of it.

### 7.2 Deposit request
**`POST /client/bdm/deposit-requests`**, multipart:

| Field | Rules |
| --- | --- |
| `methodId` | Required |
| `amountLocal` | Required: rupees for UPI and bank, USDT or USDC for crypto |
| `reference` | Required: the UTR or transaction hash |
| `proof` | Optional file |

Preview the dollar amount as `amountLocal / rate`, or 1:1 for crypto. Returns 201 [request](#request) with `amount` in USD, fixed at today's rate.

| Error | When |
| --- | --- |
| 409 | The reference was already used with this BDM |
| 400 | Not one of their BDM's active methods |
| 403 | BDM paused |
| 503 | No platform rate yet (bank and UPI) |

### 7.3 Withdrawal request
1. **`GET /users/funds/generate-crypto-withdraw-otp`** (existing) emails a 6-digit code.
2. **`POST /client/bdm/withdrawal-requests`**:
```json
{ "amountUsd": 800, "payoutKind": "UPI", "payoutDetails": { "upiId": "amit@okhdfc" }, "otp": "123456" }
{ "amountUsd": 800, "payoutKind": "BANK", "payoutDetails": { "accountName": "Amit K", "accountNumber": "0012345678", "ifsc": "HDFC0001234", "bankName": "HDFC" }, "otp": "123456" }
{ "amountUsd": 800, "payoutKind": "CRYPTO", "asset": "USDT", "network": "TRC20", "payoutDetails": { "walletAddress": "T..." }, "otp": "123456" }
```

- For crypto, `asset` and `network` may sit beside `payoutDetails`, as shown, or inside it.
- The amount is **held from the wallet at once**, and released if the BDM rejects.
- Preview the rupees as `amountUsd × rate`.
- Returns 201 [request](#request).

| Error | When |
| --- | --- |
| 403 "Invalid or expired code" | Wrong or expired code |
| 400 | More than the wallet holds, bad payout details, or a wallet address that doesn't fit its network |
| 403 | BDM paused |

### 7.4 History
**`GET /client/bdm/requests?type=&status=`** returns a plain array, newest first, of at most 200 lines. `type` is `DEPOSIT`, `WITHDRAW`, `DIRECT_CREDIT` or `IB_COMMISSION`.

A request line:
```json
{ "id": 40, "type": "WITHDRAW", "status": "APPROVED", "label": "Paid by your BDM", "mode": "UPI",
  "amountUsd": "800", "amountInr": "67200", "rate": "84", "asset": null, "network": null,
  "reference": null, "payoutReference": "UPI-PAYOUT-1", "reason": null,
  "createdAt": "...", "decidedAt": "..." }
```

An IB commission line, for an IB:
```json
{ "id": "ib-900", "type": "IB_COMMISSION", "status": "APPROVED", "label": "IB commission",
  "amountUsd": "10", "symbol": "EURUSD", "lots": "2", "createdAt": "..." }
```

`label` is one of:
- "Waiting for your BDM"
- "Approved by your BDM"
- "Paid by your BDM"
- "Rejected by your BDM"
- "Added by your BDM"
- "IB commission"

### 7.5 What changes on existing portal routes for these clients
These now answer **403** for a BDM broker's client, so hide them:

| Route | Was |
| --- | --- |
| `POST /users/fiat/deposit`, `POST /users/fiat/withdraw` | The old bank and UPI flow |
| `POST /users/funds/quote-crypto-withdraw`, `POST /users/funds/submit-crypto-withdraw` | CoinsBuy withdrawals |
| `GET /users/wallet/address`, `POST /users/wallet/addresses` | CoinsBuy deposit addresses |
| `POST /users/trading/create-account` | Self-service accounts. **Only the BDM opens accounts** |

Moving money between the wallet and trading accounts, and the account and terminal screens, work as before.

---

## 8. IB portal (partners.bdm-portal)

IB token from `POST /users/auth/ib-login` (§3.3). Every `/ib/bdm/*` call checks that the user is an IB **now** (403 "You are not an IB" otherwise). Every answer covers only the signed-in IB. **Values in `/ib/bdm/*` are plain numbers.**

**`GET /ib/bdm/me`**
```json
{ "id": 12, "firstName": "Priya", "lastName": "S", "email": "...", "phoneNumber": "...",
  "passwordChangedAt": "...", "ibSince": "2026-11-01T00:00:00.000Z",
  "bdm": { "name": "Rohan", "email": "rohan@example.com", "phone": null } }
```

**`GET /ib/bdm/overview`**, for this month in IST:
```json
{ "month": "2026-12", "referredClients": 4, "tradingClients": 2, "trades": 9, "lots": 12.5,
  "commission": 62.5, "paidTrades": 9, "commissionLastMonth": 40, "commissionAllTime": 310 }
```

**`GET /ib/bdm/referrals`** returns one row per **current** referred client. Email and phone are deliberately left out.
```json
[ { "id": 5, "name": "Neha S", "joined": "...", "liveAccounts": 1,
    "tradesMonth": 3, "lotsMonth": 4, "tradesTotal": 10, "lotsTotal": 15,
    "commissionMonth": 20, "commissionTotal": 75, "lastTrade": "..." } ]
```

**`GET /ib/bdm/rates`**
```json
{ "accountTypes": [ { "id": 3, "name": "Standard", "accountType": "REAL", "leverage": 100 } ],
  "symbols": ["EURUSD", "..."],
  "rates": [ { "accountTypeId": 3, "symbolId": "EURUSD", "rate": 5, "since": "..." } ] }
```

**`GET /ib/referral/commission-ledger?page=&limit=&from=&to=&clientId=`** (existing, extended)
- For a BDM IB it lists **only trades that paid them**, newest first.
- `clientId` filters to one referred client.
- `limit` is up to 500.
- Returns `{ success: true, data: { ledger: [...], pagination: { page, limit, total, totalPages } } }`.
- Each ledger item: `{ id, tradeCloseEventId, clientId, accountNumber, symbol, accountTypeId, accountType, closedLots, rate, amount, state, skipReason, createdAt }`, with numbers as numbers.

**`GET /ib/referral/notifications`** (existing, extended) returns `{ notifications: [...] }`, up to 20, newest first:
```json
{ "id": "commission-2026-12-09", "tone": "green", "icon": "commission",
  "title": "Commission paid: $62.50", "detail": "9 trades on 2026-12-09",
  "at": "...", "unread": false, "to": "/wallet" }
```

Titles:
- "You are now an IB"
- "Your rates changed"
- "A client was put under you"
- "Commission paid: $X", one per IST day

**IB Wallet page:**
- The commission history is the commission ledger above.
- The balance is the IB's normal wallet. Commission is paid into it as each trade closes.
- **Withdrawals go through the user portal's withdrawal request** (§7.3), like a client's; list them with `GET /client/bdm/requests?type=WITHDRAW`.
- The CoinsBuy IB payout (`/ib/wallet/quote-withdraw`, `/submit-withdraw`) answers 403 for BDM brokers, so hide it.

Hidden pages, per the guide: Progress (no tiers) and Marketing (no referral links).

---

## 9. Web terminal (bdm-terminal)

No new endpoints.
- B-book is decided by the server, so nothing changes in the terminal.
- **Point the deposit and withdraw buttons at the user portal's deposit and withdrawal pages**, not at payment gateways.
- The web-session hand-off from the portal works as it does today.

---

## 10. Shared objects and enums

Money fields are decimal strings (§1).

<a id="bdm"></a>
### BDM object
```json
{ "id": 3, "username": "rohan", "name": "Rohan", "email": "rohan@example.com", "phone": null,
  "isActive": true, "deactivatedReason": null, "mustChangePassword": false, "createdAt": "...",
  "balance": "10000", "belowZeroSince": null }
```
`balance` is the platform money left. `belowZeroSince` starts the 7-day clock.

<a id="ledger-line"></a>
### Ledger line (platform money)
```json
{ "id": "57", "bdmId": 3, "kind": "DEPOSIT_APPROVAL", "amountUsd": "600", "direction": -1,
  "balanceAfter": "9400", "topupId": null, "moneyBackId": null, "requestId": 40, "clientUserId": 5,
  "ibLedgerId": null, "settlementId": null, "reference": "UTR-50400", "note": null,
  "createdBy": "bdm:3", "createdAt": "..." }
```

- `amountUsd` is always positive. `direction` is `1` (in) or `-1` (out).
- `createdBy` is `broker:<id>`, `bdm:<id>` or `system`.
- `kind` is one of:

| Kind | Meaning |
| --- | --- |
| `TOPUP` | The BDM paid the broker |
| `DEPOSIT_APPROVAL` | A client deposit was approved |
| `DIRECT_CREDIT` | The BDM credited a client |
| `WITHDRAWAL_PAID` | A client withdrawal was paid |
| `IB_COMMISSION` | Commission paid to an IB |
| `PARTNERSHIP_PROFIT` | Monthly share, profit |
| `PARTNERSHIP_LOSS` | Monthly share, loss |
| `MONEY_BACK` | Platform money paid back to the BDM |
| `ADMIN_CORRECTION` | An admin correction |

<a id="topup"></a>
### Top-up
```json
{ "id": 2, "bdmId": 3, "amountUsd": "10000", "amountLocal": null, "currency": "USD", "method": "BANK",
  "reference": "NEFT-1", "recordedByRole": "BDM", "recordedById": 3, "status": "PENDING",
  "reason": null, "decidedBy": null, "decidedAt": null, "createdAt": "...",
  "bdmName": "Rohan", "recordedBy": "Rohan", "recordedByAdmin": false, "proofUrl": null }
```
- `status` is `PENDING`, `CONFIRMED` or `REJECTED`.
- `proofUrl` is a short-lived signed link.
- The answer to `POST /broker/bdm/topups` is the stored row, without `bdmName`, `recordedBy`, `recordedByAdmin` or `proofUrl`. It carries `proofKey`, an internal storage key; ignore it.

<a id="money-back"></a>
### Money-back request
```json
{ "id": 4, "bdmId": 3, "amountUsd": "10040", "payoutKind": "UPI", "payoutDetails": { "upiId": "rohan@okhdfc" },
  "status": "PENDING", "paidReference": null, "reason": null, "decidedBy": null, "decidedAt": null,
  "createdAt": "...", "bdm": { "name": "Rohan" } }
```
`status` is `PENDING`, `PAID` or `REJECTED`. The `bdm` field appears in the lists only.

<a id="payment-method"></a>
### Payment method
```json
{ "id": 1, "bdmId": 3, "kind": "UPI", "label": "Main UPI", "active": true, "adminOff": false, "adminOffReason": null,
  "upiId": "rohan@okhdfc", "payeeName": "Rohan K", "qrImageUrl": null,
  "accountName": null, "accountNumber": null, "ifsc": null, "bankName": null,
  "asset": null, "network": null, "walletAddress": null, "note": null,
  "deletedAt": null, "createdAt": "...", "updatedAt": "..." }
```
Clients see it only when `active && !adminOff && !deletedAt`.

<a id="payout-details"></a>
### Payout details (money back, withdrawals, payment methods)

| Kind | Fields | Rules |
| --- | --- | --- |
| `UPI` | `upiId`, `payeeName`? | `upiId` like `name@bank`. Required for payouts; a payment method may use a QR instead |
| `BANK` | `accountName`, `accountNumber`, `ifsc`, `bankName`? | Account number 6–20 digits. IFSC like `HDFC0001234` (`^[A-Z]{4}0[A-Z0-9]{6}$`, upper-cased for you) |
| `CRYPTO` | `asset`, `network`, `walletAddress` | `asset` is `USDT` or `USDC`. `network` is `TRC20`, `ERC20` or `BEP20`. Address 20–100 letters and numbers, matching its network: TRC20 starts with `T` and is 34 long; ERC20 and BEP20 are `0x` plus 40 hex characters |

Fields from another kind are refused (400).

<a id="request"></a>
### Request (deposit, withdrawal or direct credit)
```json
{ "id": 40, "transactionType": "DEPOSIT", "transactionStatus": "PENDING", "mode": "UPI",
  "amount": "600", "inrAmount": "50400", "fxRate": "84", "utrNo": "UTR-50400",
  "upiId": null, "bankName": null, "bankAccountName": null, "bankAccountNo": null, "bankIfsc": null,
  "cryptoAsset": null, "cryptoNetwork": null, "cryptoAddress": null,
  "paymentMethodId": 1, "payoutReference": null, "rejectionReason": null, "note": null,
  "userId": 5, "bdmId": 3, "decidedByBdmId": null, "toAccountId": null,
  "createdAt": "...", "updatedAt": "...",
  "user": { "id": 5, "firstName": "Amit", "lastName": "K", "email": "amit@example.com" },
  "paymentMethod": { "id": 1, "label": "Main UPI", "kind": "UPI" },
  "bdm": { "id": 3, "name": "Rohan" },
  "late": false, "proofUrl": null }
```

| Field | Meaning |
| --- | --- |
| `transactionType` | `DEPOSIT`, `WITHDRAW` or `DIRECT_CREDIT` |
| `transactionStatus` | `PENDING`, `APPROVED` or `REJECTED` |
| `mode` | `UPI`, `BANK`, `CRYPTO`, or `INTERNAL` for direct credits |
| `amount` | Always USD |
| `inrAmount`, `fxRate` | The rupees and rate fixed when the request was made |
| `utrNo` | The client's payment reference (deposits and direct credits) |
| `payoutReference` | The BDM's payout reference (withdrawals) |
| `late` | Waiting more than 24 hours |

The **list** responses include `user`, `paymentMethod`, `bdm`, `late` and `proofUrl`. The create, approve and reject responses are the row without them, and also carry `depositProof`, an internal storage key. Ignore it; show proofs through `proofUrl` from the lists.

<a id="client-row"></a>
### Client row (client lists)
```json
{ "id": 5, "firstName": "Amit", "lastName": "K", "email": "...", "phoneNumber": "...", "isActive": true,
  "fundsAvailable": "600", "createdAt": "...", "bdmId": 3, "bdm": { "name": "Rohan" },
  "tradingAccounts": [ { "id": 70, "tradingUsername": "1234567890", "accountType": "REAL", "accountStatus": "ACTIVE", "fundsAvailable": "0" } ],
  "referrer": { "type": "IB", "id": 12, "since": "..." },
  "isIb": false, "approvedDeposits": "600", "directCredits": "0" }
```
`fundsAvailable` is the wallet. `referrer.type` is `BDM`, `IB` or `CLIENT`.

<a id="ib-row"></a>
### IB row
```json
{ "ibUserId": 12, "bdmId": 3, "since": "...", "removedAt": null, "createdBy": "bdm:3",
  "user": { "id": 12, "firstName": "Priya", "lastName": "S", "email": "..." },
  "clientIds": [5, 8], "commissionPaid": "310" }
```
`removedAt` is set when IB status was taken away. `clientIds` are the clients whose current referrer is this IB.

<a id="revenue-month"></a>
### Revenue month
```json
{ "month": "2026-11", "clientsWins": "200", "clientsLosses": "0", "clientsPnl": "200",
  "swap": "0", "commission": "0", "netRevenue": "-200", "percent": "80", "share": "-160",
  "settled": true, "ibCommissionPaid": "0", "ibCommissionByIb": [ { "ibUserId": 12, "amount": "0", "trades": 0 } ] }
```

- `netRevenue` = −`clientsPnl` − `swap` + `commission`. It's positive when clients lost.
- `share` = `netRevenue` × `percent`; it's null if no % was in force.
- IB commission is shown separately and **not** taken off.

<a id="settlement"></a>
### Settlement
```json
{ "id": 1, "bdmId": 3, "month": "2026-11", "clientsPnl": "200", "swap": "0", "commission": "0",
  "netRevenue": "-200", "percent": "80", "share": "-160", "ledgerId": "61",
  "status": "DONE", "error": null, "ranAt": "..." }
```
`status` is `DONE` or `FAILED`. A failed month has `error` set and can be rerun.

### Audit line
```json
{ "id": "120", "brokerId": 1, "actorRole": "BDM", "actorId": 3, "action": "DEPOSIT_APPROVED",
  "objectType": "CLIENT_REQUEST", "objectId": "40",
  "before": null, "after": { "userId": 5, "amountUsd": "600.00", "reference": "UTR-50400" }, "at": "..." }
```

The actions are grouped here by area:

| Area | Actions |
| --- | --- |
| BDMs | `BDM_CREATED`, `BDM_UPDATED`, `BDM_SHARE_SET`, `BDM_DEACTIVATED`, `BDM_REACTIVATED`, `BDM_PASSWORD_SET`, `BDM_PASSWORD_CHANGED`, `DEFAULT_SHARE_SET` |
| Platform money | `TOPUP_CONFIRMED`, `TOPUP_REJECTED`, `TOPUP_RECORDED_AND_CONFIRMED`, `MONEY_BACK_PAID`, `MONEY_BACK_REJECTED`, `BDM_ADMIN_CORRECTION` |
| Payment methods | `PAYMENT_METHOD_CREATED`, `PAYMENT_METHOD_UPDATED`, `PAYMENT_METHOD_REMOVED`, `PAYMENT_METHOD_QR_SET`, `PAYMENT_METHOD_ADMIN_OFF`, `PAYMENT_METHOD_ADMIN_ON` |
| Client requests | `DEPOSIT_APPROVED`, `DEPOSIT_REJECTED`, `WITHDRAWAL_PAID`, `WITHDRAWAL_REJECTED`, `DIRECT_CREDIT` |
| Clients and IBs | `CLIENT_CREATED`, `CLIENT_REFERRER_SET`, `CLIENT_PASSWORD_SET`, `IB_MADE`, `IB_REMOVED`, `IB_RATES_SET`, `BDM_CLIENTS_MOVED` |
| Settlement | `SETTLEMENT_RERUN` |

---

## 11. Differences from the developer guide

If the UI was built from the guide, these are what must change:

| Topic | Guide | Real backend |
| --- | --- | --- |
| Broker | Dream Capital only | A broker **type**: any broker created with `model: "BDM"` |
| Exchange rate | The main admin sets it | **One platform rate, set by the super admin** (`/admin/settings/fx`). `/broker/settings/fx` is read only |
| Password rule | 10+ characters, letters and numbers | **8+ characters, upper, lower, number, special** (§3.5) |
| "Must change" flag | `mustChangePassword` / `user.mustChange` | **`mustChangePassword` everywhere** |
| Refresh endpoint | `/users/auth/refresh` | **`/users/auth/refresh-tokens`** |
| Wrong withdrawal code | 400 | **403** "Invalid or expired code" |
| Deposit proof | Data URL | **Multipart upload** |
| QR upload | PNG, JPEG or WebP | **PNG or JPG only** |
| New account `leverage` | Sent by the BDM | Ignored; comes from the account type |
| Commission ledger limit | Up to 200 | Up to 500 |
| Trades `from`/`to` | Filters | Not supported yet |
| Client moves | Moves clients | Also **refused while any client has an open position or pending order, or unsettled commission** |
| Money values | Numbers | **Decimal strings** (§1) |

---

## 12. End-to-end check: the worked example

Run this once all the apps are connected. It's the guide's worked example, and it passed over HTTP on 10 Dec 2026.

1. **Super admin:** creates broker `model: "BDM"`, sets the rate to 84, and adds a REAL server.
2. **Gateway prerequisite:** the broker's price gateway must be running. Until then, creating an account type answers 503.
3. **Main admin:** adds a REAL account type and adds BDM Rohan with `mustChange: true`.
4. **Rohan signs in:** gets `PASSWORD_CHANGE_REQUIRED` until he changes it, then reaches his desk.
5. **Top-up:** Rohan records $10,000 and the main admin confirms. His desk shows `balance` "10000".
6. **Setup:** Rohan adds a UPI method, adds client Amit, and opens his account.
7. **Deposit:** Amit sees the UPI at 84 and sends a ₹50,400 request, which is $600. Rohan approves, leaving "9400".
8. **Trade:** Amit wins $200 on a trade.
9. **Withdrawal:** Amit requests the code, then withdraws $800. Rohan pays and approves with a payout reference, leaving "10200".
10. **Settlement:** on the 1st, or by rerun, November settles: `netRevenue` "-200", `share` "-160", leaving "10040".
11. **Money back:** Rohan asks for $10,040 and the main admin marks it paid, leaving "0".
12. **Final check:** `/broker/bdms/:id/check` shows `balanced: true`, with `partnershipSettled` "-160".
