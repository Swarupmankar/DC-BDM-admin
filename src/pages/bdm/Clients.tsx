import { useState } from "react";
import { Banknote, KeyRound, MoreHorizontal, Plus, Search, Shuffle, UserCheck, UserMinus, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMakeIbMutation, useMeQuery, useMyClientsQuery, useMyIbsQuery, useRemoveIbMutation, useSetClientPasswordMutation } from "@/api";
import type { ClientRow } from "@/api";
import { Badge, Card, Facts, Mono, Money, PageHeader } from "@/components/common/bits";
import { DataTable, Pager } from "@/components/common/DataTable";
import { ConfirmDialog, PasswordDialog } from "@/components/common/forms";
import { fmtDate, fullName } from "@/lib/format";
import { round2 } from "@/domain/money";
import { AddClientDialog, CreditDialog, OpenAccountDialog, ReferrerDialog } from "./parts/ClientDialogs";
import { BelowZeroNote, done } from "./parts/bits";

type Action = "account" | "credit" | "password" | "referrer" | "make-ib" | "remove-ib";

/** Real trading accounts' balances added up. */
const accountsTotal = (c: ClientRow) => round2(c.tradingAccounts.filter((a) => a.accountType === "REAL").reduce((s, a) => s + Number(a.fundsAvailable), 0));

function ActionsMenu({ c, onPick }: { c: ClientRow; onPick: (a: Action) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline" onClick={(e) => e.stopPropagation()} aria-label={`Actions for ${fullName(c)}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onSelect={() => onPick("credit")}>
          <Banknote /> Credit directly
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onPick("account")}>
          <Wallet /> Open a trading account
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onPick("password")}>
          <KeyRound /> Set portal password
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onPick("referrer")}>
          <Shuffle /> Move to another referrer
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {c.isIb ? (
          <DropdownMenuItem onSelect={() => onPick("remove-ib")}>
            <UserMinus /> Take back IB
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => onPick("make-ib")}>
            <UserCheck /> Make an IB
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function BdmClients() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const limit = 50;
  const list = useMyClientsQuery({ search: q.trim() || undefined, page, limit });
  const ibs = useMyIbsQuery();
  const me = useMeQuery();
  const [makeIb] = useMakeIbMutation();
  const [removeIb] = useRemoveIbMutation();
  const [setPassword] = useSetClientPasswordMutation();
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [act, setAct] = useState<{ a: Action; id: number } | null>(null);

  const rows = list.data?.results;
  const find = (id: number | null | undefined) => (id == null ? null : (rows ?? []).find((c) => c.id === id) ?? null);
  const open = find(openId);
  const target = find(act?.id);
  const pick = (c: ClientRow) => (a: Action) => setAct({ a, id: c.id });
  const closeAct = () => setAct(null);
  const left = Number(me.data?.balance ?? 0);

  /** The referrer's name, from the IB list or this page of clients; falls back to the id. */
  const referredBy = (c: ClientRow) => {
    const r = c.referrer;
    if (!r || r.type === "BDM") return <span className="text-muted-foreground">You (direct)</span>;
    const ib = r.type === "IB" ? ibs.data?.find((i) => i.ibUserId === r.id) : undefined;
    const client = r.type === "CLIENT" ? rows?.find((x) => x.id === r.id) : undefined;
    return (
      <span>
        {ib ? fullName(ib.user) : client ? fullName(client) : `ID ${r.id}`}
        <span className="block text-[11.5px] text-muted-foreground">{r.type === "IB" ? "IB" : "Client"}</span>
      </span>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clients"
        description="Everyone you've added. Open accounts, credit them directly, set their sign-in and who referred them."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus /> Add client
          </Button>
        }
      />
      {me.data && <BelowZeroNote left={me.data.balance} daysLeft={me.data.daysLeftToTopUp} />}

      <Card>
        <div className="border-b px-4 py-3 sm:px-5">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search name, email or phone"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              aria-label="Search clients"
            />
          </div>
        </div>
        <DataTable
          rows={rows}
          loading={list.isFetching && !rows}
          rowKey={(c) => c.id}
          empty={q ? "No client matches that." : "No clients yet. Add your first one."}
          onRowClick={(c) => setOpenId(c.id)}
          columns={[
            {
              key: "name",
              header: "Client",
              cell: (c) => (
                <div className="min-w-[160px]">
                  <div className="flex items-center gap-1.5 font-semibold">
                    {fullName(c)} {c.isIb && <Badge status="INFO">IB</Badge>}
                  </div>
                  <div className="text-[12px] text-muted-foreground">{c.email}</div>
                  <div className="text-[12px] text-muted-foreground">{c.phoneNumber}</div>
                </div>
              ),
            },
            { key: "ref", header: "Referred by", cell: referredBy },
            {
              key: "bal",
              header: "Balance",
              align: "right",
              cell: (c) => (
                <div>
                  <div className="text-[12.5px]">
                    Wallet <Money value={c.fundsAvailable} className="font-semibold" />
                  </div>
                  <div className="text-[11.5px] text-muted-foreground">
                    Real accounts <Money value={accountsTotal(c)} />
                  </div>
                </div>
              ),
            },
            {
              key: "in",
              header: "Money in",
              align: "right",
              hideOnMobile: true,
              cell: (c) => (
                <div className="text-[12.5px]">
                  <div>
                    Credited <Money value={c.directCredits} />
                  </div>
                  <div className="text-muted-foreground">
                    Approved <Money value={c.approvedDeposits} />
                  </div>
                </div>
              ),
            },
            {
              key: "acc",
              header: "Accounts",
              hideOnMobile: true,
              cell: (c) =>
                c.tradingAccounts.length === 0 ? (
                  <span className="text-muted-foreground">None</span>
                ) : (
                  <div className="space-y-0.5 text-[12.5px]">
                    {c.tradingAccounts.map((a) => (
                      <div key={a.id}>
                        <Mono>{a.tradingUsername}</Mono> <span className="text-muted-foreground">{a.accountType === "DEMO" ? "demo" : "real"}</span>
                      </div>
                    ))}
                  </div>
                ),
            },
            { key: "act", header: "", align: "right", cell: (c) => <ActionsMenu c={c} onPick={pick(c)} /> },
          ]}
        />
        {list.data && <Pager page={list.data.page} limit={list.data.limit} total={list.data.total} onPage={setPage} />}
      </Card>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  {fullName(open)} {open.isIb && <Badge status="INFO">IB</Badge>}
                </SheetTitle>
                <SheetDescription>Client since {fmtDate(open.createdAt)}</SheetDescription>
              </SheetHeader>
              <div className="mt-4 space-y-5">
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => setAct({ a: "credit", id: open.id })}>
                    <Banknote /> Credit directly
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setAct({ a: "account", id: open.id })}>
                    <Wallet /> Open account
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setAct({ a: "password", id: open.id })}>
                    <KeyRound /> Set password
                  </Button>
                  <ActionsMenu c={open} onPick={pick(open)} />
                </div>
                <Facts
                  rows={[
                    ["Email", open.email],
                    ["Phone", open.phoneNumber],
                    ["Referred by", referredBy(open)],
                    ["Portal sign-in", open.isActive ? "Active" : "Deactivated"],
                  ]}
                />
                <Facts
                  rows={[
                    ["Wallet", <Money key="w" value={open.fundsAvailable} />],
                    ["Real accounts", <Money key="a" value={accountsTotal(open)} />],
                    ["You credited", <Money key="c" value={open.directCredits} />],
                    ["From approved deposits", <Money key="d" value={open.approvedDeposits} />],
                  ]}
                />
                <div>
                  <div className="mb-2 text-[13px] font-semibold">Trading accounts</div>
                  <DataTable
                    rows={open.tradingAccounts}
                    rowKey={(a) => a.id}
                    empty="No trading accounts yet."
                    columns={[
                      { key: "login", header: "Login", cell: (a) => <Mono>{a.tradingUsername}</Mono> },
                      { key: "type", header: "Type", cell: (a) => (a.accountType === "DEMO" ? "Demo" : "Real") },
                      { key: "bal", header: "Balance", align: "right", cell: (a) => <Money value={a.fundsAvailable} /> },
                      { key: "st", header: "", cell: (a) => <Badge status={a.accountStatus === "ACTIVE" ? "ACTIVE" : "INACTIVE"}>{a.accountStatus}</Badge> },
                    ]}
                  />
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <AddClientDialog open={adding} onOpenChange={setAdding} onAdded={(id) => setOpenId(id)} />
      <OpenAccountDialog client={act?.a === "account" ? target : null} onOpenChange={(o) => !o && closeAct()} />
      <CreditDialog client={act?.a === "credit" ? target : null} left={left} onOpenChange={(o) => !o && closeAct()} />
      <ReferrerDialog client={act?.a === "referrer" ? target : null} onOpenChange={(o) => !o && closeAct()} />
      {act?.a === "password" && target && (
        <PasswordDialog open onOpenChange={(o) => !o && closeAct()} who={fullName(target)} onSubmit={(b) => setPassword({ userId: target.id, password: b.password, mustChange: b.mustChange }).unwrap().then(() => true)} />
      )}
      {act?.a === "make-ib" && target && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && closeAct()}
          title={`Make ${fullName(target)} an IB?`}
          description={`Everyone ${fullName(target)} already referred earns them commission on trades that close from now on; trades closed before today earn nothing. There's no need to move anyone. Then set their rates on IBs & rates: commission is paid from your platform money as each trade closes.`}
          confirmLabel="Make an IB"
          onConfirm={() => makeIb(target.id).unwrap().then(done(`${fullName(target)} is now an IB`))}
        />
      )}
      {act?.a === "remove-ib" && target && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && closeAct()}
          title={`Take back ${fullName(target)}'s IB?`}
          description="Commission stops. The clients they referred keep them as their referrer, and their rates are kept in case you make them an IB again."
          confirmLabel="Take back IB"
          destructive
          onConfirm={() => removeIb(target.id).unwrap().then(done(`${fullName(target)} is no longer an IB`))}
        />
      )}
    </div>
  );
}
