import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useBdmQuery } from "@/api";
import { errorMessage } from "@/api";
import { Badge, ErrorNote, Loading, PageHeader } from "@/components/common/bits";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BdmCheck, BdmMoney } from "./parts/BdmMoney";
import { BdmClients, BdmIbs, BdmMethods, BdmRevenue, BdmSettlements, BdmTopups } from "./parts/BdmLists";
import { BdmOverview } from "./parts/BdmOverview";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "money", label: "Platform money" },
  { value: "check", label: "The admin's check" },
  { value: "topups", label: "Top-ups and money back" },
  { value: "methods", label: "Payment methods" },
  { value: "clients", label: "Clients" },
  { value: "ibs", label: "IBs" },
  { value: "revenue", label: "Revenue" },
  { value: "settlements", label: "Settlements" },
] as const;

export default function AdminBdmPage() {
  const { id } = useParams();
  const bdmId = Number(id);
  const [sp, setSp] = useSearchParams();
  const tab = TABS.some((t) => t.value === sp.get("tab")) ? sp.get("tab")! : "overview";
  const q = useBdmQuery(bdmId, { skip: !Number.isFinite(bdmId) });

  const back = (
    <Button asChild variant="outline" size="sm">
      <Link to="/admin/bdms">
        <ArrowLeft /> All BDMs
      </Link>
    </Button>
  );

  // currentData: only this BDM's data, never the BDM shown before while this one loads.
  if (q.isLoading || (q.isFetching && !q.currentData)) return <Loading />;
  if (q.error || !q.currentData)
    return (
      <>
        <PageHeader title="BDM" description="One BDM's money, clients and settings." actions={back} />
        <ErrorNote message={q.error ? errorMessage(q.error) : "That BDM doesn't exist."} />
      </>
    );
  const bdm = q.currentData;

  return (
    <>
      <PageHeader
        eyebrow="BDM"
        title={bdm.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge status={bdm.isActive ? "ACTIVE" : "INACTIVE"} />
            <span>
              BDM #{bdm.id} · @{bdm.username} · {bdm.email}
              {bdm.phone ? ` · ${bdm.phone}` : ""}
            </span>
          </span>
        }
        actions={back}
      />
      <Tabs value={tab} onValueChange={(v) => setSp(v === "overview" ? {} : { tab: v }, { replace: true })}>
        <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start gap-1">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview">
          <BdmOverview bdm={bdm} />
        </TabsContent>
        <TabsContent value="money">
          <BdmMoney bdm={bdm} />
        </TabsContent>
        <TabsContent value="check">
          <BdmCheck bdm={bdm} />
        </TabsContent>
        <TabsContent value="topups">
          <BdmTopups bdm={bdm} />
        </TabsContent>
        <TabsContent value="methods">
          <BdmMethods bdm={bdm} />
        </TabsContent>
        <TabsContent value="clients">
          <BdmClients bdm={bdm} />
        </TabsContent>
        <TabsContent value="ibs">
          <BdmIbs bdm={bdm} />
        </TabsContent>
        <TabsContent value="revenue">
          <BdmRevenue bdm={bdm} />
        </TabsContent>
        <TabsContent value="settlements">
          <BdmSettlements bdm={bdm} />
        </TabsContent>
      </Tabs>
    </>
  );
}
