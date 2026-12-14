import { useState } from "react";
import { KeyRound } from "lucide-react";
import type { ClientRow } from "@/api";
import { useRequestsQuery, useSetClientPasswordAdminMutation } from "@/api";
import { Badge, Card, Facts, Money } from "@/components/common/bits";
import { DataTable, Pager } from "@/components/common/DataTable";
import { PasswordDialog } from "@/components/common/forms";
import { RequestsTable } from "@/components/shared/RequestsTable";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { round2 } from "@/domain/money";
import { bdmLabel, fmtDate, fullName } from "@/lib/format";

/** Sum of the client's real trading accounts. */
const realAccounts = (c: ClientRow) => round2(c.tradingAccounts.filter((a) => a.accountType === "REAL").reduce((n, a) => n + Number(a.fundsAvailable), 0));

function referrerText(c: ClientRow) {
  if (!c.referrer || c.referrer.type === "BDM") return "Their BDM";
  return `${c.referrer.type === "IB" ? "IB" : "Client"} ${c.referrer.id}`;
}

/** All clients (or one BDM's), with the referrer and balances. A row opens the client. */
export function ClientsTable({ rows, loading, showBdm = true }: { rows: ClientRow[] | undefined; loading?: boolean; showBdm?: boolean }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const open = rows?.find((c) => c.id === openId) ?? null;
  return (
    <>
      <DataTable
        rows={rows}
        loading={loading}
        rowKey={(c) => c.id}
        onRowClick={(c) => setOpenId(c.id)}
        empty="No clients match."
        columns={[
          {
            key: "name",
            header: "Client",
            cell: (c) => (
              <div>
                <div className="flex items-center gap-1.5 font-medium">
                  {fullName(c)} {c.isIb && <Badge status="INFO">IB</Badge>} {!c.isActive && <Badge status="INACTIVE" />}
                </div>
                <div className="text-[11.5px] text-muted-foreground">
                  {c.email} · {c.phoneNumber}
                </div>
              </div>
            ),
          },
          ...(showBdm ? [{ key: "bdm", header: "BDM", cell: (c: ClientRow) => bdmLabel(c.bdm?.name, c.bdmId) }] : []),
          { key: "ref", header: "Referred by", cell: (c) => referrerText(c) },
          { key: "wallet", header: "Wallet", align: "right", cell: (c) => <Money value={c.fundsAvailable} /> },
          { key: "acc", header: "Real accounts", align: "right", hideOnMobile: true, cell: (c) => <Money value={realAccounts(c)} /> },
          { key: "total", header: "Balance", align: "right", cell: (c) => <Money value={round2(Number(c.fundsAvailable) + realAccounts(c))} className="font-semibold" /> },
        ]}
      />
      <ClientSheet client={open} onClose={() => setOpenId(null)} />
    </>
  );
}

function ClientSheet({ client, onClose }: { client: ClientRow | null; onClose: () => void }) {
  const [pwOpen, setPwOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [setPassword] = useSetClientPasswordAdminMutation();
  const requests = useRequestsQuery({ userId: client?.id, page, limit: 20 }, { skip: !client });
  const close = () => {
    setPage(1);
    onClose();
  };
  return (
    <Sheet open={!!client} onOpenChange={(o) => !o && close()}>
      <SheetContent side="right" className="w-full overflow-y-auto bg-background p-0 sm:max-w-[760px]">
        {client && (
          <div className="space-y-4 p-5">
            <SheetHeader className="text-left">
              <SheetTitle className="flex flex-wrap items-center gap-2 text-[20px]">
                {fullName(client)} {client.isIb && <Badge status="INFO">IB</Badge>}
              </SheetTitle>
              <SheetDescription>
                Client {client.id} of {bdmLabel(client.bdm?.name, client.bdmId)} · added {fmtDate(client.createdAt)}
              </SheetDescription>
            </SheetHeader>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border bg-card p-3">
                <div className="eyebrow">Wallet</div>
                <Money value={client.fundsAvailable} className="mt-1 block text-[18px] font-bold" />
              </div>
              <div className="rounded-lg border bg-card p-3">
                <div className="eyebrow">Real accounts</div>
                <Money value={realAccounts(client)} className="mt-1 block text-[18px] font-bold" />
              </div>
              <div className="rounded-lg border bg-card p-3">
                <div className="eyebrow">From the BDM</div>
                <div className="mt-1 text-[12.5px]">
                  Approved <Money value={client.approvedDeposits} className="font-semibold" />
                </div>
                <div className="text-[12.5px]">
                  Credited <Money value={client.directCredits} className="font-semibold" />
                </div>
              </div>
            </div>
            <Card title="Details">
              <div className="p-4">
                <Facts
                  rows={[
                    ["Email", client.email],
                    ["Phone", client.phoneNumber],
                    ["Referred by", referrerText(client)],
                    [
                      "Portal sign-in",
                      <Button key="pw" size="sm" variant="outline" onClick={() => setPwOpen(true)}>
                        <KeyRound /> Set client portal password
                      </Button>,
                    ],
                  ]}
                />
              </div>
            </Card>
            <Card title="Trading accounts">
              <DataTable
                rows={client.tradingAccounts}
                rowKey={(a) => a.id}
                empty="No trading accounts."
                columns={[
                  { key: "login", header: "Login", cell: (a) => <span className="num">{a.tradingUsername}</span> },
                  { key: "kind", header: "Kind", cell: (a) => <Badge status={a.accountType === "REAL" ? "ACTIVE" : "CLOSED"}>{a.accountType === "REAL" ? "Real" : "Demo"}</Badge> },
                  { key: "status", header: "Status", cell: (a) => a.accountStatus },
                  { key: "bal", header: "Balance", align: "right", cell: (a) => (a.accountType === "DEMO" ? <span className="text-muted-foreground">Demo money</span> : <Money value={a.fundsAvailable} />) },
                ]}
              />
            </Card>
            <Card title="Deposits and withdrawals">
              <RequestsTable rows={requests.data?.results} loading={requests.isFetching && !requests.data} empty="No requests from this client." />
              {requests.data && <Pager page={requests.data.page} limit={requests.data.limit} total={requests.data.total} onPage={setPage} />}
            </Card>
          </div>
        )}
        {client && <PasswordDialog open={pwOpen} onOpenChange={setPwOpen} who={fullName(client)} onSubmit={(b) => setPassword({ userId: client.id, ...b }).unwrap().then(() => true)} />}
      </SheetContent>
    </Sheet>
  );
}
