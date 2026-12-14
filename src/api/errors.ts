import type { ApiError } from "./types";

function asApiError(e: unknown): ApiError | undefined {
  const err = e as Partial<ApiError> | undefined;
  return typeof err?.status === "number" ? (err as ApiError) : undefined;
}

/** The message to show for a failed call. The server writes them to be shown. */
export function errorMessage(e: unknown): string {
  return asApiError(e)?.data?.message ?? (e instanceof Error ? e.message : "Something went wrong.");
}

export const errorStatus = (e: unknown): number | undefined => asApiError(e)?.status;

/** 409: already decided (double click), reference used, month settled… Show it and refresh the list. */
export const isConflict = (e: unknown) => errorStatus(e) === 409;

/** 503: a prerequisite isn't set up yet (no platform rate, price gateway not running). */
export const isNotReady = (e: unknown) => errorStatus(e) === 503;

/** 404: missing, or another BDM's. */
export const isNotFound = (e: unknown) => errorStatus(e) === 404;
