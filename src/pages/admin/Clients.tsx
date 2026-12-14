import { useState } from "react";
import { Search } from "lucide-react";
import { errorMessage, useClientsQuery } from "@/api";
import { Card, ErrorNote, PageHeader } from "@/components/common/bits";
import { Pager } from "@/components/common/DataTable";
import { Input } from "@/components/ui/input";
import { ClientsTable } from "./parts/ClientsTable";
import { ALL, BdmSelect, FilterBar, FilterItem, idOrUndefined } from "./parts/filters";

export default function AdminClients() {
  const [bdm, setBdm] = useState(ALL);
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const q = useClientsQuery({ bdmId: idOrUndefined(bdm), search: text.trim() || undefined, page, limit: 50 });
  return (
    <>
      <PageHeader title="Clients" description="Every client of every BDM, with who brought them and what they hold. Open one for their accounts and requests." />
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
        <FilterItem label="Search" className="sm:min-w-[260px] sm:flex-1">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setPage(1);
              }}
              placeholder="Name, email or phone"
              className="h-10 bg-card pl-9"
            />
          </div>
        </FilterItem>
      </FilterBar>
      <Card>
        {q.error ? <ErrorNote message={errorMessage(q.error)} className="m-4" /> : <ClientsTable rows={q.data?.results} loading={q.isFetching && !q.data} />}
        {q.data && <Pager page={q.data.page} limit={q.data.limit} total={q.data.total} onPage={setPage} />}
      </Card>
      {q.data && <p className="mt-2 text-[12px] text-muted-foreground">{q.data.total} clients</p>}
    </>
  );
}
