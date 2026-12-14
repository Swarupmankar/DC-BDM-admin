import { useState } from "react";
import { Search } from "lucide-react";
import type { TradeStatusFilter } from "@/api";
import { errorMessage, useTradesQuery } from "@/api";
import { Card, ErrorNote, Money, PageHeader } from "@/components/common/bits";
import { Pager } from "@/components/common/DataTable";
import { SimpleSelect } from "@/components/common/forms";
import { TradesTable } from "@/components/shared/TradesTable";
import { Input } from "@/components/ui/input";
import { ALL, BdmSelect, FilterBar, FilterItem, idOrUndefined } from "./parts/filters";

const LIMIT = 50;
const STATUS: { value: TradeStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
  { value: "pending", label: "Pending" },
  { value: "cancelled", label: "Cancelled" },
];

export default function AdminTrades() {
  const [bdm, setBdm] = useState(ALL);
  const [status, setStatus] = useState<TradeStatusFilter>("all");
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const q = useTradesQuery({ bdmId: idOrUndefined(bdm), status, search: text.trim() || undefined, page, limit: LIMIT });
  const counts = q.data?.counts;
  return (
    <>
      <PageHeader title="Trades" description="Trades for every BDM's clients, with commission and swap. View only." />
      <FilterBar>
        <FilterItem label="BDM">
          <BdmSelect
            value={bdm}
            onChange={(v) => {
              setBdm(v);
              setPage(1);
            }}
          />
        </FilterItem>
        <FilterItem label="Status">
          <SimpleSelect
            aria-label="Status"
            value={status}
            onChange={(v) => {
              setStatus(v as TradeStatusFilter);
              setPage(1);
            }}
            options={STATUS.map((o) => ({ value: o.value, label: counts ? `${o.label} (${counts[o.value]})` : o.label }))}
          />
        </FilterItem>
        <FilterItem label="Search" className="sm:min-w-[260px] sm:flex-1">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPage(1);
              }}
              placeholder="Client, symbol or account"
              className="h-10 bg-card pl-9"
            />
          </div>
        </FilterItem>
      </FilterBar>
      {q.data && (
        <p className="mb-2 text-[12.5px] text-muted-foreground">
          Commission <Money value={q.data.totals.commission} /> · swap <Money value={q.data.totals.swap} /> over every matching trade
        </p>
      )}
      <Card>
        {q.error ? <ErrorNote message={errorMessage(q.error)} className="m-4" /> : <TradesTable rows={q.data?.trades} loading={q.isFetching && !q.data} />}
        {q.data && <Pager page={q.data.pagination.page} limit={q.data.pagination.limit} total={q.data.pagination.total} onPage={setPage} />}
      </Card>
    </>
  );
}
