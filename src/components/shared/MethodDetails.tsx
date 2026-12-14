import QRCode from "react-qr-code";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import type { PaymentMethod } from "@/api";
import { Badge, Facts, Mono } from "@/components/common/bits";

/** The UPI link a payer's app opens; used for the QR when no QR image was uploaded. */
export function upiLink(m: Pick<PaymentMethod, "upiId" | "payeeName">) {
  return `upi://pay?pa=${encodeURIComponent(m.upiId ?? "")}&pn=${encodeURIComponent(m.payeeName ?? "")}&cu=INR`;
}

/** Whether clients see it, and why not. */
export function MethodStatus({ m }: { m: PaymentMethod }) {
  if (m.adminOff) return <Badge status="REJECTED">Switched off by the admin</Badge>;
  if (m.deletedAt) return <Badge status="INACTIVE">Removed</Badge>;
  if (!m.active) return <Badge status="OFF">Off</Badge>;
  return <Badge status="ACTIVE">Live: clients see it</Badge>;
}

function copy(text: string) {
  navigator.clipboard?.writeText(text).then(
    () => toast.success("Copied"),
    () => toast.error("Couldn't copy"),
  );
}

/** What a client sees for one method: UPI ID with a QR, bank details, or a crypto wallet with its network. */
export function MethodDetails({ m, qr = true }: { m: PaymentMethod; qr?: boolean }) {
  if (m.kind === "UPI") {
    return (
      <div className="flex flex-wrap items-start gap-4">
        <Facts
          className="flex-1"
          rows={[
            ["UPI ID", m.upiId ? <Mono>{m.upiId}</Mono> : <span className="text-muted-foreground">QR code only</span>],
            ["Payee", m.payeeName ?? "—"],
            ...(m.note ? ([["Note", m.note]] as [string, string][]) : []),
          ]}
        />
        {qr && (m.qrImageUrl || m.upiId) && (
          <div className="rounded-lg border bg-white p-2" title={m.qrImageUrl ? "Uploaded QR code" : "QR made from the UPI ID"}>
            {m.qrImageUrl ? <img src={m.qrImageUrl} alt="UPI QR code" className="h-24 w-24 object-contain" /> : <QRCode value={upiLink(m)} size={96} />}
          </div>
        )}
      </div>
    );
  }
  if (m.kind === "BANK") {
    return (
      <Facts
        rows={[
          ["Account name", m.accountName ?? "—"],
          ["Account number", <Mono key="n">{m.accountNumber}</Mono>],
          ["IFSC", <Mono key="i">{m.ifsc}</Mono>],
          ["Bank", m.bankName ?? "—"],
          ...(m.note ? ([["Note", m.note]] as [string, string][]) : []),
        ]}
      />
    );
  }
  return (
    <div className="flex flex-wrap items-start gap-4">
      <div className="min-w-0 flex-1 space-y-2">
        <div className="text-[13px] font-semibold">
          Send {m.asset} on {m.network} only
        </div>
        <div className="flex items-start gap-2">
          <Mono className="rounded-md border bg-muted px-2 py-1">{m.walletAddress}</Mono>
          <button type="button" className="mt-0.5 rounded-md border p-1.5 hover:bg-muted" onClick={() => copy(m.walletAddress ?? "")} aria-label="Copy address">
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
        {m.note && <div className="text-[12px] text-muted-foreground">{m.note}</div>}
      </div>
      {qr && m.walletAddress && (
        <div className="rounded-lg border bg-white p-2">
          <QRCode value={m.walletAddress} size={96} />
        </div>
      )}
    </div>
  );
}
