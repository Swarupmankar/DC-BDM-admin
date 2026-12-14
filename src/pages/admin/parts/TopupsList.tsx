import { useState } from "react";
import { Check, X } from "lucide-react";
import type { PayoutKind, Topup } from "@/api";
import { useConfirmTopupMutation, useRejectTopupMutation } from "@/api";
import { Badge, Mono, Money, RecordedByAdmin } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { ConfirmDialog, TextDialog } from "@/components/common/forms";
import { Button } from "@/components/ui/button";
import { PAY_KIND, fmtDateTime, fmtLocal, fmtUsd, timeAgo } from "@/lib/format";
import { useBdmName } from "./filters";

/** The method is free text on the server; known kinds get their label. */
const methodText = (m: string) => PAY_KIND[m as PayoutKind] ?? m;

/**
 * Payments BDMs say they sent to Dream Capital. Confirming adds the amount to
 * the BDM's platform money (a TOPUP ledger line); rejecting changes nothing.
 */
export function TopupsList({ rows, loading, showBdm = true, empty }: { rows: Topup[] | undefined; loading?: boolean; showBdm?: boolean; empty?: string }) {
  const [confirming, setConfirming] = useState<Topup | null>(null);
  const [rejecting, setRejecting] = useState<Topup | null>(null);
  const [confirm] = useConfirmTopupMutation();
  const [reject] = useRejectTopupMutation();
  const bdmName = useBdmName();
  const nameOf = (t: Topup) => t.bdmName ?? bdmName(t.bdmId);

  return (
    <>
      <DataTable
        rows={rows}
        loading={loading}
        rowKey={(t) => t.id}
        empty={empty ?? "No top-ups."}
        columns={[
          {
            key: "sent",
            header: "Sent",
            cell: (t) => (
              <div>
                <div>{fmtDateTime(t.createdAt)}</div>
                <div className="text-[11.5px] text-muted-foreground">{timeAgo(t.createdAt)}</div>
              </div>
            ),
          },
          ...(showBdm ? [{ key: "bdm", header: "BDM", cell: (t: Topup) => <span className="font-medium">{nameOf(t)}</span> }] : []),
          {
            key: "amount",
            header: "Amount",
            align: "right",
            cell: (t) => (
              <div>
                <div className="font-semibold">
                  <Money value={t.amountUsd} />
                </div>
                {t.amountLocal !== null && t.currency !== "USD" && (
                  <div className="num text-[11.5px] text-muted-foreground">
                    {fmtLocal(t.amountLocal, t.currency)}
                    {t.currency === "INR" ? "" : " · 1:1"}
                  </div>
                )}
              </div>
            ),
          },
          { key: "method", header: "Method", cell: (t) => methodText(t.method) },
          { key: "ref", header: "Reference", cell: (t) => <div className="max-w-[220px] whitespace-normal"><Mono>{t.reference}</Mono></div> },
          { key: "proof", header: "Proof", hideOnMobile: true, cell: (t) => (t.proofUrl ? <a href={t.proofUrl} target="_blank" rel="noreferrer" className="text-brand-text underline">Open</a> : <span className="text-muted-foreground">None</span>) },
          {
            key: "status",
            header: "Status",
            cell: (t) => (
              <div className="max-w-[220px] whitespace-normal">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge status={t.status} />
                  {t.recordedByAdmin && <RecordedByAdmin />}
                </div>
                {t.decidedAt && <div className="mt-0.5 text-[11.5px] text-muted-foreground">{fmtDateTime(t.decidedAt)}</div>}
                {t.reason && <div className="mt-0.5 text-[11.5px] text-neg">{t.reason}</div>}
              </div>
            ),
          },
          {
            key: "actions",
            header: "",
            cell: (t) =>
              t.status === "PENDING" ? (
                <div className="flex justify-end gap-1.5">
                  <Button size="sm" onClick={() => setConfirming(t)}>
                    <Check /> Confirm
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setRejecting(t)}>
                    <X /> Reject
                  </Button>
                </div>
              ) : null,
          },
        ]}
      />
      <ConfirmDialog
        open={!!confirming}
        onOpenChange={(o) => !o && setConfirming(null)}
        title="Confirm this top-up?"
        description={confirming ? `Only when the money has arrived. This adds ${fmtUsd(confirming.amountUsd)} to ${nameOf(confirming)}'s platform money.` : undefined}
        confirmLabel="Confirm: money arrived"
        onConfirm={() => confirm(confirming!.id).unwrap().then(() => true)}
      >
        {confirming && (
          <div className="rounded-lg border bg-muted/50 px-3 py-2 text-[13px]">
            {methodText(confirming.method)} · reference <Mono>{confirming.reference}</Mono>
          </div>
        )}
      </ConfirmDialog>
      <TextDialog
        open={!!rejecting}
        onOpenChange={(o) => !o && setRejecting(null)}
        title="Reject this top-up?"
        description={rejecting ? `${nameOf(rejecting)} sees the reason. Platform money doesn't change.` : undefined}
        label="Reason"
        placeholder="e.g. No payment arrived with this reference."
        confirmLabel="Reject"
        destructive
        multiline
        onSubmit={(reason) => reject({ id: rejecting!.id, reason }).unwrap().then(() => true)}
      />
    </>
  );
}
