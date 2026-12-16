import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { errorMessage, useMeQuery, useMyMoneyBackQuery, useMyTopupsQuery } from "@/api";
import { BADGE_POLL_MS } from "@/api/config";
import { Badge, Card, Empty, ErrorNote, Loading, Money, PageHeader, Stat } from "@/components/common/bits";
import { PAY_KIND, fmtDateTime, monthLabel, percentText } from "@/lib/format";
import { dayLabel, periodLabel } from "@/domain/money";
import { periodNow } from "@/lib/settle";
import { BelowZeroNote } from "./parts/bits";

export default function BdmDesk() {
  const me = useMeQuery(undefined, { pollingInterval: BADGE_POLL_MS });
  const topups = useMyTopupsQuery({ status: "PENDING" });
  const moneyBack = useMyMoneyBackQuery({ status: "PENDING" });
  const navigate = useNavigate();

  if (me.isLoading) return <Loading />;
  if (me.error || !me.data) return <ErrorNote message={errorMessage(me.error)} />;
  const d = me.data;
  const pendingTopups = topups.data ?? [];
  const pendingBack = moneyBack.data ?? [];
  const left = Number(d.balance);
  // A weekly BDM sees this week; a monthly one (or a weekly one the backend sent no week for) this month.
  const now = periodNow(d);
  const weekly = now.every === "WEEK" && now.figures !== null;
  const shown = weekly ? now.figures! : d.thisMonth;
  const shownLabel = weekly ? periodLabel(now.period) : monthLabel(d.thisMonth.month);
  const net = Number(shown.netRevenue);
  const share = Number(shown.shareSoFar);


  return (
    <div className="space-y-6">
      <PageHeader eyebrow={`Hello, ${d.name.split(" ")[0]}`} title="My desk" description={`Your platform money, requests waiting for you, and this ${weekly ? "week" : "month"} so far.`} />

      <BelowZeroNote left={d.balance} daysLeft={d.daysLeftToTopUp} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Platform money left"
          value={<Money value={d.balance} />}
          tone={left < 0 ? "neg" : "brand"}
          hint={left < 0 ? `Below zero · ${d.daysLeftToTopUp ?? 0} days left to top up` : "Funds your clients' wallets"}
          onClick={() => navigate("/bdm/platform-money")}
        />
        <Stat
          label="Requests waiting"
          value={d.waitingRequests}
          tone={d.lateRequests > 0 ? "warn" : "default"}
          hint={d.lateRequests ? `${d.lateRequests} waiting over 24 hours` : "Deposits and withdrawals"}
          onClick={() => navigate("/bdm/requests")}
        />
        <Stat
          label={`Net result, ${shownLabel}`}
          value={<Money value={shown.netRevenue} sign />}
          tone={net > 0 ? "pos" : net < 0 ? "neg" : "default"}
          hint="Clients' losses − wins, after commission and swap"
          onClick={() => navigate("/bdm/revenue")}
        />
        <Stat
          label={`Your share so far (${percentText(d.percent)})`}
          value={<Money value={shown.shareSoFar} sign />}
          tone={share > 0 ? "pos" : share < 0 ? "neg" : "default"}
          hint={weekly ? `Settled into platform money on ${dayLabel(now.runDay)}` : "Settled into platform money on the 1st"}
          onClick={() => navigate("/bdm/revenue")}
        />
        <Stat
          label="Rupee rate"
          value={d.fxRate === null ? "Not set" : `₹${d.fxRate}`}
          tone={d.fxRate === null ? "warn" : "default"}
          hint={d.fxRate === null ? "Bank and UPI requests are closed until the main admin sets it" : `per $1, set by the main admin · since ${fmtDateTime(d.fxRateSetAt)}`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="Top-ups in progress"
          description="Waiting for Dream Capital to confirm the money arrived."
          actions={
            <Link to="/bdm/platform-money" className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand-text hover:underline">
              Platform money <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {topups.isLoading ? (
            <Loading />
          ) : pendingTopups.length === 0 ? (
            <Empty>No top-ups waiting.</Empty>
          ) : (
            <ul className="divide-y">
              {pendingTopups.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <div className="font-semibold">
                      <Money value={t.amountUsd} /> <span className="text-[12px] font-normal text-muted-foreground">by {t.method}</span>
                    </div>
                    <div className="truncate text-[12px] text-muted-foreground">
                      {t.reference} · {fmtDateTime(t.createdAt)}
                    </div>
                  </div>
                  <Badge status="PENDING" />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Money back in progress"
          description="Platform money you asked Dream Capital to pay back."
          actions={
            <Link to="/bdm/platform-money" className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand-text hover:underline">
              Platform money <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {moneyBack.isLoading ? (
            <Loading />
          ) : pendingBack.length === 0 ? (
            <Empty>No money-back requests waiting.</Empty>
          ) : (
            <ul className="divide-y">
              {pendingBack.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <div className="font-semibold">
                      <Money value={m.amountUsd} /> <span className="text-[12px] font-normal text-muted-foreground">to {PAY_KIND[m.payoutKind]}</span>
                    </div>
                    <div className="truncate text-[12px] text-muted-foreground">{fmtDateTime(m.createdAt)}</div>
                  </div>
                  <Badge status="PENDING" />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link to="/bdm/requests" className="flex items-center justify-between rounded-[10px] border bg-card px-4 py-3 text-[13.5px] hover:border-primary/50">
          <span>
            <span className="font-semibold">Requests</span>
            <span className="block text-[12px] text-muted-foreground">Approve deposits, pay and approve withdrawals</span>
          </span>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      </div>
    </div>
  );
}
