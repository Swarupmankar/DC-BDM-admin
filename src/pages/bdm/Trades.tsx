import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMyClientsQuery, useMyTradesQuery } from "@/api";
import type { TradeStatusFilter } from "@/api";
import { Card, Note, PageHeader } from "@/components/common/bits";
import { Pager } from "@/components/common/DataTable";
import { Field, SimpleSelect } from "@/components/common/forms";
import { TradesTable } from "@/components/shared/TradesTable";
import { fullName } from "@/lib/format";

export default function BdmTrades() {
  // shortcut: the client filter lists the first 200 clients (the API's page cap); search covers the rest.
  const clients = useMyClientsQuery({ limit: 200 });
  const [status, setStatus] = useState<TradeStatusFilter>("all");
  const [clientId, setClientId] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const limit = 50;
  const q = useMyTradesQuery({
    status,
    clientId: clientId === "all" ? undefined : Number(clientId),
    search: search.trim() || undefined,
    page,
    limit,
  });
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const filtered = status !== "all" || clientId !== "all" || search;

  return (
    <div className="space-y-5">
      <PageHeader title="Trades" description="Your clients' trades on real accounts. View only: you can't open, close or change a trade." />
      <Note>
        P&amp;L is from the client's side: a plus means the client won. Demo accounts aren't shown; they never count towards your revenue.
      </Note>

      <Card>
        <div className="grid grid-cols-1 gap-3 border-b px-4 py-3 sm:grid-cols-2 sm:px-5 lg:grid-cols-5">
          <Field label="Status">
            <SimpleSelect
              aria-label="Status"
              value={status}
              onChange={(v) => reset(setStatus)(v as TradeStatusFilter)}
              options={[
                { value: "all", label: "All" },
                { value: "open", label: "Open" },
                { value: "closed", label: "Closed" },
                { value: "pending", label: "Pending orders" },
                { value: "cancelled", label: "Cancelled" },
              ]}
            />
          </Field>
          <Field label="Client">
            <SimpleSelect
              aria-label="Client"
              value={clientId}
              onChange={reset(setClientId)}
              options={[{ value: "all", label: "All clients" }, ...(clients.data?.results ?? []).map((c) => ({ value: String(c.id), label: fullName(c) }))]}
            />
          </Field>
          <Field label="Search" htmlFor="t-search" className="lg:col-span-2">
            <Input id="t-search" value={search} onChange={(e) => reset(setSearch)(e.target.value)} placeholder="Symbol, client or account" />
          </Field>
          <div className="flex items-end">
            {filtered && (
              <Button
                variant="ghost"
                onClick={() => {
                  setStatus("all");
                  setClientId("all");
                  setSearch("");
                  setPage(1);
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        </div>
        <TradesTable rows={q.data?.trades} loading={q.isFetching && !q.data} />
        {q.data && <Pager page={q.data.pagination.page} limit={q.data.pagination.limit} total={q.data.pagination.total} onPage={setPage} />}
      </Card>
    </div>
  );
}
