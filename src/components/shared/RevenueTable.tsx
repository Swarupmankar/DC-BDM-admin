import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { RevenueMonth } from "@/api";
import { Badge, Empty, Loading, Money } from "@/components/common/bits";
import { monthLabel, percentText } from "@/lib/format";
import { monthOf, round2 } from "@/domain/money";

/**
 * Revenue by month. Net revenue = −clients' P&L − swap + commission, positive
 * when clients lost (IB commission is NOT taken off first). The BDM's share is
 * net × their % for that month; the broker keeps the rest. IB commission the
 * BDM paid from platform money is shown separately, with a breakdown by IB.
 */
export function RevenueTable({
  rows,
  loading,
  dcLabel = "Dream Capital",
  ibName = (id) => `IB ${id}`,
}: {
  rows: RevenueMonth[] | undefined;
  loading?: boolean;
  dcLabel?: string;
  ibName?: (ibUserId: number) => string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const thisMonth = monthOf(Date.now());
  if (loading && !rows) return <Loading />;
  if (!rows?.length) return <Empty>No months yet.</Empty>;
  return (
    <div className="w-full overflow-x-auto">
      <table className="dc-table">
        <thead>
          <tr>
            <th>Month</th>
            <th className="r">Clients lost</th>
            <th className="r">Clients won</th>
            <th className="r">Commission</th>
            <th className="r">Swap</th>
            <th className="r">Net revenue</th>
            <th className="r">%</th>
            <th className="r">BDM share</th>
            <th className="r">{dcLabel}</th>
            <th className="r">IB commission paid</th>
            <th>Settled</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <Fragment key={m.month}>
              <tr className="cursor-pointer" onClick={() => setOpen(open === m.month ? null : m.month)}>
                <td>
                  <span className="inline-flex items-center gap-1 font-medium">
                    {open === m.month ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                    {monthLabel(m.month)}
                  </span>
                </td>
                <td className="r"><Money value={m.clientsLosses} /></td>
                <td className="r"><Money value={m.clientsWins} /></td>
                <td className="r"><Money value={m.commission} /></td>
                <td className="r"><Money value={m.swap} /></td>
                <td className="r"><Money value={m.netRevenue} tone sign className="font-semibold" /></td>
                <td className="r num">{percentText(m.percent)}</td>
                <td className="r"><Money value={m.share} tone sign className="font-semibold" /></td>
                <td className="r"><Money value={m.share === null ? null : round2(Number(m.netRevenue) - Number(m.share))} tone sign /></td>
                <td className="r"><Money value={m.ibCommissionPaid} /></td>
                <td>{m.settled ? <Badge status="DONE" /> : m.month === thisMonth ? <Badge status="PENDING">So far</Badge> : <Badge status="LATE">Not settled</Badge>}</td>
              </tr>
              {open === m.month && (
                <tr>
                  <td colSpan={11} className="bg-muted/40">
                    {m.ibCommissionByIb.length === 0 ? (
                      <div className="py-2 text-[12.5px] text-muted-foreground">No IB commission this month.</div>
                    ) : (
                      <div className="py-1">
                        <div className="eyebrow mb-2">IB commission by IB</div>
                        <table className="w-auto text-[12.5px]">
                          <tbody>
                            {m.ibCommissionByIb.map((b) => (
                              <tr key={b.ibUserId}>
                                <td className="border-0 py-1 pl-0 pr-6">{ibName(b.ibUserId)}</td>
                                <td className="border-0 py-1 pr-6 text-muted-foreground">{b.trades} trade{b.trades === 1 ? "" : "s"}</td>
                                <td className="r border-0 py-1"><Money value={b.amount} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
