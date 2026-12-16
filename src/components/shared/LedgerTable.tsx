import type { ReactNode } from "react";
import type { LedgerKind, LedgerLine } from "@/api";
import { Mono, Money } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { LEDGER_KIND, fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const KIND_HINT: Record<LedgerKind, string> = {
  TOPUP: "Confirmed by the admin",
  DEPOSIT_APPROVAL: "Client's wallet went up",
  DIRECT_CREDIT: "Added by the BDM",
  WITHDRAWAL_PAID: "BDM paid the client",
  IB_COMMISSION: "Into the IB's wallet",
  PARTNERSHIP_PROFIT: "Share settled",
  PARTNERSHIP_LOSS: "Share settled",
  MONEY_BACK: "Paid to the BDM",
  ADMIN_CORRECTION: "Given, set or removed by the admin",
};

/** A BDM's platform money ledger: every line with date, kind, client, reference and balance after. */
export function LedgerTable({ rows, loading, empty }: { rows: LedgerLine[] | undefined; loading?: boolean; empty?: ReactNode }) {
  return (
    <DataTable
      rows={rows}
      loading={loading}
      rowKey={(l) => l.id}
      empty={empty ?? "No platform money moves yet."}
      columns={[
        { key: "at", header: "Date", cell: (l) => fmtDateTime(l.createdAt) },
        {
          key: "kind",
          header: "Kind",
          cell: (l) => (
            <div>
              <div className="font-medium">{LEDGER_KIND[l.kind]}</div>
              <div className="text-[11.5px] text-muted-foreground">{KIND_HINT[l.kind]}</div>
            </div>
          ),
        },
        { key: "client", header: "Client", cell: (l) => (l.clientUserId ? `ID ${l.clientUserId}` : <span className="text-muted-foreground">—</span>) },
        {
          key: "ref",
          header: "Reference / note",
          cell: (l) => (
            <div className="max-w-[280px] whitespace-normal">
              {l.reference && <Mono>{l.reference}</Mono>}
              {l.note && <div className="text-[11.5px] text-muted-foreground">{l.note}</div>}
              {!l.reference && !l.note && <span className="text-muted-foreground">—</span>}
            </div>
          ),
        },
        {
          key: "amount",
          header: "Amount",
          align: "right",
          cell: (l) => <span className={cn("num font-semibold", l.direction === 1 ? "text-pos" : "text-neg")}>{l.direction === 1 ? "+" : "−"}<Money value={l.amountUsd} /></span>,
        },
        { key: "after", header: "Balance after", align: "right", cell: (l) => <Money value={l.balanceAfter} className={cn("font-semibold", Number(l.balanceAfter) < 0 && "text-neg")} /> },
        { key: "by", header: "By", cell: (l) => <span className="text-muted-foreground">{createdByText(l.createdBy)}</span>, hideOnMobile: true },
      ]}
    />
  );
}

/** "broker:1" → "Admin", "bdm:3" → "BDM", "system" → "System". */
function createdByText(by: string): string {
  const role = by.split(":")[0];
  return role === "broker" ? "Admin" : role === "bdm" ? "BDM" : "System";
}
