import type { Trade } from "@/api";
import { Badge, Money } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { round2 } from "@/domain/money";

/** The server's order statuses, in words. COMPLETED is a closed trade. */
const STATUS_TEXT: Record<string, string> = {
  OPEN: "Open",
  PARTIALLY_FILLED: "Open",
  COMPLETED: "Closed",
  PENDING: "Pending",
  SENDING: "Pending",
  ACKED: "Pending",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
};
const isClosed = (t: Trade) => t.status === "COMPLETED";
const isOpen = (t: Trade) => t.status === "OPEN" || t.status === "PARTIALLY_FILLED";

/**
 * Trades on real accounts. P&L is from the client's side (positive when the
 * client wins); "Client net" is P&L + swap − commission, what reached the account.
 */
export function TradesTable({ rows, loading }: { rows: Trade[] | undefined; loading?: boolean }) {
  return (
    <DataTable
      rows={rows}
      loading={loading}
      rowKey={(t) => t.id}
      empty="No trades match."
      columns={[
        {
          key: "time",
          header: "Time",
          cell: (t) => (
            <div>
              <div>{fmtDateTime(t.closedAt ?? t.openedAt)}</div>
              <div className="text-[11.5px] text-muted-foreground">{t.closedAt ? `Opened ${fmtDateTime(t.openedAt)}` : "Opened"}</div>
            </div>
          ),
        },
        {
          key: "client",
          header: "Client",
          cell: (t) => (
            <div>
              <div className="font-medium">{t.client.name}</div>
              <div className="text-[11.5px] text-muted-foreground">ID {t.client.id}</div>
            </div>
          ),
        },
        {
          key: "account",
          header: "Account",
          cell: (t) => (
            <div>
              <div className="num">{t.account.tradingUsername}</div>
              <div className="text-[11.5px] text-muted-foreground">1:{t.account.leverage}</div>
            </div>
          ),
        },
        {
          key: "symbol",
          header: "Symbol",
          cell: (t) => (
            <div>
              <div className="font-medium">{t.symbol}</div>
              <div className={t.side === "BUY" ? "text-[11.5px] text-pos" : "text-[11.5px] text-neg"}>
                {t.side === "BUY" ? "Buy" : "Sell"} {fmtNum(t.lots)} lots
              </div>
            </div>
          ),
        },
        {
          key: "price",
          header: "Price",
          align: "right",
          hideOnMobile: true,
          cell: (t) => (
            <div className="num">
              <div>{t.entryPrice !== null ? fmtNum(t.entryPrice) : "—"}</div>
              <div className="text-[11.5px] text-muted-foreground">
                {t.exitPrice !== null ? `→ ${fmtNum(t.exitPrice)}` : t.currentPrice != null ? `now ${fmtNum(t.currentPrice)}` : ""}
              </div>
            </div>
          ),
        },
        { key: "status", header: "Status", cell: (t) => <Badge status={isClosed(t) ? "CLOSED" : t.status}>{STATUS_TEXT[t.status] ?? t.status}</Badge> },
        {
          key: "pnl",
          header: "P&L",
          align: "right",
          cell: (t) =>
            !isClosed(t) && !isOpen(t) ? (
              <span className="text-muted-foreground">—</span>
            ) : t.pnl === null ? (
              <span className="text-[11.5px] text-muted-foreground">no price</span>
            ) : (
              <Money value={t.pnl} tone sign />
            ),
        },
        { key: "comm", header: "Commission", align: "right", hideOnMobile: true, cell: (t) => (t.commission ? <Money value={-t.commission} /> : <span className="text-muted-foreground">—</span>) },
        { key: "swap", header: "Swap", align: "right", hideOnMobile: true, cell: (t) => (t.swap ? <Money value={t.swap} /> : <span className="text-muted-foreground">—</span>) },
        {
          key: "net",
          header: "Client net",
          align: "right",
          cell: (t) =>
            isClosed(t) && t.pnl !== null ? (
              <Money value={round2(t.pnl + t.swap - t.commission)} tone sign className="font-semibold" />
            ) : (
              <span className="text-[11.5px] text-muted-foreground">{isOpen(t) ? "floating" : "—"}</span>
            ),
        },
      ]}
    />
  );
}
