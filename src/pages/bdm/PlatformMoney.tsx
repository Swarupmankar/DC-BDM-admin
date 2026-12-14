import { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMeQuery, useMyLedgerQuery, useMyMoneyBackQuery, useMyTopupsQuery } from "@/api";
import type { LedgerKind, MoneyBack, Topup } from "@/api";
import { Badge, Card, Mono, Money, Note, PageHeader, RecordedByAdmin, Stat } from "@/components/common/bits";
import { DataTable, Pager } from "@/components/common/DataTable";
import { SimpleSelect } from "@/components/common/forms";
import { LedgerTable } from "@/components/shared/LedgerTable";
import { LEDGER_KIND, PAY_KIND, fmtDateTime, fmtLocal } from "@/lib/format";
import { BADGE_POLL_MS } from "@/api/config";
import { round2 } from "@/domain/money";
import { BelowZeroNote } from "./parts/bits";
import { MoneyBackDialog, TopupDialog } from "./parts/PlatformDialogs";

function decided(x: { status: string; reason: string | null; decidedAt: string | null }) {
  if (x.status === "PENDING") return <span className="text-muted-foreground">Waiting for Dream Capital</span>;
  return (
    <div className="text-[12px]">
      <div className="text-muted-foreground">{fmtDateTime(x.decidedAt)}</div>
      {x.reason && <div>Reason: {x.reason}</div>}
    </div>
  );
}

export default function BdmPlatformMoney() {
  const me = useMeQuery(undefined, { pollingInterval: BADGE_POLL_MS });
  const topups = useMyTopupsQuery();
  const moneyBack = useMyMoneyBackQuery();
  const [kind, setKind] = useState<"all" | LedgerKind>("all");
  const [page, setPage] = useState(1);
  const limit = 25;
  const ledger = useMyLedgerQuery({ kind: kind === "all" ? undefined : kind, page, limit });
  const [dialog, setDialog] = useState<"topup" | "back" | null>(null);

  const left = Number(me.data?.balance ?? 0);
  const waitingTopups = (topups.data ?? []).filter((t) => t.status === "PENDING");
  const waitingBack = (moneyBack.data ?? []).filter((m) => m.status === "PENDING");
  const sum = (xs: { amountUsd: string }[]) => round2(xs.reduce((s, x) => s + Number(x.amountUsd), 0));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Platform money"
        description="The money you fund clients' wallets with. Every move in and out is listed here."
        actions={
          <>
            <Button onClick={() => setDialog("topup")}>
              <ArrowDownToLine /> Record a top-up
            </Button>
            <Button variant="outline" onClick={() => setDialog("back")}>
              <ArrowUpFromLine /> Ask for money back
            </Button>
          </>
        }
      />
      {me.data && <BelowZeroNote left={me.data.balance} daysLeft={me.data.daysLeftToTopUp} />}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Left now" value={<Money value={left} />} tone={left < 0 ? "neg" : "brand"} hint={left < 0 ? `Below zero · ${me.data?.daysLeftToTopUp ?? 0} days left to top up` : "Approvals and credits can't take it below zero"} />
        <Stat label="Top-ups waiting" value={<Money value={sum(waitingTopups)} />} hint={`${waitingTopups.length} waiting for Dream Capital to confirm`} tone={waitingTopups.length ? "warn" : "default"} />
        <Stat label="Money back waiting" value={<Money value={sum(waitingBack)} />} hint={`${waitingBack.length} waiting for Dream Capital to pay`} tone={waitingBack.length ? "warn" : "default"} />
      </div>

      <Note>
        <span className="font-semibold">Goes up:</span> top-ups Dream Capital confirms, withdrawals you pay and approve, a profit share on the 1st.{" "}
        <span className="font-semibold">Goes down:</span> deposits you approve, direct credits, IB commission, a loss share on the 1st, money back paid to you. Dream Capital can also correct it, with a reason.
      </Note>

      <Card
        title="Every move"
        actions={
          <SimpleSelect
            className="w-[190px]"
            aria-label="Kind"
            value={kind}
            onChange={(v) => {
              setKind(v as typeof kind);
              setPage(1);
            }}
            options={[{ value: "all", label: "All kinds" }, ...(Object.keys(LEDGER_KIND) as LedgerKind[]).map((k) => ({ value: k, label: LEDGER_KIND[k] }))]}
          />
        }
      >
        <LedgerTable rows={ledger.data?.results} loading={ledger.isFetching && !ledger.data} />
        {ledger.data && <Pager page={ledger.data.page} limit={ledger.data.limit} total={ledger.data.total} onPage={setPage} />}
      </Card>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card title="Your top-ups" description="Money you paid to Dream Capital. &quot;Recorded by admin&quot; marks a payment Dream Capital recorded for you.">
          <DataTable<Topup>
            rows={topups.data}
            loading={topups.isLoading}
            rowKey={(t) => t.id}
            empty="No top-ups yet."
            columns={[
              { key: "at", header: "Date", cell: (t) => fmtDateTime(t.createdAt) },
              {
                key: "amt",
                header: "Amount",
                align: "right",
                cell: (t) => (
                  <div>
                    <Money value={t.amountUsd} className="font-semibold" />
                    {t.amountLocal !== null && t.currency !== "USD" && (
                      <div className="text-[11.5px] text-muted-foreground">
                        {fmtLocal(t.amountLocal, t.currency)}
                      </div>
                    )}
                  </div>
                ),
              },
              {
                key: "ref",
                header: "Paid by",
                cell: (t) => (
                  <div>
                    {t.method}
                    <div className="text-[11.5px]">
                      <Mono>{t.reference}</Mono>
                    </div>
                  </div>
                ),
              },
              {
                key: "st",
                header: "Status",
                cell: (t) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge status={t.status} />
                    {t.recordedByAdmin && <RecordedByAdmin />}
                  </div>
                ),
              },
              { key: "dec", header: "", hideOnMobile: true, cell: decided },
            ]}
          />
        </Card>

        <Card title="Money back" description="Platform money you asked Dream Capital to pay back.">
          <DataTable<MoneyBack>
            rows={moneyBack.data}
            loading={moneyBack.isLoading}
            rowKey={(m) => m.id}
            empty="No money-back requests yet."
            columns={[
              { key: "at", header: "Date", cell: (m) => fmtDateTime(m.createdAt) },
              { key: "amt", header: "Amount", align: "right", cell: (m) => <Money value={m.amountUsd} className="font-semibold" /> },
              {
                key: "to",
                header: "Pay to",
                cell: (m) => (
                  <div className="max-w-[220px]">
                    {PAY_KIND[m.payoutKind]}
                    <div className="text-[11.5px] text-muted-foreground [overflow-wrap:anywhere]">{Object.values(m.payoutDetails).filter(Boolean).join(" · ")}</div>
                    {m.paidReference && (
                      <div className="text-[11.5px]">
                        Paid: <Mono>{m.paidReference}</Mono>
                      </div>
                    )}
                  </div>
                ),
              },
              { key: "st", header: "Status", cell: (m) => <Badge status={m.status} /> },
              { key: "dec", header: "", hideOnMobile: true, cell: decided },
            ]}
          />
        </Card>
      </div>

      <TopupDialog open={dialog === "topup"} onOpenChange={(o) => !o && setDialog(null)} />
      <MoneyBackDialog open={dialog === "back"} onOpenChange={(o) => !o && setDialog(null)} left={left} />
    </div>
  );
}
