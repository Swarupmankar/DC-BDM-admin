/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The backend base URL, including /v1. */
  readonly VITE_API_BASE_URL?: string;
  /** "true" turns on switching a BDM to weekly settlement (preview). */
  readonly VITE_WEEKLY_SETTLEMENT_LIVE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
