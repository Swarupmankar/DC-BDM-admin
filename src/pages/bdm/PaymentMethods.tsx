import { useRef, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, QrCode, ShieldOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { errorMessage, useDeletePaymentMethodMutation, useEditPaymentMethodMutation, useMyPaymentMethodsQuery, useUploadQrMutation } from "@/api";
import type { PaymentMethod } from "@/api";
import { Card, Empty, ErrorNote, Loading, Note, PageHeader } from "@/components/common/bits";
import { ConfirmDialog } from "@/components/common/forms";
import { MethodDetails, MethodStatus } from "@/components/shared/MethodDetails";
import { PAY_KIND, timeAgo } from "@/lib/format";
import { MethodDialog } from "./parts/MethodDialog";
import { QR_FILE, checkFile, done } from "./parts/bits";

function MethodCard({ m, onEdit, onDelete }: { m: PaymentMethod; onEdit: () => void; onDelete: () => void }) {
  const [edit, editState] = useEditPaymentMethodMutation();
  const [uploadQr, qrState] = useUploadQrMutation();
  const file = useRef<HTMLInputElement>(null);
  const noUpiYet = m.kind === "UPI" && !m.upiId && !m.qrImageUrl;

  const toggle = async (on: boolean) => {
    try {
      await edit({ id: m.id, active: on }).unwrap();
      toast.success(on ? `${m.label} is on: clients see it now` : `${m.label} is off: clients don't see it`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <Card
      title={
        <span className="flex flex-wrap items-center gap-2">
          {m.label} <MethodStatus m={m} />
        </span>
      }
      description={`${PAY_KIND[m.kind]} · changed ${timeAgo(m.updatedAt)}`}
      actions={
        m.adminOff ? null : (
          <label className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
            {m.active ? "On" : "Off"}
            <Switch checked={m.active} disabled={editState.isLoading || (!m.active && noUpiYet)} onCheckedChange={toggle} aria-label={`Turn ${m.label} ${m.active ? "off" : "on"}`} />
          </label>
        )
      }
    >
      <div className="space-y-3 p-4 sm:p-5">
        {m.adminOff && (
          <Note tone="neg" icon={<ShieldOff className="mt-0.5 h-4 w-4 shrink-0" />}>
            <span className="font-semibold">Dream Capital switched this off{m.adminOffReason ? `: ${m.adminOffReason}` : "."}</span> Clients don't see it. Only the admin can turn it back on.
          </Note>
        )}
        {noUpiYet && <Note tone="warn">Add a UPI ID or a QR code before you turn this on.</Note>}
        <MethodDetails m={m} />
        <div className="flex flex-wrap gap-2 pt-1">
          <Button size="sm" variant="outline" onClick={onEdit}>
            <Pencil /> Edit
          </Button>
          {m.kind === "UPI" && (
            <>
              <input
                ref={file}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    await uploadQr({ id: m.id, image: checkFile(f, QR_FILE) }).unwrap();
                    toast.success("QR code updated: clients see it now");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : errorMessage(err));
                  }
                }}
              />
              <Button size="sm" variant="outline" disabled={qrState.isLoading} onClick={() => file.current?.click()}>
                <QrCode /> {qrState.isLoading ? "Uploading…" : m.qrImageUrl ? "Replace QR code" : "Upload QR code"}
              </Button>
            </>
          )}
          <Button size="sm" variant="outline" className="text-neg hover:text-neg" onClick={onDelete}>
            <Trash2 /> Delete
          </Button>
        </div>
      </div>
    </Card>
  );
}

export default function BdmPaymentMethods() {
  const q = useMyPaymentMethodsQuery();
  const [del] = useDeletePaymentMethodMutation();
  const [dialog, setDialog] = useState<{ method: PaymentMethod | null } | null>(null);
  const [deleting, setDeleting] = useState<PaymentMethod | null>(null);
  const methods = q.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payment methods"
        description="Where your clients send deposits: UPI, bank or crypto (USDT or USDC)."
        actions={
          <Button onClick={() => setDialog({ method: null })}>
            <Plus /> Add method
          </Button>
        }
      />
      <Note>A change is live at once: clients see it straight away. If Dream Capital switches a method off, only they can turn it back on.</Note>

      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorNote message={errorMessage(q.error)} />
      ) : methods.length === 0 ? (
        <Card>
          <Empty>No payment methods yet. Add one so clients can deposit.</Empty>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {methods.map((m) => (
            <MethodCard key={m.id} m={m} onEdit={() => setDialog({ method: m })} onDelete={() => setDeleting(m)} />
          ))}
        </div>
      )}


      {dialog && <MethodDialog key={dialog.method?.id ?? "new"} open method={dialog.method} onOpenChange={(o) => !o && setDialog(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setDeleting(null)}
          title={`Delete ${deleting.label}?`}
          description="Clients stop seeing it at once. It is kept on record, because requests point at it."
          confirmLabel="Delete"
          destructive
          onConfirm={() => del(deleting.id).unwrap().then(done(`${deleting.label} deleted`))}
        />
      )}
    </div>
  );
}
