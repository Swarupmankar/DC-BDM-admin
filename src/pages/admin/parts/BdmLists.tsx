import { useState } from "react";
import { UserPlus } from "lucide-react";
import type { BdmDetail } from "@/api";
import { useAdminPaymentMethodsQuery, useBdmRevenueQuery, useClientsQuery, useIbsQuery, useMoneyBackQuery, useSettlementsQuery, useTopupsQuery } from "@/api";
import { errorMessage } from "@/api";
import { Badge, Card, ErrorNote, Loading, Money } from "@/components/common/bits";
import { DataTable, Pager } from "@/components/common/DataTable";
import { RevenueTable } from "@/components/shared/RevenueTable";
import { Button } from "@/components/ui/button";
import { fmtDate, fullName } from "@/lib/format";
import { ClientsTable } from "./ClientsTable";
import { GiveIbsDialog } from "./GiveIbsDialog";
import { MethodCards, MethodChanges, methodChanges } from "./MethodsList";
import { MoneyBackList } from "./MoneyBackList";
import { FailedSettlements, SettlementsTable } from "./SettlementsTable";
import { everyRule } from "@/domain/money";
import { everyOf } from "@/lib/settle";
import { TopupsList } from "./TopupsList";

export function BdmTopups({ bdm }: { bdm: BdmDetail }) {
  const topups = useTopupsQuery({ bdmId: bdm.id });
  const back = useMoneyBackQuery({ bdmId: bdm.id });
  return (
    <div className="space-y-4">
      <Card title="Top-ups" description="Money they sent to Dream Capital. Confirming adds it to their platform money.">
        {topups.error ? <ErrorNote message={errorMessage(topups.error)} className="m-4" /> : <TopupsList rows={topups.data} loading={topups.isLoading} showBdm={false} empty="No top-ups yet." />}
      </Card>
      <Card title="Money back" description="Platform money they asked to get back. Marking paid takes it off their platform money.">
        {back.error ? <ErrorNote message={errorMessage(back.error)} className="m-4" /> : <MoneyBackList rows={back.data} loading={back.isLoading} showBdm={false} empty="No money-back requests yet." />}
      </Card>
    </div>
  );
}

export function BdmMethods({ bdm }: { bdm: BdmDetail }) {
  const q = useAdminPaymentMethodsQuery({ bdmId: bdm.id });
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorNote message={errorMessage(q.error)} />;
  return (
    <div className="space-y-4">
      <Card title="Payment methods" description={`What ${bdm.name}'s clients see when they deposit. Switching one off hides it at once; only you can switch it back on.`}>
        <div className="p-4 sm:px-5">
          <MethodCards methods={q.data.filter((m) => !m.deletedAt)} />
        </div>
      </Card>
      <Card title="Change history" description="Every change, by the BDM or an admin.">
        <MethodChanges rows={methodChanges(q.data)} showBdm={false} />
      </Card>
    </div>
  );
}

export function BdmClients({ bdm }: { bdm: BdmDetail }) {
  const [page, setPage] = useState(1);
  const q = useClientsQuery({ bdmId: bdm.id, page, limit: 50 });
  return (
    <Card title="Clients" description="Open a client to see their accounts and requests.">
      {q.error ? <ErrorNote message={errorMessage(q.error)} className="m-4" /> : <ClientsTable rows={q.data?.results} loading={q.isFetching && !q.data} showBdm={false} />}
      {q.data && <Pager page={q.data.page} limit={q.data.limit} total={q.data.total} onPage={setPage} />}
    </Card>
  );
}

export function BdmIbs({ bdm }: { bdm: BdmDetail }) {
  const q = useIbsQuery({ bdmId: bdm.id });
  const [giving, setGiving] = useState(false);
  return (
    <Card
      title="IBs"
      description="People who bring clients to this BDM and earn commission from their trades."
      actions={
        <Button size="sm" onClick={() => setGiving(true)}>
          <UserPlus /> Give IBs
        </Button>
      }
    >
      {q.error ? (
        <ErrorNote message={errorMessage(q.error)} className="m-4" />
      ) : (
        <DataTable
          rows={q.data}
          loading={q.isLoading}
          rowKey={(i) => i.ibUserId}
          empty="No IBs."
          columns={[
            {
              key: "name",
              header: "IB",
              cell: (i) => (
                <div>
                  <div className="flex items-center gap-1.5 font-medium">
                    {fullName(i.user)} {i.removedAt && <Badge status="INACTIVE">Removed</Badge>}
                  </div>
                  <div className="text-[11.5px] text-muted-foreground">{i.user.email}</div>
                </div>
              ),
            },
            { key: "clients", header: "Clients", align: "right", cell: (i) => <span className="num">{i.clientIds.length}</span> },
            { key: "paid", header: "Commission paid", align: "right", cell: (i) => <Money value={i.commissionPaid} /> },
            { key: "since", header: "IB since", hideOnMobile: true, cell: (i) => fmtDate(i.since) },
          ]}
        />
      )}
      <GiveIbsDialog bdm={bdm} open={giving} onOpenChange={setGiving} />
    </Card>
  );
}

export function BdmRevenue({ bdm }: { bdm: BdmDetail }) {
  const q = useBdmRevenueQuery({ id: bdm.id });
  return (
    <Card title="Revenue by month" description="Net revenue = what clients lost − what they won + commission − swap. Split at the month's %; IB commission is paid by the BDM as trades close.">
      {q.error ? <ErrorNote message={errorMessage(q.error)} className="m-4" /> : <RevenueTable rows={q.data} loading={q.isLoading} />}
    </Card>
  );
}

export function BdmSettlements({ bdm }: { bdm: BdmDetail }) {
  // The endpoint has no BDM filter: take this BDM's rows.
  const q = useSettlementsQuery(undefined, { selectFromResult: (r) => ({ ...r, data: r.data?.filter((s) => s.bdmId === bdm.id) }) });
  if (q.error) return <ErrorNote message={errorMessage(q.error)} />;
  return (
    <div>
      <FailedSettlements rows={q.data?.filter((s) => s.status === "FAILED")} />
      <Card title="Settlements" description={`Settled ${everyOf(bdm) === "WEEK" ? "weekly" : "monthly"}. ${everyRule(everyOf(bdm))} Each period settles once.`}>
        <SettlementsTable rows={q.data?.filter((s) => s.status === "DONE")} loading={q.isLoading} showBdm={false} />
      </Card>
    </div>
  );
}
