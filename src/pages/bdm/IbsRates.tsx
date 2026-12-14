import { useMemo, useState } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIbRatesQuery, useMetaQuery, useMyClientsQuery, useMyIbsQuery, useSetIbRatesMutation } from "@/api";
import type { IbRow } from "@/api";
import { Badge, Card, ErrorNote, Loading, Money, Note, PageHeader } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { useRun } from "@/components/common/forms";
import { fmtDate, fmtDateTime, fullName } from "@/lib/format";

const key = (typeId: number, symbol: string) => `${typeId}:${symbol}`;

function RatesGrid({ ib }: { ib: IbRow }) {
  const meta = useMetaQuery();
  const rates = useIbRatesQuery(ib.ibUserId);
  const [save] = useSetIbRatesMutation();
  const { busy, error, run } = useRun();
  const [edits, setEdits] = useState<Record<string, string>>({});

  // The GET answers only the rates in force now.
  const current = useMemo(() => Object.fromEntries((rates.data ?? []).map((r) => [key(r.accountTypeId, r.symbol), Number(r.rate)])), [rates.data]);
  const types = (meta.data?.accountTypes ?? []).filter((t) => t.accountType === "REAL");
  const symbols = meta.data?.symbols ?? [];
  const valueOf = (k: string) => edits[k] ?? (current[k] !== undefined ? String(current[k]) : "");
  const changed = Object.entries(edits).filter(([k, v]) => v.trim() !== "" && Number(v) !== (current[k] ?? null));
  // Up to 4 decimals (§6.6).
  const bad = changed.some(([, v]) => !Number.isFinite(Number(v)) || Number(v) < 0 || !/^\d+(\.\d{1,4})?$/.test(v.trim()));
  const inForce = [...(rates.data ?? [])].sort((a, b) => b.fromTime.localeCompare(a.fromTime));

  if (meta.isLoading || rates.isLoading) return <Loading />;
  if (rates.error) return <ErrorNote message="Couldn't load the rates." />;

  return (
    <div className="space-y-4 p-4 sm:p-5">
      <Note>
        Dollars per lot, for each account type and symbol. A new rate counts from the moment you save it; trades that closed before keep the old rate. There's no ceiling. The commission is paid from your platform money as each trade closes.
      </Note>
      <div className="w-full overflow-x-auto rounded-lg border">
        <table className="dc-table">
          <thead>
            <tr>
              <th>Symbol</th>
              {types.map((t) => (
                <th key={t.id} className="r">
                  {t.name} ($/lot)
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {symbols.map((s) => (
              <tr key={s}>
                <td className="font-semibold">{s}</td>
                {types.map((t) => {
                  const k = key(t.id, s);
                  return (
                    <td key={t.id} className="r">
                      <Input
                        className="ml-auto h-8 w-[92px] text-right"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.0001"
                        placeholder="0"
                        aria-label={`${t.name} ${s} rate`}
                        value={valueOf(k)}
                        onChange={(e) => setEdits({ ...edits, [k]: e.target.value })}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {bad && <ErrorNote message="A rate is $0 or more per lot, with up to 4 decimals." />}
      {error && <ErrorNote message={error} />}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={busy || changed.length === 0 || bad}
          onClick={async () => {
            const body = changed.map(([k, v]) => {
              const [typeId, symbolId] = k.split(":");
              return { accountTypeId: Number(typeId), symbolId, rate: Number(v) };
            });
            const ok = await run(() => save({ ibUserId: ib.ibUserId, rates: body }).unwrap().then(() => true), `Rates saved for ${fullName(ib.user)}`);
            if (ok) setEdits({});
          }}
        >
          <Save /> {busy ? "Saving…" : changed.length ? `Save ${changed.length} change${changed.length === 1 ? "" : "s"}` : "Save rates"}
        </Button>
        {changed.length > 0 && (
          <Button variant="ghost" onClick={() => setEdits({})}>
            Undo changes
          </Button>
        )}
      </div>
      {inForce.length > 0 && (
        <div>
          <div className="mb-1.5 text-[13px] font-semibold">Rates in force</div>
          <ul className="divide-y rounded-lg border text-[12.5px]">
            {inForce.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-x-3 px-3 py-2">
                <span>
                  {types.find((t) => t.id === r.accountTypeId)?.name ?? `Type ${r.accountTypeId}`} · {r.symbol}: <span className="font-semibold">${r.rate}/lot</span>
                </span>
                <span className="text-muted-foreground">from {fmtDateTime(r.fromTime)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function BdmIbsRates() {
  const ibs = useMyIbsQuery();
  // shortcut: the first 200 clients (the API's page cap); fine until a BDM has more.
  const clients = useMyClientsQuery({ limit: 200 });
  const [pickedId, setPickedId] = useState<number | null>(null);
  const list = ibs.data ?? [];
  const ib = list.find((i) => i.ibUserId === pickedId) ?? list.find((i) => !i.removedAt) ?? null;
  const theirClients = (clients.data?.results ?? []).filter((c) => ib?.clientIds.includes(c.id));

  return (
    <div className="space-y-5">
      <PageHeader title="IBs & rates" description="The clients you made IBs, what they've earned, and the commission rate they get per lot." />
      <Note>To make someone an IB, open their menu on the Clients page and pick "Make an IB".</Note>

      <Card title="Your IBs">
        <DataTable
          rows={ibs.data}
          loading={ibs.isLoading}
          rowKey={(i) => i.ibUserId}
          empty="No IBs yet. Make one from the Clients page."
          onRowClick={(i) => setPickedId(i.ibUserId)}
          rowClassName={(i) => (ib && i.ibUserId === ib.ibUserId ? "bg-brand-soft/60" : undefined)}
          columns={[
            {
              key: "name",
              header: "IB",
              cell: (i) => (
                <div>
                  <div className="flex items-center gap-1.5 font-semibold">
                    {fullName(i.user)} {i.removedAt && <Badge status="INACTIVE">Removed</Badge>}
                  </div>
                  <div className="text-[12px] text-muted-foreground">{i.user.email}</div>
                </div>
              ),
            },
            { key: "since", header: "IB since", hideOnMobile: true, cell: (i) => fmtDate(i.since) },
            { key: "clients", header: "Clients", align: "right", cell: (i) => i.clientIds.length },
            { key: "paid", header: "Commission paid", align: "right", cell: (i) => <Money value={i.commissionPaid} /> },
          ]}
        />
      </Card>

      {ib && (
        <>
          <Card title={`${fullName(ib.user)}'s rates`} description="Pick another IB in the list above to see theirs.">
            <RatesGrid key={ib.ibUserId} ib={ib} />
          </Card>
          <Card title={`${fullName(ib.user)}'s clients`} description="Everyone this IB referred. Trades that close from the day they were made an IB earn them commission.">
            <DataTable
              rows={theirClients}
              loading={clients.isLoading}
              rowKey={(c) => c.id}
              empty="No clients under this IB yet."
              columns={[
                {
                  key: "name",
                  header: "Client",
                  cell: (c) => (
                    <div>
                      <div className="font-semibold">{fullName(c)}</div>
                      <div className="text-[12px] text-muted-foreground">{c.email}</div>
                    </div>
                  ),
                },
                { key: "acc", header: "Real accounts", align: "right", cell: (c) => c.tradingAccounts.filter((a) => a.accountType === "REAL").length },
                { key: "bal", header: "Wallet", align: "right", cell: (c) => <Money value={c.fundsAvailable} /> },
              ]}
            />
          </Card>
        </>
      )}
    </div>
  );
}
