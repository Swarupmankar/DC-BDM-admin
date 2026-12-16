import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Power, PowerOff, UserPlus } from "lucide-react";
import type { BdmListItem } from "@/api";
import { useBdmsQuery } from "@/api";
import { errorMessage } from "@/api";
import { Badge, Card, ErrorNote, Money, PageHeader } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { Button } from "@/components/ui/button";
import { percentText } from "@/lib/format";
import { ActiveDialog, AddBdmDialog } from "./parts/bdmDialogs";
import { bdmDaysLeft, daysLeftText } from "./parts/words";

export default function AdminBdms() {
  const q = useBdmsQuery();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [switching, setSwitching] = useState<BdmListItem | null>(null);

  return (
    <>
      <PageHeader
        title="BDMs"
        description="Every BDM with their share, platform money and clients. Open one to manage it."
        actions={
          <Button onClick={() => setAdding(true)}>
            <UserPlus /> Add a BDM
          </Button>
        }
      />
      {q.error ? (
        <ErrorNote message={errorMessage(q.error)} />
      ) : (
        <Card>
          <DataTable
            rows={q.data}
            loading={q.isLoading}
            rowKey={(b) => b.id}
            onRowClick={(b) => navigate(`/admin/bdms/${b.id}`)}
            rowClassName={(b) => (b.isActive ? undefined : "opacity-75")}
            empty="No BDMs yet. Add one."
            columns={[
              {
                key: "name",
                header: "BDM",
                cell: (b) => (
                  <div>
                    <div className="font-medium">{b.name}</div>
                    <div className="text-[11.5px] text-muted-foreground">@{b.username} · BDM #{b.id}</div>
                  </div>
                ),
              },
              {
                key: "status",
                header: "Status",
                cell: (b) => (
                  <div className="max-w-[200px] whitespace-normal">
                    <Badge status={b.isActive ? "ACTIVE" : "INACTIVE"} />
                    {b.deactivatedReason && <div className="mt-0.5 text-[11.5px] text-muted-foreground">{b.deactivatedReason}</div>}
                  </div>
                ),
              },
              {
                key: "pct",
                header: "Share",
                cell: (b) => (
                  <div>
                    <span className="num font-medium">{percentText(b.percent)}</span>
                    <div className="text-[11.5px] text-muted-foreground">Settled {b.settleEvery === "WEEK" ? "weekly" : "monthly"}</div>
                  </div>
                ),
              },
              {
                key: "left",
                header: "Platform money left",
                align: "right",
                cell: (b) => (
                  <div>
                    <Money value={b.balance} className={Number(b.balance) < 0 ? "font-semibold text-neg" : "font-semibold"} />
                    {bdmDaysLeft(b) !== null && <div className="text-[11.5px] text-neg">{daysLeftText(bdmDaysLeft(b))}</div>}
                  </div>
                ),
              },
              { key: "clients", header: "Clients", align: "right", cell: (b) => <span className="num">{b.clientCount}</span> },
              { key: "month", header: "Net result this month", align: "right", hideOnMobile: true, cell: (b) => <Money value={b.monthResult} sign tone /> },
              { key: "login", header: "Sign-in", hideOnMobile: true, cell: (b) => (b.mustChangePassword ? <Badge status="PENDING">Must change password</Badge> : <span className="text-muted-foreground">—</span>) },
              {
                key: "act",
                header: "",
                cell: (b) => (
                  <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
                    <Button size="sm" variant="outline" onClick={() => setSwitching(b)}>
                      {b.isActive ? <PowerOff /> : <Power />} {b.isActive ? "Deactivate" : "Reactivate"}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      )}
      <AddBdmDialog open={adding} onOpenChange={setAdding} />
      <ActiveDialog bdm={switching} open={!!switching} onOpenChange={(o) => !o && setSwitching(null)} />
    </>
  );
}
