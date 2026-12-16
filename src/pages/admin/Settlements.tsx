import { useState } from "react";
import { CalendarClock } from "lucide-react";
import { useSettlementsQuery } from "@/api";
import { errorMessage } from "@/api";
import { Card, ErrorNote, Money, Note, PageHeader, Stat } from "@/components/common/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { round2 } from "@/domain/money";
import { monthLabel } from "@/lib/format";
import { SimpleSelect } from "@/components/common/forms";
import { ALL, BdmSelect, FilterBar, FilterItem, idOrUndefined } from "./parts/filters";
import { FailedSettlements, SettlementsTable } from "./parts/SettlementsTable";

const sum = (xs: number[]) => round2(xs.reduce((a, b) => a + b, 0));

export default function AdminSettlements() {
  const [month, setMonth] = useState("");
  const [bdm, setBdm] = useState(ALL);
  const [every, setEvery] = useState(ALL);
  const bdmId = idOrUndefined(bdm);
  // The endpoint filters by month only (every period in it); the BDM and schedule filters are applied here.
  const q = useSettlementsQuery(
    { month: month || undefined },
    { selectFromResult: (r) => ({ ...r, data: r.data?.filter((s) => (bdmId === undefined || s.bdmId === bdmId) && (every === ALL || (s.every ?? "MONTH") === every)) }) },
  );
  // One list of runs: failed ones wait for a rerun above the settled ones.
  const items = (q.data ?? []).filter((s) => s.status === "DONE");
  const failed = (q.data ?? []).filter((s) => s.status === "FAILED");
  const net = sum(items.map((s) => Number(s.netRevenue)));
  const share = sum(items.map((s) => Number(s.share ?? 0)));
  return (
    <>
      <PageHeader title="Settlements" description="Each BDM's share of net revenue, monthly or weekly, added to or taken off their platform money." />
      <Note icon={<CalendarClock className="size-4" />} className="mb-4">
        They run by themselves. Monthly BDMs settle on the 1st for the month before. Weekly BDMs settle every Monday for Monday to Sunday; a week that crosses into a new month is split at the month end. Every period settles at the % in force on its month's first day, and never twice. Only a failed run can be rerun.
      </Note>
      <FilterBar>
        <FilterItem label="Month">
          <Input type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-10 bg-card" />
        </FilterItem>
        <FilterItem label="BDM">
          <BdmSelect value={bdm} onChange={setBdm} />
        </FilterItem>
        <FilterItem label="Settled">
          <SimpleSelect
            aria-label="Settled"
            className="sm:w-[200px]"
            value={every}
            onChange={setEvery}
            options={[
              { value: ALL, label: "Monthly and weekly" },
              { value: "MONTH", label: "Monthly" },
              { value: "WEEK", label: "Weekly" },
            ]}
          />
        </FilterItem>
        {(month || bdm !== ALL || every !== ALL) && (
          <Button
            variant="ghost"
            className="h-10"
            onClick={() => {
              setMonth("");
              setBdm(ALL);
              setEvery(ALL);
            }}
          >
            Clear
          </Button>
        )}
      </FilterBar>
      {q.error ? (
        <ErrorNote message={errorMessage(q.error)} />
      ) : (
        <>
          {items.length > 0 && (
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label={month ? `Net revenue, ${monthLabel(month)}` : "Net revenue, all shown"} value={<Money value={net} sign />} tone={net < 0 ? "neg" : "default"} />
              <Stat label="BDMs' shares" value={<Money value={share} sign />} />
              <Stat label="Dream Capital's share" value={<Money value={round2(net - share)} sign />} tone="brand" />
              <Stat label="Settlements" value={items.length} hint={failed.length ? `${failed.length} failed` : "None failed"} tone={failed.length ? "warn" : "default"} />
            </div>
          )}
          <FailedSettlements rows={failed} />
          <Card>
            <SettlementsTable rows={q.data ? items : undefined} loading={q.isLoading} />
          </Card>
        </>
      )}
    </>
  );
}
