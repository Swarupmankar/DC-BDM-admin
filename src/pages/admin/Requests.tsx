import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye } from "lucide-react";
import type { RequestStatus, RequestType } from "@/api";
import { errorMessage, useRequestsQuery } from "@/api";
import { Card, ErrorNote, Note, PageHeader } from "@/components/common/bits";
import { Pager } from "@/components/common/DataTable";
import { SimpleSelect } from "@/components/common/forms";
import { RequestsTable } from "@/components/shared/RequestsTable";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { ALL, BdmSelect, DateInput, FilterBar, FilterItem, idOrUndefined } from "./parts/filters";

export default function AdminRequests() {
  const [sp] = useSearchParams();
  const [type, setType] = useState(sp.get("type") ?? ALL);
  const [status, setStatus] = useState(sp.get("status") ?? ALL);
  const [bdm, setBdm] = useState(sp.get("bdmId") ?? ALL);
  const [late, setLate] = useState(sp.get("late") === "true");
  const [from, setFrom] = useState(sp.get("from") ?? "");
  const [to, setTo] = useState(sp.get("to") ?? "");
  const [page, setPage] = useState(1);
  // Any filter change starts again from page 1.
  const f = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const q = useRequestsQuery({
    type: type === ALL ? undefined : (type as RequestType),
    status: status === ALL ? undefined : (status as RequestStatus),
    bdmId: idOrUndefined(bdm),
    late: late || undefined,
    from: from || undefined,
    to: to || undefined,
    page,
    limit: 50,
  });
  const filtered = type !== ALL || status !== ALL || bdm !== ALL || late || from || to;

  return (
    <>
      <PageHeader title="Deposits and withdrawals" description="Every client and IB request to every BDM. You can see them here; the BDM decides them." />
      <Note tone="info" icon={<Eye className="size-4" />} className="mb-4">
        View only: only BDMs approve or reject requests. If one is late, remind the BDM.
      </Note>
      <FilterBar>
        <FilterItem label="Type">
          <SimpleSelect
            aria-label="Type"
            value={type}
            onChange={f(setType)}
            options={[
              { value: ALL, label: "All" },
              { value: "DEPOSIT", label: "Deposits" },
              { value: "WITHDRAW", label: "Withdrawals" },
              { value: "DIRECT_CREDIT", label: "Direct credits" },
            ]}
          />
        </FilterItem>
        <FilterItem label="Status">
          <SimpleSelect
            aria-label="Status"
            value={status}
            onChange={f(setStatus)}
            options={[
              { value: ALL, label: "All" },
              { value: "PENDING", label: "Waiting" },
              { value: "APPROVED", label: "Approved" },
              { value: "REJECTED", label: "Rejected" },
            ]}
          />
        </FilterItem>
        <FilterItem label="BDM">
          <BdmSelect value={bdm} onChange={f(setBdm)} />
        </FilterItem>
        <FilterItem label="From">
          <DateInput label="From" value={from} onChange={f(setFrom)} />
        </FilterItem>
        <FilterItem label="To">
          <DateInput label="To" value={to} onChange={f(setTo)} />
        </FilterItem>
        <label className="flex h-10 items-center gap-2 text-[13px]">
          <Checkbox checked={late} onCheckedChange={(v) => f(setLate)(v === true)} /> Late only (waiting over 24 h)
        </label>
        {filtered && (
          <Button
            variant="ghost"
            className="h-10"
            onClick={() => {
              setType(ALL);
              setStatus(ALL);
              setBdm(ALL);
              setLate(false);
              setFrom("");
              setTo("");
              setPage(1);
            }}
          >
            Clear
          </Button>
        )}
      </FilterBar>
      <Card>
        {q.error ? <ErrorNote message={errorMessage(q.error)} className="m-4" /> : <RequestsTable rows={q.data?.results} loading={q.isFetching && !q.data} showBdm empty="No requests match." />}
        {q.data && <Pager page={q.data.page} limit={q.data.limit} total={q.data.total} onPage={setPage} />}
      </Card>
      {q.data && <p className="mt-2 text-[12px] text-muted-foreground">{q.data.total} requests</p>}
    </>
  );
}
