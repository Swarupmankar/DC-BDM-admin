import { useMemo, useState } from "react";
import type { AuditLine, BdmListItem } from "@/api";
import { errorMessage, useAuditQuery, useBdmsQuery } from "@/api";
import { Badge, Card, ErrorNote, PageHeader } from "@/components/common/bits";
import { DataTable, Pager } from "@/components/common/DataTable";
import { SimpleSelect } from "@/components/common/forms";
import { Input } from "@/components/ui/input";
import { fmtDateTime } from "@/lib/format";
import { ALL, DateInput, FilterBar, FilterItem } from "./parts/filters";

/** Short words the API sends in codes that read better in capitals. */
const ACRONYMS: Record<string, string> = { qr: "QR", upi: "UPI", fx: "FX", ib: "IB", ibs: "IBs", bdm: "BDM", bdms: "BDMs", ifsc: "IFSC", url: "URL", id: "ID", usdt: "USDT" };

/** "PAYMENT_METHOD_QR_SET" → "Payment method QR set"; "qrImageUrl" → "QR image URL". */
function words(code: string) {
  const parts = code
    .replace(/([a-z])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((w) => ACRONYMS[w] ?? w);
  const s = parts.join(" ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Green for things added or approved, red for things removed or refused, blue otherwise. */
function tone(action: string) {
  if (/(CREATED|APPROVED|CONFIRMED|ACTIVATED|PAID|ADDED)$/.test(action)) return "ACTIVE";
  if (/(DELETED|REJECTED|DEACTIVATED|REMOVED|FAILED|OFF)$/.test(action)) return "INACTIVE";
  return "INFO";
}

/** "BDM_PAYMENT_METHOD" → "Payment method": the BDM part is already in the Who column. */
const objectName = (t: string) => words(t.replace(/^BDM_/, ""));

const empty = (v: unknown) => v === undefined || v === null || v === "";
const same = (x: unknown, y: unknown) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
/** Fields the Object column or the row already says. */
const NOISE = new Set(["id", "createdAt", "updatedAt", "bdmId", "brokerId"]);

function Value({ v }: { v: unknown }) {
  if (empty(v)) return <span className="text-muted-foreground">—</span>;
  if (typeof v === "boolean") return <>{v ? "Yes" : "No"}</>;
  if (typeof v === "string" && /^https?:\/\//.test(v))
    return (
      <a href={v} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">
        View file ↗
      </a>
    );
  return <>{typeof v === "object" ? JSON.stringify(v) : String(v)}</>;
}

/** Only the fields that changed; on create or delete, only the fields that hold a value. */
function Change({ a }: { a: AuditLine }) {
  const before = a.before ?? {};
  const after = a.after ?? {};
  const both = Boolean(a.before && a.after);
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((k) => !NOISE.has(k) && (both ? !same(before[k], after[k]) : !empty(before[k]) || !empty(after[k])))
    .sort();
  if (!keys.length) return <span className="text-[12px] text-muted-foreground">No field changed</span>;
  return (
    <dl className="grid max-w-[460px] grid-cols-[auto_1fr] gap-x-4 gap-y-1 whitespace-normal rounded-md border border-border bg-muted/30 px-3 py-2 text-[12px] [overflow-wrap:anywhere]">
      {keys.map((k) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{words(k)}</dt>
          <dd className="font-medium">
            {both && (
              <>
                <span className="text-neg line-through decoration-1 opacity-80">
                  <Value v={before[k]} />
                </span>
                <span className="mx-1.5 text-muted-foreground">→</span>
                <span className="text-pos">
                  <Value v={after[k]} />
                </span>
              </>
            )}
            {!both && <Value v={a.after ? after[k] : before[k]} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function When({ at }: { at: string }) {
  const [date, time] = fmtDateTime(at).split(", ");
  return (
    <div className="leading-tight">
      <div className="font-medium">{date}</div>
      <div className="text-[11.5px] text-muted-foreground">{time}</div>
    </div>
  );
}

function Who({ a, bdms }: { a: AuditLine; bdms: Map<number, BdmListItem> }) {
  let name = "System";
  let sub = "Automatic";
  if (a.actorRole === "BROKER") {
    name = "Main admin";
    sub = "Admin";
  } else if (a.actorRole === "BDM") {
    const b = a.actorId !== null ? bdms.get(a.actorId) : undefined;
    name = b?.name ?? `BDM #${a.actorId ?? "?"}`;
    sub = b ? `@${b.username} · BDM #${b.id}` : "BDM";
  }
  return (
    <div className="leading-tight">
      <div className="font-medium">{name}</div>
      <div className="text-[11.5px] text-muted-foreground">{sub}</div>
    </div>
  );
}

/** Every change made by the main admin, BDMs and the system. Read only. */
export default function AdminAudit() {
  const [role, setRole] = useState(ALL);
  const [action, setAction] = useState("");
  const [objectType, setObjectType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const f = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const q = useAuditQuery({
    actorRole: role === ALL ? undefined : (role as AuditLine["actorRole"]),
    action: action.trim().toUpperCase() || undefined,
    objectType: objectType.trim().toUpperCase() || undefined,
    from: from || undefined,
    to: to || undefined,
    page,
    limit: 50,
  });
  const bdmList = useBdmsQuery().data;
  const bdms = useMemo(() => new Map((bdmList ?? []).map((b) => [b.id, b])), [bdmList]);
  return (
    <>
      <PageHeader title="Audit log" description="Every change, newest first: who did it, to what, and what changed. Nobody can edit it." />
      <FilterBar>
        <FilterItem label="Who">
          <SimpleSelect
            aria-label="Who"
            value={role}
            onChange={f(setRole)}
            options={[
              { value: ALL, label: "Everyone" },
              { value: "BROKER", label: "Main admin" },
              { value: "BDM", label: "BDMs" },
              { value: "SYSTEM", label: "System" },
            ]}
          />
        </FilterItem>
        <FilterItem label="Action">
          <Input value={action} onChange={(e) => f(setAction)(e.target.value)} placeholder="e.g. DEPOSIT_APPROVED" className="h-10 bg-card" />
        </FilterItem>
        <FilterItem label="Object">
          <Input value={objectType} onChange={(e) => f(setObjectType)(e.target.value)} placeholder="e.g. CLIENT_REQUEST" className="h-10 bg-card" />
        </FilterItem>
        <FilterItem label="From">
          <DateInput label="From" value={from} onChange={f(setFrom)} />
        </FilterItem>
        <FilterItem label="To">
          <DateInput label="To" value={to} onChange={f(setTo)} />
        </FilterItem>
      </FilterBar>
      <Card>
        {q.error ? (
          <ErrorNote message={errorMessage(q.error)} className="m-4" />
        ) : (
          <DataTable
            rows={q.data?.results}
            loading={q.isFetching && !q.data}
            rowKey={(a) => a.id}
            empty="Nothing matches."
            columns={[
              { key: "at", header: "When", cell: (a) => <When at={a.at} /> },
              { key: "who", header: "Who", cell: (a) => <Who a={a} bdms={bdms} /> },
              { key: "action", header: "Action", cell: (a) => <Badge status={tone(a.action)}>{words(a.action)}</Badge> },
              {
                key: "object",
                header: "Object",
                cell: (a) => (
                  <div className="leading-tight">
                    <div className="font-medium">{objectName(a.objectType)}</div>
                    <div className="text-[11.5px] text-muted-foreground">
                      #{a.objectId}
                      {a.objectType === "BDM" && bdms.get(Number(a.objectId)) && ` · ${bdms.get(Number(a.objectId))!.name}`}
                    </div>
                  </div>
                ),
              },
              { key: "change", header: "Change", hideOnMobile: true, cell: (a) => <Change a={a} /> },
            ]}
          />
        )}
        {q.data && <Pager page={q.data.page} limit={q.data.limit} total={q.data.total} onPage={setPage} />}
      </Card>
    </>
  );
}
