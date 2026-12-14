import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { AdminPaymentMethod } from "@/api";
import { useAdminPaymentMethodsQuery, useBdmsQuery } from "@/api";
import { errorMessage } from "@/api";
import { Badge, Card, ErrorNote, Loading, PageHeader } from "@/components/common/bits";
import { ALL, BdmSelect, FilterBar, FilterItem } from "./parts/filters";
import { MethodCards, MethodChanges, methodChanges } from "./parts/MethodsList";

export default function AdminPaymentMethods() {
  const q = useAdminPaymentMethodsQuery();
  const bdms = useBdmsQuery();
  const [bdm, setBdm] = useState(ALL);
  const [logBdm, setLogBdm] = useState(ALL);

  const groups = useMemo(() => {
    const by = new Map<number, AdminPaymentMethod[]>();
    // Removed methods only show in the change log.
    for (const m of (q.data ?? []).filter((x) => !x.deletedAt)) by.set(m.bdmId, [...(by.get(m.bdmId) ?? []), m]);
    return (bdms.data ?? []).filter((b) => bdm === ALL || String(b.id) === bdm).map((b) => ({ bdm: b, methods: by.get(b.id) ?? [] }));
  }, [q.data, bdms.data, bdm]);

  if (q.error || bdms.error) return <ErrorNote message={errorMessage(q.error ?? bdms.error)} />;
  if (!q.data || !bdms.data) return <Loading />;
  const history = methodChanges(q.data.filter((m) => logBdm === ALL || String(m.bdmId) === logBdm));

  return (
    <>
      <PageHeader title="Payment methods" description="The UPI, bank and crypto details each BDM shows their clients. Switch one off if it looks wrong: only you can switch it back on." />
      <FilterBar>
        <FilterItem label="BDM">
          <BdmSelect value={bdm} onChange={setBdm} />
        </FilterItem>
      </FilterBar>
      <div className="space-y-4">
        {groups.map(({ bdm: b, methods }) => (
          <Card
            key={b.id}
            title={
              <span className="flex flex-wrap items-center gap-2">
                <Link to={`/admin/bdms/${b.id}?tab=methods`} className="hover:underline">
                  {b.name}
                </Link>
                <span className="text-[12px] font-normal text-muted-foreground">@{b.username} · BDM #{b.id}</span>
                {!b.isActive && <Badge status="INACTIVE" />}
              </span>
            }
            description={`${methods.length} ${methods.length === 1 ? "method" : "methods"} · ${b.isActive ? `${methods.filter((m) => m.active && !m.adminOff).length} live for clients` : "BDM deactivated: deposits and withdrawals are closed"}`}
          >
            <div className="p-4 sm:px-5">
              <MethodCards methods={methods} />
            </div>
          </Card>
        ))}
      </div>
      <Card
        className="mt-6"
        title="Change log"
        description="Every change to every method, by BDMs and admins."
        actions={
          <div className="w-full sm:w-[220px]">
            <BdmSelect value={logBdm} onChange={setLogBdm} />
          </div>
        }
      >
        <MethodChanges rows={history} />
      </Card>
    </>
  );
}
