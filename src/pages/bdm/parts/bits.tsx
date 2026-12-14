import { AlertTriangle, Lock } from "lucide-react";
import { toast } from "sonner";
import type { ClientRow, IbRow, ReferrerInput } from "@/api";
import { fullName } from "@/lib/format";
import { Note } from "@/components/common/bits";
import { SimpleSelect } from "@/components/common/forms";
import { fmtUsd } from "@/lib/format";

/** Shown wherever platform money matters, when it's below zero. */
export function BelowZeroNote({ left: raw, daysLeft }: { left: number | string; daysLeft: number | null }) {
  const left = Number(raw);
  if (left >= 0) return null;
  return (
    <Note tone="neg" icon={<AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}>
      <span className="font-semibold">Below zero ({fmtUsd(left)}):</span> you can't approve any request, deposit or withdrawal, or credit a client until you top up.{" "}
      {daysLeft !== null ? (
        <>
          Top up within <span className="font-semibold">{daysLeft} day{daysLeft === 1 ? "" : "s"}</span> or you'll be deactivated.
        </>
      ) : (
        "Top up to start approving again."
      )}
    </Note>
  );
}

/** Deposits and withdrawals are closed while a BDM is deactivated (they can't sign in, so this rarely shows). */
export function DeactivatedNote({ active }: { active: boolean }) {
  if (active) return null;
  return (
    <Note tone="neg" icon={<Lock className="mt-0.5 h-4 w-4 shrink-0" />}>
      You're deactivated. Your clients can still trade, but deposits and withdrawals are closed.
    </Note>
  );
}

/** "BDM", "IB:12" or "CLIENT:34" ⇄ a referrer. */
export function referrerKey(r: { type: ReferrerInput["type"]; id?: number | null }): string {
  return r.type === "BDM" ? "BDM" : `${r.type}:${r.id}`;
}

export function referrerFromKey(k: string): ReferrerInput {
  if (k === "BDM") return { type: "BDM" };
  const [type, id] = k.split(":");
  return { type: type as "IB" | "CLIENT", id: Number(id) };
}

/**
 * Who referred a client: the BDM, one of their IBs or one of their clients.
 * There are no referral links: the BDM picks.
 */
export function ReferrerPicker({ value, onChange, ibs, clients, excludeId, id }: { value: string; onChange: (k: string) => void; ibs: IbRow[]; clients: ClientRow[]; excludeId?: number; id?: string }) {
  const options = [
    { value: "BDM", label: "Me (direct)" },
    ...ibs.filter((i) => !i.removedAt && i.ibUserId !== excludeId).map((i) => ({ value: `IB:${i.ibUserId}`, label: `IB: ${fullName(i.user)}` })),
    ...clients.filter((c) => c.id !== excludeId).map((c) => ({ value: `CLIENT:${c.id}`, label: `Client: ${fullName(c)}` })),
  ];
  return <SimpleSelect id={id} value={value} onChange={onChange} options={options} aria-label="Who referred them" />;
}

/** QR codes: PNG or JPG, 1 MB or less. Proofs: PNG, JPG or PDF, 5 MB or less (§1). */
export const QR_FILE = { types: ["image/png", "image/jpeg"], maxBytes: 1_048_576, label: "a PNG or JPG image" };
export const PROOF_FILE = { types: ["image/png", "image/jpeg", "application/pdf"], maxBytes: 5 * 1_048_576, label: "a PNG, JPG or PDF" };

/** Refuses a file the server would refuse, before uploading it. */
export function checkFile(file: File, rule: { types: string[]; maxBytes: number; label: string }): File {
  if (!rule.types.includes(file.type)) throw new Error(`Use ${rule.label}.`);
  if (file.size > rule.maxBytes) throw new Error(`The file is over ${Math.round(rule.maxBytes / 1_048_576)} MB.`);
  return file;
}

/**
 * For dialog submit handlers: shows a success toast and returns true, so the
 * dialog closes even when the server answers with no body.
 */
export const done = (message: string) => () => {
  toast.success(message);
  return true as const;
};
