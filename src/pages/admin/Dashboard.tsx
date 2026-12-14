import { Link, useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { errorMessage, useAdminDashboardQuery, useRequestsQuery } from "@/api";
import { BADGE_POLL_MS } from "@/api/config";
import { Badge, Card, Empty, ErrorNote, Loading, Money, Note, PageHeader, Stat } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { bdmLabel, fmtUsd, fullName, isoDay, monthLabel, timeAgo } from "@/lib/format";
import { daysLeftText } from "./parts/words";

function CardLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-0.5 text-[12.5px] font-medium text-brand-text hover:underline">
      {children} <ChevronRight className="size-3.5" />
    </Link>
  );
}

const TYPE_TEXT = { DEPOSIT: "Deposit", WITHDRAW: "Withdrawal", DIRECT_CREDIT: "Direct credit" } as const;

export default function AdminDashboard() {
  const navigate = useNavigate();
  const today = isoDay();
  const d = useAdminDashboardQuery(undefined, { pollingInterval: BADGE_POLL_MS });
  const late = useRequestsQuery({ status: "PENDING", late: true, limit: 10 }, { pollingInterval: BADGE_POLL_MS });

  const err = d.error ?? late.error;
  if (err) return <ErrorNote message={errorMessage(err)} />;
  if (!d.data || !late.data) return <Loading />;

  const s = d.data;
  const net = Number(s.thisMonth.netResult);
  const month = monthLabel(s.thisMonth.month);

  return (
    <>
      <PageHeader title="Dashboard" description="What needs you today, and where the money stands. Every item opens its page." />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Platform money held by all BDMs" value={<Money value={s.platformMoneyHeld} />} onClick={() => navigate("/admin/bdms")} />
        <Stat label="Top-ups waiting" value={s.waitingTopups} tone={s.waitingTopups ? "warn" : "default"} hint={s.waitingTopups ? "To confirm" : "Nothing to confirm"} onClick={() => navigate("/admin/topups")} />
        <Stat label="Money back waiting" value={s.waitingMoneyBack} tone={s.waitingMoneyBack ? "warn" : "default"} hint={s.waitingMoneyBack ? "To pay" : "Nothing to pay"} onClick={() => navigate("/admin/money-back")} />
        <Stat
          label="Requests late (over 24 h)"
          value={s.lateRequests}
          tone={s.lateRequests ? "neg" : "default"}
          hint={s.lateRequests ? "Only the BDM can approve them" : "None late"}
          onClick={() => navigate("/admin/requests?status=PENDING&late=true")}
        />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={`Net result, ${month}`} value={<Money value={s.thisMonth.netResult} sign />} tone={net < 0 ? "neg" : net > 0 ? "pos" : "default"} hint={<>BDMs' share <Money value={s.thisMonth.bdmsShare} sign /></>} onClick={() => navigate("/admin/bdms")} />
        <Stat label={`Dream Capital's share, ${month}`} value={<Money value={s.thisMonth.brokerShare} sign />} tone="brand" hint="Net result minus the BDMs' share" onClick={() => navigate("/admin/settlements")} />
        <Stat
          label="Deposits today"
          value={s.depositsToday.count}
          hint={`${fmtUsd(s.depositsToday.amountUsd)} asked today`}
          onClick={() => navigate(`/admin/requests?type=DEPOSIT&from=${today}&to=${today}`)}
        />
        <Stat
          label="Withdrawals today"
          value={s.withdrawalsToday.count}
          hint={`${fmtUsd(s.withdrawalsToday.amountUsd)} asked today`}
          onClick={() => navigate(`/admin/requests?type=WITHDRAW&from=${today}&to=${today}`)}
        />
      </div>

      <Card className="mt-4" title="BDMs below zero" description="They can't approve any request or credit clients until they top up." actions={<CardLink to="/admin/bdms">All BDMs</CardLink>}>
        {s.belowZero.length ? (
          <DataTable
            rows={s.belowZero}
            rowKey={(b) => b.id}
            onRowClick={(b) => navigate(`/admin/bdms/${b.id}`)}
            columns={[
              { key: "name", header: "BDM", cell: (b) => <span className="font-medium">{bdmLabel(b.name, b.id)}</span> },
              { key: "left", header: "Left", align: "right", cell: (b) => <Money value={b.balance} className="font-semibold text-neg" /> },
              { key: "days", header: "Days left", cell: (b) => (b.isActive ? <span className="text-neg">{daysLeftText(b.daysLeftToTopUp)}</span> : <Badge status="INACTIVE" />) },
            ]}
          />
        ) : (
          <Empty>No BDM is below zero.</Empty>
        )}
      </Card>

      <Card
        className="mt-4"
        title="Requests waiting over 24 hours"
        description="Clients are waiting. Only the BDM can approve or reject: remind them."
        actions={<CardLink to="/admin/requests?status=PENDING&late=true">Open the list</CardLink>}
      >
        {late.data.results.length ? (
          <DataTable
            rows={late.data.results}
            rowKey={(r) => r.id}
            onRowClick={() => navigate("/admin/requests?status=PENDING&late=true")}
            columns={[
              { key: "who", header: "Client", cell: (r) => <span className="font-medium">{fullName(r.user)}</span> },
              { key: "bdm", header: "BDM", cell: (r) => (r.bdm ? bdmLabel(r.bdm.name, r.bdm.id) : "—") },
              { key: "type", header: "Type", cell: (r) => TYPE_TEXT[r.transactionType] },
              { key: "amt", header: "Amount", align: "right", cell: (r) => <Money value={r.amount} /> },
              { key: "age", header: "Waiting", cell: (r) => <Badge status="LATE">{timeAgo(r.createdAt)}</Badge> },
            ]}
          />
        ) : (
          <Empty>No request is late.</Empty>
        )}
        {late.data.total > 0 && (
          <div className="border-t p-3">
            <Note tone="warn">
              View only here: the BDM who owns the client approves or rejects.{late.data.total > late.data.results.length ? ` Showing ${late.data.results.length} of ${late.data.total}.` : ""}
            </Note>
          </div>
        )}
      </Card>
    </>
  );
}
