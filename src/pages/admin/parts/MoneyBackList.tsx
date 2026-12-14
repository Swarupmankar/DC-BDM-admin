import { useState } from "react";
import { Check, X } from "lucide-react";
import type { MoneyBack } from "@/api";
import { useBdmsQuery, usePayMoneyBackMutation, useRejectMoneyBackMutation } from "@/api";
import { Badge, Mono, Money } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { TextDialog } from "@/components/common/forms";
import { Button } from "@/components/ui/button";
import { bdmLabel, PAY_KIND, fmtDateTime, fmtUsd, timeAgo } from "@/lib/format";

/** "name@bank", or the bank or wallet fields on one line. */
const detailsText = (m: MoneyBack) => Object.values(m.payoutDetails).filter(Boolean).join(" · ");
const nameOf = (m: MoneyBack, bdms: { id: number; name: string }[] | undefined) => bdmLabel(m.bdm?.name ?? bdms?.find((b) => b.id === m.bdmId)?.name, m.bdmId);

/**
 * BDMs' requests to get platform money back. Marking one paid takes the
 * amount off their platform money (a MONEY_BACK ledger line); the server
 * refuses if they have less left.
 */
export function MoneyBackList({ rows, loading, showBdm = true, empty }: { rows: MoneyBack[] | undefined; loading?: boolean; showBdm?: boolean; empty?: string }) {
  const bdms = useBdmsQuery();
  const leftOf = (id: number) => {
    const b = bdms.data?.find((x) => x.id === id);
    return b ? Number(b.balance) : undefined;
  };
  const [paying, setPaying] = useState<MoneyBack | null>(null);
  const [rejecting, setRejecting] = useState<MoneyBack | null>(null);
  const [pay] = usePayMoneyBackMutation();
  const [reject] = useRejectMoneyBackMutation();

  return (
    <>
      <DataTable
        rows={rows}
        loading={loading}
        rowKey={(m) => m.id}
        empty={empty ?? "No money-back requests."}
        columns={[
          {
            key: "sent",
            header: "Asked",
            cell: (m) => (
              <div>
                <div>{fmtDateTime(m.createdAt)}</div>
                <div className="text-[11.5px] text-muted-foreground">{timeAgo(m.createdAt)}</div>
              </div>
            ),
          },
          ...(showBdm ? [{ key: "bdm", header: "BDM", cell: (m: MoneyBack) => <span className="font-medium">{nameOf(m, bdms.data)}</span> }] : []),
          { key: "amount", header: "Amount", align: "right", cell: (m) => <Money value={m.amountUsd} className="font-semibold" /> },
          {
            key: "left",
            header: "BDM has left",
            align: "right",
            cell: (m) => {
              const left = leftOf(m.bdmId);
              if (left === undefined) return <span className="text-muted-foreground">—</span>;
              return (
                <div>
                  <Money value={left} className={left < 0 ? "text-neg" : undefined} />
                  {m.status === "PENDING" && left < Number(m.amountUsd) && <div className="text-[11.5px] text-neg">Less than asked</div>}
                </div>
              );
            },
          },
          {
            key: "payout",
            header: "Pay them by",
            cell: (m) => (
              <div className="max-w-[240px] whitespace-normal">
                <div>{PAY_KIND[m.payoutKind]}</div>
                <div className="text-[11.5px] text-muted-foreground [overflow-wrap:anywhere]">{detailsText(m)}</div>
              </div>
            ),
          },
          {
            key: "status",
            header: "Status",
            cell: (m) => (
              <div className="max-w-[220px] whitespace-normal">
                <Badge status={m.status} />
                {m.paidReference && (
                  <div className="mt-0.5 text-[11.5px] text-muted-foreground">
                    Ref <Mono>{m.paidReference}</Mono>
                  </div>
                )}
                {m.decidedAt && <div className="mt-0.5 text-[11.5px] text-muted-foreground">{fmtDateTime(m.decidedAt)}</div>}
                {m.reason && <div className="mt-0.5 text-[11.5px] text-neg">{m.reason}</div>}
              </div>
            ),
          },
          {
            key: "actions",
            header: "",
            cell: (m) =>
              m.status === "PENDING" ? (
                <div className="flex justify-end gap-1.5">
                  <Button size="sm" onClick={() => setPaying(m)}>
                    <Check /> Mark paid
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setRejecting(m)}>
                    <X /> Reject
                  </Button>
                </div>
              ) : null,
          },
        ]}
      />
      <TextDialog
        open={!!paying}
        onOpenChange={(o) => !o && setPaying(null)}
        title="Mark this money back as paid?"
        description={paying ? `Pay ${nameOf(paying, bdms.data)} ${fmtUsd(paying.amountUsd)} first, then enter the payment reference. This takes ${fmtUsd(paying.amountUsd)} off their platform money.` : undefined}
        label="Payment reference"
        placeholder="e.g. NEFT or transaction reference"
        confirmLabel="Mark paid"
        onSubmit={(paidReference) => pay({ id: paying!.id, paidReference }).unwrap().then(() => true)}
      >
        {paying && (
          <div className="rounded-lg border bg-muted/50 px-3 py-2 text-[13px]">
            {PAY_KIND[paying.payoutKind]}: {detailsText(paying)}
          </div>
        )}
      </TextDialog>
      <TextDialog
        open={!!rejecting}
        onOpenChange={(o) => !o && setRejecting(null)}
        title="Reject this request?"
        description={rejecting ? `${nameOf(rejecting, bdms.data)} sees the reason. Platform money doesn't change.` : undefined}
        label="Reason"
        confirmLabel="Reject"
        destructive
        multiline
        onSubmit={(reason) => reject({ id: rejecting!.id, reason }).unwrap().then(() => true)}
      />
    </>
  );
}
