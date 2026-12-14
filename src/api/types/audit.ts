import type { IsoTime, PageParams } from "./common";

/** §10 audit line. `id` and `objectId` are strings. */
export interface AuditLine {
  id: string;
  brokerId: number;
  actorRole: "BROKER" | "BDM" | "SYSTEM";
  actorId: number | null;
  action: string;
  objectType: string;
  objectId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  at: IsoTime;
}

export interface AuditFilters extends PageParams {
  objectType?: string;
  objectId?: string;
  action?: string;
  actorRole?: AuditLine["actorRole"];
  from?: string;
  to?: string;
}
