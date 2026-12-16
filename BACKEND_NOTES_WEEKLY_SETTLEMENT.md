# BDM admin: weekly settlement, backend notes

16 Dec 2026

## Summary

The main admin can now choose, for each BDM, whether their share of net revenue is settled **monthly** (today's rule) or **weekly**. The admin and BDM screens are built. The backend has to do the weekly runs and send a few new fields.

Until then, the admin's Change button is switched off. `VITE_WEEKLY_SETTLEMENT_LIVE` is `false`, and the card reads "Preview". Everything else keeps working against today's backend: a BDM without the new fields is shown as monthly, and a settlement row without them is a whole month.

What we need from the backend team:

- the endpoint and fields below
- the weekly run in the settlement job
- answers to the open questions at the end

## The rules

| | Monthly (today) | Weekly (new) |
| --- | --- | --- |
| Period | The whole month | Monday to Sunday, **cut at the month's ends** |
| Runs | 00:00 IST on the 1st, for the month before | 00:00 IST every Monday, for the week before. Also 00:00 IST on the 1st, for the last part of a split week. |
| % used | The % in force on the month's first day | The same: the % in force on the first day of **the month the period is in** |
| Ledger line | One `PARTNERSHIP_PROFIT` or `PARTNERSHIP_LOSS` per month | One per period. None when the share is $0, as today. |

Why weeks are cut at month ends:

- A period never crosses a month, so each part uses its own month's % (a new % still counts from the 1st).
- A change of schedule, which counts from the 1st, never leaves a day out or settles a day twice.
- "Revenue by month" still adds up. A month counts as `settled` once every day of it is in a settled period.

Example, January 2027 (1 Jan is a Friday). A weekly BDM gets five periods:

| Period | Settles at 00:00 IST on |
| --- | --- |
| 1–3 Jan | Mon 4 Jan |
| 4–10 Jan | Mon 11 Jan |
| 11–17 Jan | Mon 18 Jan |
| 18–24 Jan | Mon 25 Jan |
| 25–31 Jan | Mon 1 Feb, which is also the 1st |

A week like Mon 28 Dec – Sun 3 Jan becomes two periods: 28–31 Dec, settled on Fri 1 Jan, and 1–3 Jan, settled on Mon 4 Jan.

**Changing the schedule** works like the share %: it counts from the 1st of next month. The month in progress keeps its schedule. If the admin picks the schedule already in force while a change is waiting, the waiting change is cancelled.

## Worked example (as played in the sample backend)

Rohan is at 80%. He is monthly until December. On 16 Dec the admin switches him to weekly from January 2027.

| Period | Clients' P&L | Net revenue | Share (80%) | Settled at | Platform money after |
| --- | --- | --- | --- | --- | --- |
| November 2026 | +$200 | −$200 | −$160 | 1 Dec, 00:05 | $9,240 |
| December 2026 | −$500 | +$500 | +$400 | 1 Jan, 00:05 | $9,640 |
| 1–3 Jan 2027 | −$100 | +$100 | +$80 | 4 Jan, 00:05 | $9,720 |
| 4–10 Jan 2027 | +$300 | −$300 | −$240 | 11 Jan, 00:05 | $9,480 |
| 11–17 Jan 2027 | −$250 | +$250 | +$200 | 18 Jan, 00:05 | $9,680 |

On 20 Jan the admin's check is balanced:

- Held: $9,680 platform money + $200 client wallet = $9,880.
- In and out: $10,000 top-ups + $280 partnership settled − $400 clients' trading result = $9,880.

Note the week of 4–10 Jan. Under the monthly rule it would have netted against the other January weeks. Under the weekly rule, $240 came off Rohan's platform money that Monday. The admin's dialog warns about this before saving.

## API changes

Paths start after `/v1`. Every new field is optional for the app, so they can ship one at a time.

### New: set the schedule

`PUT /broker/bdms/:bdmId/settle-every`, main admin only.

```json
{ "every": "WEEK" }
```

It answers like `PUT /broker/bdms/:id/share`:

```json
{ "every": "WEEK", "fromMonth": "2027-01", "setAt": "2026-12-16T06:30:00.000Z" }
```

- `every` is `"MONTH"` or `"WEEK"`; anything else is a 400.
- It always counts from the 1st of next month (IST).
- If `every` equals the schedule in force now, delete any waiting change.
- Write an audit line `BDM_SETTLE_EVERY_SET`, with `before` (`every` now and the waiting change) and `after` (`every`, `fromMonth`).

### Changed: the BDM

| Call | New fields |
| --- | --- |
| `GET /broker/bdms` (each item) | `settleEvery`: `"MONTH"` or `"WEEK"`, the schedule in force this month |
| `GET /broker/bdms/:id` | `settleEvery`, `settleEveryNext`, `thisPeriod` |
| `GET /broker/bdm/me` | `settleEvery`, `settleEveryNext`, `thisPeriod` |
| `POST /broker/bdms` (create) | Optional `settleEvery` in the body. Default `"MONTH"`, in force from the month the BDM is created. |

```json
"settleEvery": "WEEK",
"settleEveryNext": null,
"thisPeriod": { "every": "WEEK", "start": "2027-01-18", "end": "2027-01-24", "netRevenue": "50", "shareSoFar": "40" }
```

- `settleEveryNext` is `{ "every": "MONTH", "fromMonth": "2027-02" }` while a change is waiting, else `null`.
- `thisPeriod` is the period being earned now. Days are `YYYY-MM-DD` in IST and `end` is included. For a monthly BDM it is the whole month, the same figures as `thisMonth`.
- `thisMonth` stays as it is. Revenue by month and the dashboard still use it.

### Changed: settlements

`GET /broker/settlements` rows get three fields:

```json
{ "id": 5, "bdmId": 1, "month": "2027-01", "every": "WEEK", "periodStart": "2027-01-11", "periodEnd": "2027-01-17",
  "clientsPnl": "-250", "swap": "0", "commission": "0", "netRevenue": "250", "percent": "80", "share": "200",
  "ledgerId": "57", "status": "DONE", "error": null, "ranAt": "2027-01-17T18:35:00.000Z" }
```

- Monthly rows should send them too: `"every": "MONTH"`, the 1st and the last day.
- `month` is still the month the period is in, so `?month=2027-01` returns every January period.
- A settlement is unique per BDM and `periodStart`; today it is unique per BDM and `month`.

`POST /broker/settlements/rerun` takes an optional `periodStart`:

```json
{ "bdmId": 1, "month": "2027-01", "periodStart": "2027-01-04" }
```

- Without `periodStart`, it reruns the whole month as today. That holds only for a monthly month.
- Answer 409 if the period is already settled.
- Answer 400 if it hasn't ended yet, or if `periodStart` doesn't start a period under the schedule that month had.

### Ledger and audit

- **Ledger:** same kinds as today, one line per period. Put the period in the note, for example `2027-01-11..2027-01-17: 80% of net revenue 250`. The app shows these lines as "Share settled", no longer "Monthly share".
- **Audit:** `SETTLEMENT_DONE` and `SETTLEMENT_RERUN` should carry `every`, `periodStart` and `periodEnd`.
- **Admin's check:** `right.partnershipSettled` is the sum of all these lines, as today. Nothing changes there.

## The job

Run it at 00:00 IST every day; it is cheap when nothing is due. For each BDM:

1. Find the earliest day not yet covered by a `DONE` settlement.
2. Walk forward one period at a time, using the schedule in force for that period's month.
3. Settle each period whose last day is before today, in its own transaction:
   - Lock the BDM row.
   - Compute net revenue from trades closed in the period on real accounts.
   - Apply the % in force on the first day of the month.
   - Write the ledger line, the settlement row and the audit line.
4. On an error, write a `FAILED` row for that period and stop for that BDM. Later periods wait, so periods always settle in order.

Because the job always works up to yesterday, a run missed for a day or two catches up by itself.

## What the app shows

- **BDM page (Overview):**
  - A new Settlement card shows Monthly or Weekly, when it runs, the period being earned now with its run day and figures so far, and any waiting change.
  - "Change" opens the dialog. It is switched off while in preview.
- **BDMs list:** "Settled monthly" or "Settled weekly" under the share %.
- **Settlements page:**
  - The Month column is now Period ("December 2026", "11–17 Jan 2027 · Weekly").
  - A new "Settled" filter shows Monthly, Weekly or both.
  - The note explains both schedules.
  - Failed weekly periods rerun with `periodStart`.
- **Add BDM:** a "Settled" choice, shown only when the switch is on.
- **BDM's own pages:**
  - My desk shows this week's net result and share for a weekly BDM, with "Settled into platform money on Mon 25 Jan".
  - Revenue explains the Monday rule.
  - Profile shows the schedule and any waiting change.

## Open questions for the backend team

- [ ] Is "cut at month ends" acceptable? The alternative is whole Mon–Sun weeks, which would need a rule for which month's % applies and how a schedule change lands mid-week.
- [ ] Should switching to weekly be refused while the BDM is below zero, or has a failed settlement waiting?
- [ ] Is 00:00 IST Monday fine, or should weekly runs wait until trading has closed for the week (for example Saturday 00:00 IST)? The app takes the dates from the backend wherever it can, but the rule text says Monday.
- [ ] Should the dashboard's "Dream Capital's share, this month" add up weekly settlements already done plus the open period? Today it is net × % for the month, which is the same total.
- [ ] Can `/broker/settlements` take `bdmId` and `every` filters? The app filters in the browser for now.
