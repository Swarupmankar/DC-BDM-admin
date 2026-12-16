/** The backend's base URL, e.g. https://api.example.com/v1. Every path in endpoints.ts starts after it. */
const raw = import.meta.env.VITE_API_BASE_URL as string | undefined;
if (!raw) throw new Error("Set VITE_API_BASE_URL in .env.local (see .env.example).");

export const API_BASE_URL = raw.replace(/\/+$/, "");

/** How long an unused query result stays cached, in seconds. */
export const CACHE_SECONDS = 60;

/** Polling for the badges ("waiting requests", dashboard counters), in ms. */
export const BADGE_POLL_MS = 30_000;

/**
 * Account types (admin menu): the screens are built, but the backend for them
 * isn't ready yet. While this is false the page shows a "Preview" notice, loads
 * nothing and saves nothing. Set it to true once /broker/plans/* is live.
 */
export const ACCOUNT_TYPES_LIVE = false;

/**
 * Weekly settlement: the screens are built, but the backend doesn't do it yet
 * (BACKEND_NOTES_WEEKLY_SETTLEMENT.md). Weekly rows and periods the backend
 * sends are always shown; while this is false the admin can't switch a BDM to
 * weekly. Turn it on with VITE_WEEKLY_SETTLEMENT_LIVE=true in .env.local.
 */
export const WEEKLY_SETTLEMENT_LIVE = import.meta.env.VITE_WEEKLY_SETTLEMENT_LIVE === "true";
