import { useState } from "react";
import { RotateCcw } from "lucide-react";
import type { Settlement } from "@/api";
import { useRerunSettlementMutation } from "@/api";
import { Badge, Card, Money } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { ConfirmDialog } from "@/components/common/forms";
import { Button } from "@/components/ui/button";
import { fmtDateTime, monthLabel, percentText } from "@/lib/format";
import { round2 } from "@/domain/money";
import { useBdmName } from "./filters";

/** Each settled month: net revenue, %, the BDM's share, Dream Capital's share and the ledger line it wrote. */
export function SettlementsTable({ rows, loading, showBdm = true }: { rows: Settlement[] | undefined; loading?: boolean; showBdm?: boolean }) {
  const bdmName = useBdmName();
  return (
    <DataTable
      rows={rows}
      loading={loading}
      rowKey={(s) => s.id}
      empty="No settlements yet."
      columns={[
        { key: "month", header: "Month", cell: (s) => <span className="font-medium">{monthLabel(s.month)}</span> },
        ...(showBdm ? [{ key: "bdm", header: "BDM", cell: (s: Settlement) => bdmName(s.bdmId) }] : []),
        { key: "result", header: "Clients' P&L", align: "right", hideOnMobile: true, cell: (s) => <Money value={s.clientsPnl} sign /> },
        { key: "net", header: "Net revenue", align: "right", cell: (s) => <Money value={s.netRevenue} tone sign className="font-semibold" /> },
        { key: "pct", header: "%", align: "right", cell: (s) => <span className="num">{percentText(s.percent)}</span> },
        { key: "share", header: "BDM share", align: "right", cell: (s) => <Money value={s.share} tone sign className="font-semibold" /> },
        { key: "dc", header: "Dream Capital", align: "right", cell: (s) => <Money value={s.share === null ? null : round2(Number(s.netRevenue) - Number(s.share))} tone sign /> },
        {
          key: "ledger",
          header: "Ledger line",
          cell: (s) =>
            s.ledgerId ? (
              <span className="text-[12.5px]">
                #{s.ledgerId} · {Number(s.share) > 0 ? "profit added" : "loss taken off"}
              </span>
            ) : (
              <span className="text-[12.5px] text-muted-foreground">None (share was $0)</span>
            ),
        },
        { key: "ran", header: "Ran", hideOnMobile: true, cell: (s) => fmtDateTime(s.ranAt) },
      ]}
    />
  );
}

/** Settlement rows with status failed: the month didn't settle. Only these can be rerun. */
export function FailedSettlements({ rows }: { rows: Settlement[] | undefined }) {
  const [rerun] = useRerunSettlementMutation();
  const [pick, setPick] = useState<Settlement | null>(null);
  const bdmName = useBdmName();
  if (!rows?.length) return null;
  return (
    <Card title="Failed runs" description="These months didn't settle. Rerun only after checking why it failed." className="mb-4 border-neg/40">
      <DataTable
        rows={rows}
        rowKey={(f) => `${f.bdmId}-${f.month}`}
        columns={[
          { key: "month", header: "Month", cell: (f) => <span className="font-medium">{monthLabel(f.month)}</span> },
          { key: "bdm", header: "BDM", cell: (f) => bdmName(f.bdmId) },
          { key: "status", header: "Status", cell: () => <Badge status="FAILED" /> },
          { key: "error", header: "What happened", cell: (f) => <span className="whitespace-normal text-[12.5px]">{f.error}</span> },
          { key: "at", header: "When", cell: (f) => fmtDateTime(f.ranAt) },
          {
            key: "act",
            header: "",
            cell: (f) => (
              <div className="flex justify-end">
                <Button size="sm" onClick={() => setPick(f)}>
                  <RotateCcw /> Rerun
                </Button>
              </div>
            ),
          },
        ]}
      />
      <ConfirmDialog
        open={!!pick}
        onOpenChange={(o) => !o && setPick(null)}
        title={pick ? `Rerun ${monthLabel(pick.month)} for ${bdmName(pick.bdmId)}?` : ""}
        description="It works out the month's net revenue from closed trades on real accounts, applies the % in force on the month's first day and writes one ledger line. It can't run twice."
        confirmLabel="Rerun"
        onConfirm={() => rerun({ bdmId: pick!.bdmId, month: pick!.month }).unwrap().then(() => true)}
      />
    </Card>
  );
}
