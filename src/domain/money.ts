/**
 * Small money and date rules shared by the screens.
 * The server applies the same ones; these are for display and form checks.
 */

/** Rounds to the cent, half away from zero, the same way for profits and losses. */
export function round2(value: number | string): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  const r = Math.sign(n) * Math.round(Math.abs(n) * 100 + 1e-9) / 100;
  return r === 0 ? 0 : r;
}

/** The BDM's share of a month's net revenue: net × % rounded to the cent. */
export function shareOf(netRevenue: number, percent: number): number {
  return round2((netRevenue * percent) / 100);
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const plain = new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** "$1,234.50", "−$160.00". Takes the API's decimal strings too (display only). */
export function fmtUsd(n: number | string, opts: { sign?: boolean; short?: boolean } = {}): string {
  const v = round2(n);
  const body = (opts.short ? usd0 : usd).format(Math.abs(v));
  if (v < 0) return `−${body}`;
  if (opts.sign && v > 0) return `+${body}`;
  return body;
}

export function fmtLocal(value: number | string, currency: string): string {
  const amount = Number(value);
  if (currency === "INR") return inr.format(amount);
  if (currency === "USD") return fmtUsd(amount);
  return `${plain.format(amount)} ${currency}`;
}

export function fmtNum(n: number | string): string {
  return plain.format(Number(n));
}

// ------------------------------------------------------------------ India time

/**
 * Month ends, "today" and the 24-hour late rule all use India time (IST,
 * Asia/Kolkata), whatever the browser's own time zone. India has no daylight
 * saving, so IST is always UTC+05:30.
 */
export const TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MS = 330 * 60_000;
const pad = (n: number) => String(n).padStart(2, "0");

/** A moment's date and time as a clock in India shows them. */
export function istParts(date: string | number | Date) {
  const d = new Date(new Date(date).getTime() + IST_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
}

/** The moment an IST clock shows this date and time. Days and months may overflow, like Date.UTC. */
export function istTime(year: number, month: number, day: number, hour = 0, minute = 0): number {
  return Date.UTC(year, month - 1, day, hour, minute) - IST_OFFSET_MS;
}

/** "YYYY-MM-DD" of a moment, in IST. */
export function dayOf(date: string | number | Date): string {
  const p = istParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

// ------------------------------------------------------------------ months

/** "YYYY-MM" of a moment, in IST. */
export function monthOf(date: string | number | Date): string {
  const p = istParts(date);
  return `${p.year}-${pad(p.month)}`;
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}

/** The first moment of a month: midnight IST on the 1st. */
export function monthStart(month: string): Date {
  const [y, m] = month.split("-").map(Number);
  return new Date(istTime(y, m, 1));
}

export function monthLabel(month: string): string {
  return monthStart(month).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: TIME_ZONE });
}

export const DAY_MS = 86_400_000;
export const LATE_AFTER_MS = 24 * 3_600_000;

// ------------------------------------------------------------------ settlement periods

/**
 * A BDM is settled monthly or weekly. A monthly period is the whole month. A
 * weekly period is Monday to Sunday, cut at the month's ends, so it never
 * crosses a month: each part settles at its own month's %, and a change of
 * schedule (which counts from the 1st) leaves no day out or settled twice.
 * Days are "YYYY-MM-DD" in India time. A period settles at midnight IST at
 * the start of the day after its last day.
 */
export type Every = "MONTH" | "WEEK";
export interface Period {
  start: string;
  /** Last day, included. */
  end: string;
}

const dayIndex = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
};
const fromIndex = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

export function addDays(day: string, n: number): string {
  return fromIndex(dayIndex(day) + n);
}

/** 1 = Monday … 7 = Sunday. */
export function weekday(day: string): number {
  return ((new Date(dayIndex(day) * DAY_MS).getUTCDay() + 6) % 7) + 1;
}

export function firstDayOf(month: string): string {
  return `${month}-01`;
}

export function lastDayOf(month: string): string {
  return addDays(firstDayOf(addMonths(month, 1)), -1);
}

/** The settlement period a day falls in. */
export function periodOf(every: Every, day: string): Period {
  const month = day.slice(0, 7);
  const first = firstDayOf(month);
  const last = lastDayOf(month);
  if (every === "MONTH") return { start: first, end: last };
  const monday = addDays(day, 1 - weekday(day));
  const sunday = addDays(monday, 6);
  return { start: monday < first ? first : monday, end: sunday > last ? last : sunday };
}

/** Every period of a month, in order. */
export function periodsOf(every: Every, month: string): Period[] {
  const out: Period[] = [];
  for (let p = periodOf(every, firstDayOf(month)); p.start.startsWith(month); p = periodOf(every, addDays(p.end, 1))) out.push(p);
  return out;
}

/** The day a period settles on (its run starts at 00:00 IST that day). */
export function runDayOf(p: Period): string {
  return addDays(p.end, 1);
}

const dayFmt = (day: string, opts: Intl.DateTimeFormatOptions) => new Date(dayIndex(day) * DAY_MS).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });

/** "Mon 21 Dec". */
export function dayLabel(day: string): string {
  return dayFmt(day, { weekday: "short", day: "numeric", month: "short" });
}

/** "December 2026" for a whole month, "7–13 Dec 2026" for part of one, "1 Jan 2027" for a single day. */
export function periodLabel(p: Period): string {
  const month = p.start.slice(0, 7);
  if (p.start === firstDayOf(month) && p.end === lastDayOf(month)) return monthLabel(month);
  const tail = dayFmt(p.end, { day: "numeric", month: "short", year: "numeric" });
  return p.start === p.end ? tail : `${Number(p.start.slice(8))}–${tail}`;
}

export const EVERY_TEXT: Record<Every, string> = { MONTH: "Monthly", WEEK: "Weekly" };

/** How a schedule runs, in one line. */
export function everyRule(every: Every): string {
  return every === "MONTH"
    ? "On the 1st, for the month before."
    : "Every Monday, for Monday to Sunday. A week that crosses into a new month is split at the month end.";
}
export const BELOW_ZERO_DAYS = 7;

/** Days left before a BDM below zero is deactivated (7 days after it went below zero). */
export function daysLeftBelowZero(belowZeroSince: string | null, now: number): number | null {
  if (!belowZeroSince) return null;
  const end = new Date(belowZeroSince).getTime() + BELOW_ZERO_DAYS * DAY_MS;
  return Math.max(0, Math.ceil((end - now) / DAY_MS));
}

// ------------------------------------------------------------------ checks

/** The backend's rule (§3.5): 8+ characters with an upper-case letter, a lower-case letter, a number and a special character. */
export function passwordProblem(pw: string): string | null {
  const missing = [
    pw.length < 8 && "8 characters",
    !/[A-Z]/.test(pw) && "an upper-case letter",
    !/[a-z]/.test(pw) && "a lower-case letter",
    !/[0-9]/.test(pw) && "a number",
    !/[^A-Za-z0-9]/.test(pw) && "a special character",
  ].filter(Boolean);
  return missing.length ? `Add ${missing.join(", ")}.` : null;
}

/** A password made in the browser that meets the rule, shown once and never kept. */
export function generatePassword(length = 14): string {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#$%&*?-_"];
  const all = sets.join("");
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => all[b % all.length]);
  // One from each set first, so the rule always holds.
  sets.forEach((set, i) => (chars[i] = set[bytes[i] % set.length]));
  return chars.join("");
}

export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const UPI_RE = /^[a-z0-9._-]{2,256}@[a-z][a-z0-9.-]{1,63}$/;
export const ACCOUNT_NUMBER_RE = /^[0-9]{6,20}$/;

/** Wallet address checks per network: TRC20 starts with T (34 chars); ERC20 and BEP20 are 0x + 40 hex. */
export function walletProblem(network: string | null | undefined, address: string): string | null {
  if (!/^[A-Za-z0-9]{20,100}$/.test(address)) return "Enter the wallet address: 20 to 100 letters and numbers.";
  if (network === "TRC20" && !/^T[A-Za-z0-9]{33}$/.test(address)) return "A TRC20 address starts with T and has 34 characters.";
  if ((network === "ERC20" || network === "BEP20") && !/^0x[0-9a-fA-F]{40}$/.test(address)) return `${network === "ERC20" ? "An" : "A"} ${network} address starts with 0x and has 42 characters.`;
  return null;
}
