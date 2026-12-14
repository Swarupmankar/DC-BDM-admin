import { useState } from "react";
import { Power, PowerOff } from "lucide-react";
import type { AdminPaymentMethod, AuditLine } from "@/api";
import { useAdminSwitchMethodMutation } from "@/api";
import { Badge, Empty } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { ConfirmDialog, TextDialog } from "@/components/common/forms";
import { MethodDetails, MethodStatus } from "@/components/shared/MethodDetails";
import { Button } from "@/components/ui/button";
import { bdmLabel, PAY_KIND, fmtDateTime } from "@/lib/format";

/** One BDM's methods as cards, each with the admin's switch. */
export function MethodCards({ methods }: { methods: AdminPaymentMethod[] }) {
  const [off, setOff] = useState<AdminPaymentMethod | null>(null);
  const [on, setOn] = useState<AdminPaymentMethod | null>(null);
  const [switchMethod] = useAdminSwitchMethodMutation();
  if (!methods.length) return <Empty>No payment methods. Clients of this BDM see none.</Empty>;
  return (
    <>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {methods.map((m) => (
          <div key={m.id} className="rounded-lg border bg-card p-4">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{m.label}</span>
                  <Badge status="CLOSED">{PAY_KIND[m.kind]}</Badge>
                  <MethodStatus m={m} />
                </div>
                <div className="mt-0.5 text-[11.5px] text-muted-foreground">
                  Updated {fmtDateTime(m.updatedAt)}
                </div>
              </div>
              {m.adminOff ? (
                <Button size="sm" variant="outline" onClick={() => setOn(m)}>
                  <Power /> Switch back on
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setOff(m)}>
                  <PowerOff /> Switch off
                </Button>
              )}
            </div>
            {m.adminOff && m.adminOffReason && <div className="mb-3 rounded-md border border-neg/30 bg-neg-soft px-2.5 py-1.5 text-[12.5px] text-neg">Switched off: {m.adminOffReason}</div>}
            <MethodDetails m={m} />
          </div>
        ))}
      </div>
      <TextDialog
        open={!!off}
        onOpenChange={(o) => !o && setOff(null)}
        title="Switch this method off?"
        description={off ? `${off.bdmName}'s clients stop seeing "${off.label}" at once. The BDM can't turn it back on; only you can.` : undefined}
        label="Reason (the BDM sees it)"
        placeholder="e.g. Wallet address under review"
        confirmLabel="Switch off"
        destructive
        multiline
        onSubmit={(reason) => switchMethod({ id: off!.id, off: true, reason }).unwrap().then(() => true)}
      />
      <ConfirmDialog
        open={!!on}
        onOpenChange={(o) => !o && setOn(null)}
        title="Switch this method back on?"
        description={on ? `"${on.label}" goes live for ${on.bdmName}'s clients again${on.active ? "" : " once the BDM turns it on"}.` : undefined}
        confirmLabel="Switch on"
        onConfirm={() => switchMethod({ id: on!.id, off: false }).unwrap().then(() => true)}
      />
    </>
  );
}

const ACTION: Record<string, string> = {
  PAYMENT_METHOD_CREATED: "Added",
  PAYMENT_METHOD_UPDATED: "Edited",
  PAYMENT_METHOD_REMOVED: "Removed",
  PAYMENT_METHOD_QR_SET: "QR uploaded",
  PAYMENT_METHOD_ADMIN_OFF: "Switched off by admin",
  PAYMENT_METHOD_ADMIN_ON: "Switched on by admin",
};
const OFF = new Set(["PAYMENT_METHOD_ADMIN_OFF", "PAYMENT_METHOD_REMOVED"]);
const ON = new Set(["PAYMENT_METHOD_CREATED", "PAYMENT_METHOD_ADMIN_ON"]);

export type MethodChange = AuditLine & { methodLabel: string; bdmName: string; bdmId: number };

/** Every method's change log in one list, newest first. */
export function methodChanges(methods: AdminPaymentMethod[] | undefined): MethodChange[] | undefined {
  return methods?.flatMap((m) => m.history.map((h) => ({ ...h, methodLabel: m.label, bdmName: m.bdmName, bdmId: m.bdmId }))).sort((a, b) => b.at.localeCompare(a.at));
}

/** A string field from an audit line's before/after, if present. */
const field = (o: Record<string, unknown> | null, k: string) => (typeof o?.[k] === "string" ? (o[k] as string) : null);

/** The log of every change to payment methods. */
export function MethodChanges({ rows, loading, showBdm = true }: { rows: MethodChange[] | undefined; loading?: boolean; showBdm?: boolean }) {
  return (
    <DataTable
      rows={rows}
      loading={loading}
      rowKey={(c) => c.id}
      empty="No changes yet."
      columns={[
        { key: "at", header: "When", cell: (c) => fmtDateTime(c.at) },
        ...(showBdm ? [{ key: "bdm", header: "BDM", cell: (c: MethodChange) => bdmLabel(c.bdmName, c.bdmId) }] : []),
        { key: "method", header: "Method", cell: (c) => c.methodLabel },
        { key: "action", header: "Change", cell: (c) => <Badge status={OFF.has(c.action) ? "OFF" : ON.has(c.action) ? "ACTIVE" : "INFO"}>{ACTION[c.action] ?? c.action}</Badge> },
        {
          key: "reason",
          header: "Reason",
          cell: (c) => <div className="max-w-[360px] whitespace-normal text-[12.5px] text-muted-foreground">{field(c.after, "reason") ?? field(c.after, "adminOffReason") ?? "—"}</div>,
        },
        { key: "by", header: "By", cell: (c) => (c.actorRole === "BROKER" ? "Admin" : c.actorRole === "BDM" ? "BDM" : "System") },
      ]}
    />
  );
}
