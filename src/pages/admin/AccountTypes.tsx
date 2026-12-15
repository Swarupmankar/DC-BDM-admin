import { useEffect, useMemo, useState } from "react";
import { Construction, Pencil, Plus, Power, Search, Trash2 } from "lucide-react";
import type { AccountKind, BrokerPlan, PlanBody } from "@/api";
import { errorMessage, useAccountTypesQuery, useCreateAccountTypeMutation, useDeleteAccountTypeMutation, useToggleAccountTypeMutation, useUpdateAccountTypeMutation } from "@/api";
import { ACCOUNT_TYPES_LIVE } from "@/api/config";
import { Badge, Card, ErrorNote, Mono, Money, Note, PageHeader } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { ConfirmDialog, Field, SimpleSelect, useRun } from "@/components/common/forms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { fmtShortDate } from "@/lib/format";
import { ALL, FilterBar, FilterItem } from "./parts/filters";

type Sort = "newest" | "oldest" | "name";

export default function AdminAccountTypes() {
  // Until the backend is ready, load nothing: an empty list must not look like real data.
  const q = useAccountTypesQuery(undefined, { skip: !ACCOUNT_TYPES_LIVE });
  const [toggle] = useToggleAccountTypeMutation();
  const [remove] = useDeleteAccountTypeMutation();
  const toggling = useRun();
  const [text, setText] = useState("");
  const [status, setStatus] = useState(ALL);
  const [sort, setSort] = useState<Sort>("newest");
  const [editing, setEditing] = useState<BrokerPlan | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<BrokerPlan | null>(null);

  const rows = useMemo(() => {
    const t = text.trim().toLowerCase();
    return (q.data ?? [])
      .filter((p) => !t || p.name.toLowerCase().includes(t) || p.takerFeed?.toLowerCase().includes(t))
      .filter((p) => status === ALL || (status === "active" ? p.isActive : !p.isActive))
      .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : (new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) * (sort === "oldest" ? -1 : 1)));
  }, [q.data, text, status, sort]);

  return (
    <>
      <PageHeader
        title="Account types"
        description="What a trading account is opened on: its kind (real or demo), leverage, minimum deposit, commission and price feed. BDMs pick from the active ones when they open an account for a client."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus /> New account type
          </Button>
        }
      />
      {!ACCOUNT_TYPES_LIVE && (
        <Note tone="warn" className="mb-4" icon={<Construction className="mt-0.5 h-4 w-4 shrink-0" />}>
          <b>Preview: not connected yet.</b> The backend for account types isn't ready, so this page loads nothing and saves nothing. You can open the form to see how it will work, but you can't create, change or delete an account type here yet.
        </Note>
      )}
      <FilterBar>
        <FilterItem label="Search" className="sm:min-w-[260px] sm:flex-1">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Name or taker feed" className="h-10 bg-card pl-9" />
          </div>
        </FilterItem>
        <FilterItem label="Status">
          <SimpleSelect
            value={status}
            onChange={setStatus}
            aria-label="Status"
            className="sm:w-[160px]"
            options={[
              { value: ALL, label: "All" },
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
        </FilterItem>
        <FilterItem label="Sort">
          <SimpleSelect
            value={sort}
            onChange={(v) => setSort(v as Sort)}
            aria-label="Sort"
            className="sm:w-[160px]"
            options={[
              { value: "newest", label: "Newest first" },
              { value: "oldest", label: "Oldest first" },
              { value: "name", label: "Name A–Z" },
            ]}
          />
        </FilterItem>
      </FilterBar>

      {q.error && <ErrorNote className="mb-4" message={errorMessage(q.error)} />}
      {toggling.error && <ErrorNote className="mb-4" message={toggling.error} />}

      <Card title={ACCOUNT_TYPES_LIVE ? `${rows.length} ${rows.length === 1 ? "account type" : "account types"}` : "Account types"}>
        <DataTable
          rows={!ACCOUNT_TYPES_LIVE || q.error ? [] : q.data && rows}
          loading={q.isLoading}
          rowKey={(p) => p.id}
          empty={!ACCOUNT_TYPES_LIVE ? "Account types will show here once the backend is ready." : q.data?.length ? "No account type matches these filters." : "No account types yet. Create the first one."}
          rowClassName={(p) => (p.isActive ? undefined : "opacity-60")}
          columns={[
            {
              key: "name",
              header: "Account type",
              cell: (p) => (
                <div className="min-w-[180px]">
                  <div className="font-semibold">{p.name}</div>
                  {p.description && <div className="line-clamp-2 text-[12px] text-muted-foreground">{p.description}</div>}
                </div>
              ),
            },
            { key: "kind", header: "Kind", cell: (p) => <Badge status={p.accountType === "DEMO" ? "CLOSED" : "INFO"}>{p.accountType === "DEMO" ? "Demo" : "Real"}</Badge> },
            { key: "lev", header: "Leverage", align: "right", cell: (p) => <span className="num">1:{p.leverage}</span> },
            { key: "min", header: "Min deposit", align: "right", cell: (p) => <Money value={p.minDeposit} /> },
            { key: "com", header: "Commission", align: "right", cell: (p) => (Number(p.commission) ? <Money value={p.commission} /> : <span className="text-muted-foreground">None</span>) },
            { key: "feed", header: "Taker feed", hideOnMobile: true, cell: (p) => <Mono>{p.takerFeed || "—"}</Mono> },
            { key: "swap", header: "Swap", hideOnMobile: true, cell: (p) => (p.defaultSwapFree ? "Swap-free" : "Charged") },
            { key: "status", header: "Status", cell: (p) => <Badge status={p.isActive ? "ACTIVE" : "OFF"}>{p.isActive ? "Active" : "Inactive"}</Badge> },
            { key: "created", header: "Created", hideOnMobile: true, cell: (p) => fmtShortDate(p.createdAt) },
            {
              key: "actions",
              header: "",
              align: "right",
              cell: (p) => (
                <div className="flex justify-end gap-1">
                  <Button size="icon" variant="ghost" title="Edit" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}>
                    <Pencil />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    title={p.isActive ? "Deactivate" : "Activate"}
                    aria-label={`${p.isActive ? "Deactivate" : "Activate"} ${p.name}`}
                    disabled={toggling.busy}
                    onClick={() => toggling.run(() => toggle(p.id).unwrap(), p.isActive ? `${p.name} deactivated` : `${p.name} activated`)}
                  >
                    <Power className={p.isActive ? "text-pos" : "text-muted-foreground"} />
                  </Button>
                  <Button size="icon" variant="ghost" title="Delete" aria-label={`Delete ${p.name}`} onClick={() => setDeleting(p)}>
                    <Trash2 className="text-neg" />
                  </Button>
                </div>
              ),
            },
          ]}
        />
      </Card>

      <AccountTypeDialog open={creating || !!editing} plan={editing} onOpenChange={(o) => (o ? null : (setCreating(false), setEditing(null)))} />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "account type"}?`}
        description="It can't be undone. If trading accounts are already open on it, deactivate it instead so no new ones can be opened."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await remove(deleting.id).unwrap();
        }}
      />
    </>
  );
}

// Number fields are kept as typed text so one can be cleared and retyped.
// A whole number of 0 or more, or null.
const toWhole = (t: string): number | null => (/^\d+$/.test(t.trim()) ? Number(t.trim()) : null);

const EMPTY = { name: "", description: "", minDeposit: "100", leverage: "100", commission: "0", takerFeed: "", accountType: "REAL" as AccountKind, defaultSwapFree: false };

function AccountTypeDialog({ open, plan, onOpenChange }: { open: boolean; plan: BrokerPlan | null; onOpenChange: (o: boolean) => void }) {
  const [create] = useCreateAccountTypeMutation();
  const [update] = useUpdateAccountTypeMutation();
  const { busy, error, run, setError } = useRun();
  const [f, setF] = useState(EMPTY);
  const [tried, setTried] = useState(false);
  const editing = !!plan;

  useEffect(() => {
    if (!open) return;
    setF(
      plan
        ? { name: plan.name, description: plan.description ?? "", minDeposit: String(plan.minDeposit), leverage: String(plan.leverage), commission: String(plan.commission), takerFeed: plan.takerFeed ?? "", accountType: plan.accountType ?? "REAL", defaultSwapFree: !!plan.defaultSwapFree }
        : EMPTY,
    );
    setTried(false);
    setError(null);
  }, [open, plan, setError]);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const lev = toWhole(f.leverage);
  const problems: Partial<Record<keyof typeof f, string>> = {
    name: f.name.trim() ? undefined : "Give it a name",
    description: f.description.trim() ? undefined : "Add a short description",
    minDeposit: toWhole(f.minDeposit) === null ? "A whole number of 0 or more" : undefined,
    leverage: lev === null || lev < 1 ? "A whole number of at least 1" : undefined,
    commission: toWhole(f.commission) === null ? "A whole number of 0 or more (0 for none)" : undefined,
    takerFeed: editing ? undefined : !f.takerFeed ? "Required" : /^[A-Za-z0-9_-]+$/.test(f.takerFeed) ? undefined : 'Letters, digits, "_" and "-" only, no spaces',
  };
  const err = (k: keyof typeof f) => (tried ? problems[k] : undefined);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${plan?.name}` : "New account type"}</DialogTitle>
          <DialogDescription>{editing ? "Changes apply to every trading account on this type." : "BDMs can open trading accounts on it as soon as it's created."}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-6"
          onSubmit={async (e) => {
            e.preventDefault();
            setTried(true);
            if (Object.values(problems).some(Boolean) || !ACCOUNT_TYPES_LIVE) return;
            const body: PlanBody = {
              name: f.name.trim(),
              description: f.description.trim(),
              minDeposit: toWhole(f.minDeposit)!,
              leverage: lev!,
              commission: toWhole(f.commission)!,
              accountType: f.accountType,
              defaultSwapFree: f.defaultSwapFree,
              // The feed is fixed once created; the backend refuses a different one on update.
              ...(editing ? {} : { takerFeed: f.takerFeed }),
            };
            const ok = await run(async () => (plan ? await update({ id: plan.id, body }).unwrap() : await create(body).unwrap(), true), editing ? "Account type updated" : "Account type created");
            if (ok) onOpenChange(false);
          }}
        >
          <section className="space-y-4">
            <h3 className="border-b pb-2 text-[13px] font-semibold">General</h3>
            <Field label="Name" error={err("name")}>
              <Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Standard" autoFocus />
            </Field>
            <Field label="Description" error={err("description")}>
              <Textarea value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="A line on who this type is for" rows={3} />
            </Field>
            <Field
              label="Kind"
              hint={editing ? "Changes which kind of account can be opened on it from now on. Accounts already open aren't affected." : "Only this kind of trading account can be opened on this type."}
            >
              <SimpleSelect
                value={f.accountType}
                onChange={(v) => set("accountType", v as AccountKind)}
                aria-label="Kind"
                className="sm:w-[200px]"
                options={[
                  { value: "REAL", label: "Real" },
                  { value: "DEMO", label: "Demo" },
                ]}
              />
            </Field>
          </section>

          <section className="space-y-4">
            <h3 className="border-b pb-2 text-[13px] font-semibold">Trading conditions</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Minimum deposit (USD)" error={err("minDeposit")}>
                <Input type="number" min={0} step={1} inputMode="numeric" value={f.minDeposit} onChange={(e) => set("minDeposit", e.target.value)} />
              </Field>
              <Field
                label="Leverage"
                error={err("leverage")}
                hint={editing ? "Applies to every account on this type, existing ones too. Open positions keep their margin." : "Every account opened on this type gets it. Traders can't change it."}
                htmlFor="leverage"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[13px] text-muted-foreground">1:</span>
                  <Input id="leverage" type="number" min={1} step={1} inputMode="numeric" value={f.leverage} onChange={(e) => set("leverage", e.target.value)} placeholder="500" />
                </div>
              </Field>
              <Field label="Commission" error={err("commission")} hint="0 for no commission.">
                <Input type="number" min={0} step={1} inputMode="numeric" value={f.commission} onChange={(e) => set("commission", e.target.value)} />
              </Field>
              <Field
                label="Taker feed"
                error={err("takerFeed")}
                hint={editing ? "Fixed when the type was created. For another feed, create a new type." : "Must match a feed on the price gateway. It can't be changed later."}
              >
                <Input value={f.takerFeed} onChange={(e) => set("takerFeed", e.target.value.trim())} placeholder="e.g. PLAIN, STD, VIP" disabled={editing} className="font-mono" />
              </Field>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="border-b pb-2 text-[13px] font-semibold">Overnight swap</h3>
            <label className="flex items-start justify-between gap-4">
              <span>
                <span className="block text-[13px] font-semibold">Swap-free by default</span>
                <span className="block text-[12px] text-muted-foreground">Accounts on this type pay and earn no swap (e.g. Islamic). Applies from the next 17:00 New York rollover; swap already built up isn't refunded.</span>
              </span>
              <Switch checked={f.defaultSwapFree} onCheckedChange={(v) => set("defaultSwapFree", v)} aria-label="Swap-free by default" />
            </label>
          </section>

          {!ACCOUNT_TYPES_LIVE && <Note tone="warn">Preview only: saving turns on once the backend for account types is ready.</Note>}
          {error && <ErrorNote message={error} />}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !ACCOUNT_TYPES_LIVE} title={ACCOUNT_TYPES_LIVE ? undefined : "Turns on once the backend is ready"}>
              {busy ? "Saving…" : editing ? "Save changes" : "Create account type"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
