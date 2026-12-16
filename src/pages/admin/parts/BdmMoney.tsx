import { useState } from "react";
import { ArrowDownToLine, CheckCircle2, Equal, MinusCircle, PlusCircle, XCircle } from "lucide-react";
import type { BdmDetail, LedgerKind } from "@/api";
import { useBdmCheckQuery, useBdmLedgerQuery } from "@/api";
import { errorMessage } from "@/api";
import { Card, ErrorNote, Loading, Money, Note, Stat } from "@/components/common/bits";
import { Pager } from "@/components/common/DataTable";
import { SimpleSelect } from "@/components/common/forms";
import { LedgerTable } from "@/components/shared/LedgerTable";
import { Button } from "@/components/ui/button";
import { LEDGER_KIND } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdminMoneyDialog, AdminTopupDialog, type MoneyMode } from "./bdmDialogs";
import { ALL, DateInput, FilterBar, FilterItem } from "./filters";
import { bdmDaysLeft, daysLeftText } from "./words";

const LIMIT = 25;

/** The BDM's platform money: what's left, every ledger line, and the admin's give / set / remove. */
export function BdmMoney({ bdm }: { bdm: BdmDetail }) {
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [moneyMode, setMoneyMode] = useState<MoneyMode | null>(null);
  const [toppingUp, setToppingUp] = useState(false);
  const q = useBdmLedgerQuery({ id: bdm.id, page, limit: LIMIT, kind: kind === ALL ? undefined : (kind as LedgerKind), from: from || undefined, to: to || undefined });
  const reset = (fn: (v: string) => void) => (v: string) => {
    fn(v);
    setPage(1);
  };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Platform money left" value={<Money value={bdm.balance} />} tone={Number(bdm.balance) < 0 ? "neg" : "default"} hint={daysLeftText(bdmDaysLeft(bdm)) ?? "Running total of the ledger"} />
      </div>
      <Card
        title="Ledger"
        description="Every move of platform money, newest first."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => setToppingUp(true)} title="Money Dream Capital already received from this BDM">
              <ArrowDownToLine /> Record a top-up
            </Button>
            <Button size="sm" onClick={() => setMoneyMode("GIVE")}>
              <PlusCircle /> Give money
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMoneyMode("SET")}>
              <Equal /> Set balance
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMoneyMode("REMOVE")}>
              <MinusCircle /> Remove money
            </Button>
          </>
        }
      >
        <div className="px-4 pt-4 sm:px-5">
          <FilterBar>
            <FilterItem label="Kind">
              <SimpleSelect aria-label="Kind" value={kind} onChange={reset(setKind)} options={[{ value: ALL, label: "All kinds" }, ...Object.entries(LEDGER_KIND).map(([value, label]) => ({ value, label }))]} />
            </FilterItem>
            <FilterItem label="From">
              <DateInput label="From" value={from} onChange={reset(setFrom)} />
            </FilterItem>
            <FilterItem label="To">
              <DateInput label="To" value={to} onChange={reset(setTo)} />
            </FilterItem>
          </FilterBar>
        </div>
        {q.error ? <ErrorNote message={errorMessage(q.error)} className="m-4" /> : <LedgerTable rows={q.data?.results} loading={q.isFetching && !q.data} />}
        {q.data && <Pager page={q.data.page} limit={q.data.limit} total={q.data.total} onPage={setPage} />}
      </Card>
      <AdminMoneyDialog bdm={bdm} mode={moneyMode ?? "GIVE"} open={moneyMode !== null} onOpenChange={(o) => !o && setMoneyMode(null)} />
      <AdminTopupDialog bdm={bdm} open={toppingUp} onOpenChange={setToppingUp} />
    </div>
  );
}

function Line({ label, value, op, strong }: { label: string; value: string; op?: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 py-1.5 text-[13.5px]", strong && "border-t pt-2.5 font-semibold")}>
      <span>
        {op && <span className="num mr-1.5 inline-block w-3 text-muted-foreground">{op}</span>}
        {label}
      </span>
      <Money value={value} className={strong ? "text-[15px]" : undefined} />
    </div>
  );
}

/** The admin's check: both sides of the money equation for this BDM. */
export function BdmCheck({ bdm }: { bdm: BdmDetail }) {
  const q = useBdmCheckQuery(bdm.id);
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorNote message={errorMessage(q.error)} />;
  const c = q.data;
  return (
    <div className="space-y-4">
      <Card title="The admin's check" description="What the BDM and their clients hold must equal everything that came in and went out. On the right, negative amounts are money going out.">
        <div className="grid grid-cols-1 gap-4 p-4 sm:px-5 lg:grid-cols-[1fr_auto_1fr] lg:items-start">
          <div className="rounded-lg border p-3">
            <div className="eyebrow mb-1">Held now</div>
            <Line label="Platform money" value={c.left.platformMoney} />
            <Line label="Client wallets" value={c.left.wallets} op="+" />
            <Line label="Withdrawals held from wallets" value={c.left.heldWithdrawals} op="+" />
            <Line label="Real trading accounts" value={c.left.tradingAccounts} op="+" />
            <Line label="Margin in open positions" value={c.left.marginInOpenPositions} op="+" />
            <Line label="Total" value={c.left.total} strong />
          </div>
          <div className="hidden self-center text-[22px] font-bold text-muted-foreground lg:block">=</div>
          <div className="rounded-lg border p-3">
            <div className="eyebrow mb-1">In and out</div>
            <Line label="Top-ups confirmed" value={c.right.topups} />
            <Line label="Money back paid" value={c.right.moneyBack} op="+" />
            <Line label="Admin changes (give, set, remove)" value={c.right.adminCorrections} op="+" />
            <Line label="Partnership settled" value={c.right.partnershipSettled} op="+" />
            <Line label="Clients' trading result" value={c.right.clientsTradingResult} op="+" />
            <Line label="Balances moved in" value={c.right.balancesMovedIn} op="+" />
            <Line label="Balances moved out" value={c.right.balancesMovedOut} op="+" />
            <Line label="Total" value={c.right.total} strong />
          </div>
        </div>
        <div className="space-y-2 px-4 pb-4 sm:px-5">
          {c.balanced ? (
            <div className="flex items-center gap-2 rounded-lg border border-pos/30 bg-pos-soft px-3 py-2.5 font-semibold text-pos">
              <CheckCircle2 className="size-5" /> Balanced ✓
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-neg/30 bg-neg-soft px-3 py-2.5 font-semibold text-neg">
              <XCircle className="size-5" /> Not balanced: difference <Money value={c.difference} sign />
            </div>
          )}
          {!c.ledgerMatchesBalance && <Note tone="neg">The stored platform money doesn't match the ledger's running total: a record is missing or wrong.</Note>}
        </div>
      </Card>
    </div>
  );
}
