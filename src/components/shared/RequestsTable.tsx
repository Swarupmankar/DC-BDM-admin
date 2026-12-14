import type { ReactNode } from "react";
import type { RequestRow } from "@/api";
import { Badge, Mono, Money } from "@/components/common/bits";
import { DataTable, type Column } from "@/components/common/DataTable";
import { bdmLabel, fmtDateTime, fmtLocal, fullName, modeText, payoutDetailsText, timeAgo } from "@/lib/format";

const TYPE_TEXT: Record<RequestRow["transactionType"], string> = { DEPOSIT: "Deposit", WITHDRAW: "Withdrawal", DIRECT_CREDIT: "Direct credit" };

/**
 * Client and IB deposit and withdrawal requests: both amounts, the rate the
 * request was made at, the method, the references and late marks.
 */
export function RequestsTable({
  rows,
  loading,
  showBdm,
  actions,
  empty,
}: {
  rows: RequestRow[] | undefined;
  loading?: boolean;
  showBdm?: boolean;
  actions?: (r: RequestRow) => ReactNode;
  empty?: ReactNode;
}) {
  const columns: Column<RequestRow>[] = [
    {
      key: "when",
      header: "Sent",
      cell: (r) => (
        <div>
          <div>{fmtDateTime(r.createdAt)}</div>
          <div className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
            {timeAgo(r.createdAt)}
            {r.late && <Badge status="LATE">Late · over 24 h</Badge>}
          </div>
        </div>
      ),
    },
    {
      key: "who",
      header: "Client",
      cell: (r) => (
        <div>
          <div className="font-medium">{fullName(r.user)}</div>
          <div className="text-[11.5px] text-muted-foreground">ID {r.userId}</div>
        </div>
      ),
    },
    ...(showBdm ? [{ key: "bdm", header: "BDM", cell: (r: RequestRow) => (r.bdm ? bdmLabel(r.bdm.name, r.bdm.id) : "—") }] : []),
    { key: "type", header: "Type", cell: (r) => TYPE_TEXT[r.transactionType] },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (r) => (
        <div>
          <div className="font-semibold">
            <Money value={r.amount} />
          </div>
          {r.inrAmount && (
            <div className="num text-[11.5px] text-muted-foreground">
              {fmtLocal(r.inrAmount, "INR")} at ₹{r.fxRate}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "method",
      header: "Method",
      cell: (r) =>
        r.transactionType === "WITHDRAW" ? (
          <div className="max-w-[220px] whitespace-normal">
            <div>Pay {r.mode === "CRYPTO" ? "in" : "by"} {modeText(r)}</div>
            <div className="text-[11.5px] text-muted-foreground [overflow-wrap:anywhere]">{payoutDetailsText(r)}</div>
          </div>
        ) : (
          <div className="max-w-[220px] whitespace-normal">
            <div>{r.paymentMethod?.label ?? modeText(r)}</div>
            {r.mode === "CRYPTO" && <div className="text-[11.5px] text-muted-foreground">{modeText(r)}</div>}
          </div>
        ),
    },
    {
      key: "ref",
      header: "Reference",
      cell: (r) => (
        <div className="max-w-[200px] whitespace-normal">
          {r.utrNo && <Mono>{r.utrNo}</Mono>}
          {r.payoutReference && (
            <div className="text-[11.5px] text-muted-foreground">
              Paid: <Mono>{r.payoutReference}</Mono>
            </div>
          )}
          {!r.utrNo && !r.payoutReference && <span className="text-muted-foreground">—</span>}
          {r.proofUrl && (
            <a href={r.proofUrl} target="_blank" rel="noreferrer" className="block text-[11.5px] text-primary underline">
              View proof
            </a>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <div className="max-w-[220px] whitespace-normal">
          <Badge status={r.transactionStatus} />
          {r.transactionStatus === "PENDING" && r.transactionType === "WITHDRAW" && <div className="mt-0.5 text-[11.5px] text-muted-foreground">Amount held in the wallet</div>}
          {r.transactionStatus !== "PENDING" && r.updatedAt && <div className="mt-0.5 text-[11.5px] text-muted-foreground">{fmtDateTime(r.updatedAt)}</div>}
          {r.rejectionReason && <div className="mt-0.5 text-[11.5px] text-neg">{r.rejectionReason}</div>}
          {r.note && <div className="mt-0.5 text-[11.5px] text-muted-foreground">{r.note}</div>}
        </div>
      ),
    },
    ...(actions ? [{ key: "actions", header: "", cell: (r: RequestRow) => <div className="flex justify-end gap-1.5">{actions(r)}</div> }] : []),
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} loading={loading} empty={empty ?? "No requests."} rowClassName={(r) => (r.late ? "bg-neg-soft/40" : undefined)} />;
}
