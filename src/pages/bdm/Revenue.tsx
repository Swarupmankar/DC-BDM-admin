import { useState } from "react";
import { useMeQuery, useMyIbsQuery, useMyRevenueQuery } from "@/api";
import { Card, Money, Note, PageHeader, Stat } from "@/components/common/bits";
import { SimpleSelect } from "@/components/common/forms";
import { RevenueTable } from "@/components/shared/RevenueTable";
import { fullName, monthLabel, percentText } from "@/lib/format";
import { addMonths, monthOf } from "@/domain/money";

/** "YYYY-MM", `back` months ago (IST). */
function monthsAgo(back: number) {
  return addMonths(monthOf(Date.now()), -back);
}

export default function BdmRevenue() {
  const me = useMeQuery();
  const [span, setSpan] = useState("6");
  const q = useMyRevenueQuery({ from: monthsAgo(Number(span) - 1) });
  const ibs = useMyIbsQuery();
  const ibName = (id: number) => {
    const i = ibs.data?.find((x) => x.ibUserId === id);
    return i ? fullName(i.user) : `IB ${id}`;
  };
  const d = me.data;
  const net = Number(d?.thisMonth.netRevenue ?? 0);
  const share = Number(d?.thisMonth.shareSoFar ?? 0);

  return (
    <div className="space-y-5">
      <PageHeader title="Revenue" description="What your clients' trading made each month, and your share of it." />

      {d && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Stat label={`Net revenue, ${monthLabel(d.thisMonth.month)}`} value={<Money value={d.thisMonth.netRevenue} sign />} tone={net > 0 ? "pos" : net < 0 ? "neg" : "default"} hint="So far this month" />
          <Stat label="Your share so far" value={<Money value={d.thisMonth.shareSoFar} sign />} tone={share > 0 ? "pos" : share < 0 ? "neg" : "default"} hint="Settled on the 1st" />
          <Stat label="Your share %" value={percentText(d.percent)} hint="Set by Dream Capital" />
        </div>
      )}

      <Note>
        <span className="font-semibold">Net revenue</span> = what clients lost − what they won + commission they paid − swap. IB commission isn't taken off first: you already paid it from your platform money as each trade closed, so it's shown on its own.{" "}
        <span className="font-semibold">Your share</span> is net revenue × your % for that month; Dream Capital keeps the rest. On the 1st, a profit share is added to your platform money and a loss share is taken off it. Demo accounts never count.
      </Note>

      <Card
        title="By month"
        description="Click a month to see IB commission by IB."
        actions={
          <SimpleSelect
            className="w-[150px]"
            aria-label="How far back"
            value={span}
            onChange={setSpan}
            options={[
              { value: "6", label: "Last 6 months" },
              { value: "12", label: "Last 12 months" },
              { value: "24", label: "Last 24 months" },
            ]}
          />
        }
      >
        <RevenueTable rows={q.data} loading={q.isFetching && !q.data} dcLabel="Dream Capital" ibName={ibName} />
      </Card>
    </div>
  );
}
