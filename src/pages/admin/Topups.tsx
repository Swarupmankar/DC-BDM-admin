import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { Topup } from "@/api";
import { useTopupsQuery } from "@/api";
import { Card, ErrorNote, PageHeader } from "@/components/common/bits";
import { SimpleSelect } from "@/components/common/forms";
import { errorMessage } from "@/api";
import { ALL, BdmSelect, FilterBar, FilterItem, idOrUndefined } from "./parts/filters";
import { TopupsList } from "./parts/TopupsList";

const STATUS = [
  { value: "PENDING", label: "Waiting" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "REJECTED", label: "Rejected" },
  { value: ALL, label: "All" },
];

export default function AdminTopups() {
  const [sp] = useSearchParams();
  const [status, setStatus] = useState(sp.get("status") ?? "PENDING");
  const [bdm, setBdm] = useState(sp.get("bdmId") ?? ALL);
  const q = useTopupsQuery({ status: status === ALL ? undefined : (status as Topup["status"]), bdmId: idOrUndefined(bdm) });
  return (
    <>
      <PageHeader title="Top-ups" description="Money BDMs say they sent to Dream Capital. Confirm only once it has arrived: that adds it to their platform money. To record money already received for a BDM, even a deactivated one, use Record a top-up on their page." />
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
          <TopupsList rows={q.data} loading={q.isLoading} empty={status === "PENDING" ? "No top-ups waiting." : "No top-ups match."} />
        </Card>
      )}
    </>
  );
}
