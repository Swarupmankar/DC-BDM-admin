import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { MoneyBack } from "@/api";
import { useMoneyBackQuery } from "@/api";
import { Card, ErrorNote, PageHeader } from "@/components/common/bits";
import { SimpleSelect } from "@/components/common/forms";
import { errorMessage } from "@/api";
import { ALL, BdmSelect, FilterBar, FilterItem, idOrUndefined } from "./parts/filters";
import { MoneyBackList } from "./parts/MoneyBackList";

const STATUS = [
  { value: "PENDING", label: "Waiting" },
  { value: "PAID", label: "Paid" },
  { value: "REJECTED", label: "Rejected" },
  { value: ALL, label: "All" },
];

export default function AdminMoneyBack() {
  const [sp] = useSearchParams();
  const [status, setStatus] = useState(sp.get("status") ?? "PENDING");
  const [bdm, setBdm] = useState(sp.get("bdmId") ?? ALL);
  const q = useMoneyBackQuery({ status: status === ALL ? undefined : (status as MoneyBack["status"]), bdmId: idOrUndefined(bdm) });
  return (
    <>
      <PageHeader title="Money back" description="BDMs asking for platform money back. Pay them first, then mark it paid: that takes it off their platform money." />
      <FilterBar>
        <FilterItem label="Status">
          <SimpleSelect aria-label="Status" value={status} onChange={setStatus} options={STATUS} />
        </FilterItem>
        <FilterItem label="BDM">
          <BdmSelect value={bdm} onChange={setBdm} />
        </FilterItem>
      </FilterBar>
      {q.error ? (
        <ErrorNote message={errorMessage(q.error)} />
      ) : (
        <Card>
          <MoneyBackList rows={q.data} loading={q.isLoading} empty={status === "PENDING" ? "No money-back requests waiting." : "No requests match."} />
        </Card>
      )}
    </>
  );
}
