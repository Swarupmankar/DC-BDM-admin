import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAddPaymentMethodMutation, useEditPaymentMethodMutation, useUploadQrMutation } from "@/api";
import type { CryptoAsset, CryptoNetwork, PaymentMethod, PaymentMethodBody, PayoutKind } from "@/api";
import { ErrorNote, Note } from "@/components/common/bits";
import { Field, SimpleSelect, useRun } from "@/components/common/forms";
import { ACCOUNT_NUMBER_RE, IFSC_RE, UPI_RE, walletProblem } from "@/domain/money";
import { PAY_KIND } from "@/lib/format";
import { QR_FILE, checkFile } from "./bits";

type Form = {
  kind: PayoutKind;
  label: string;
  upiId: string;
  payeeName: string;
  accountName: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  asset: CryptoAsset;
  network: CryptoNetwork;
  walletAddress: string;
  note: string;
};

const fromMethod = (m: PaymentMethod | null): Form => ({
  kind: m?.kind ?? "UPI",
  label: m?.label ?? "",
  upiId: m?.upiId ?? "",
  payeeName: m?.payeeName ?? "",
  accountName: m?.accountName ?? "",
  accountNumber: m?.accountNumber ?? "",
  ifsc: m?.ifsc ?? "",
  bankName: m?.bankName ?? "",
  asset: m?.asset ?? "USDT",
  network: m?.network ?? "TRC20",
  walletAddress: m?.walletAddress ?? "",
  note: m?.note ?? "",
});

/** Field problems, checked before anything is sent. The server checks the same again. */
function problems(f: Form, hasQr: boolean): Partial<Record<keyof Form, string>> {
  const p: Partial<Record<keyof Form, string>> = {};
  if (f.kind === "UPI") {
    const id = f.upiId.trim().toLowerCase();
    if (id && !UPI_RE.test(id)) p.upiId = "Enter a UPI ID like name@bank.";
    if (!id && !hasQr) p.upiId = "Enter a UPI ID or add a QR code.";
  }
  if (f.kind === "BANK") {
    if (!f.accountName.trim()) p.accountName = "Enter the account name.";
    if (!ACCOUNT_NUMBER_RE.test(f.accountNumber.replace(/\s+/g, ""))) p.accountNumber = "The account number is 6 to 20 digits.";
    if (!IFSC_RE.test(f.ifsc.trim().toUpperCase())) p.ifsc = "An IFSC is 11 characters, like HDFC0001234.";
  }
  if (f.kind === "CRYPTO") {
    const bad = walletProblem(f.network, f.walletAddress.replace(/\s+/g, ""));
    if (bad) p.walletAddress = bad;
  }
  return p;
}

function bodyOf(f: Form): PaymentMethodBody {
  // The API needs a label; fall back to the kind's name.
  const base = { label: f.label.trim() || PAY_KIND[f.kind], note: f.note.trim() || undefined };
  if (f.kind === "UPI") return { ...base, kind: "UPI", upiId: f.upiId.trim().toLowerCase() || undefined, payeeName: f.payeeName.trim() || undefined };
  if (f.kind === "BANK") return { ...base, kind: "BANK", accountName: f.accountName.trim(), accountNumber: f.accountNumber.replace(/\s+/g, ""), ifsc: f.ifsc.trim().toUpperCase(), bankName: f.bankName.trim() || undefined };
  return { ...base, kind: "CRYPTO", asset: f.asset, network: f.network, walletAddress: f.walletAddress.replace(/\s+/g, "") };
}

/** Add a payment method (method = null) or edit one. The kind can't change once added. */
export function MethodDialog({ open, method, onOpenChange }: { open: boolean; method: PaymentMethod | null; onOpenChange: (o: boolean) => void }) {
  const [add] = useAddPaymentMethodMutation();
  const [edit] = useEditPaymentMethodMutation();
  const [uploadQr] = useUploadQrMutation();
  const { busy, error, run, setError } = useRun();
  const [f, setF] = useState<Form>(() => fromMethod(method));
  const [qr, setQr] = useState<File | null>(null);
  const [live, setLive] = useState(true);
  const [tried, setTried] = useState(false);
  const isEdit = !!method;
  const hasQr = !!qr || !!method?.qrImageUrl;
  const p = problems(f, hasQr);
  const shown = tried ? p : {};
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF({ ...f, [k]: v });

  const close = () => {
    setError(null);
    setTried(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit ${method.label}` : "Add a payment method"}</DialogTitle>
          <DialogDescription>Clients see this when they deposit. A change is live at once.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setTried(true);
            if (Object.keys(p).length) return;
            const ok = await run(async () => {
              const body = bodyOf(f);
              if (isEdit) {
                const { kind: _k, ...rest } = body;
                await edit({ id: method.id, ...rest }).unwrap();
                if (qr) await uploadQr({ id: method.id, image: qr }).unwrap();
                return true;
              }
              const res = await add({ ...body, active: live }).unwrap();
              if (qr) {
                await uploadQr({ id: res.id, image: qr }).unwrap();
                // A UPI method with only a QR is added switched off until the QR is in.
                if (live && body.kind === "UPI" && !body.upiId) await edit({ id: res.id, active: true }).unwrap();
              }
              return true;
            }, isEdit ? "Saved: clients see the change now" : live ? "Added: clients see it now" : "Added, switched off");
            if (ok) close();
          }}
        >
          {!isEdit && (
            <Field label="Kind">
              <SimpleSelect
                aria-label="Kind"
                value={f.kind}
                onChange={(v) => {
                  setTried(false);
                  set("kind", v as PayoutKind);
                }}
                options={[
                  { value: "UPI", label: "UPI" },
                  { value: "BANK", label: "Bank account" },
                  { value: "CRYPTO", label: "Crypto (USDT or USDC)" },
                ]}
              />
            </Field>
          )}
          <Field label="Name clients see" htmlFor="pm-label" hint="Optional, e.g. “HDFC savings”.">
            <Input id="pm-label" value={f.label} onChange={(e) => set("label", e.target.value)} />
          </Field>

          {f.kind === "UPI" && (
            <>
              <Field label="UPI ID" htmlFor="pm-upi" error={shown.upiId} hint="Or leave it empty and add a QR code.">
                <Input id="pm-upi" value={f.upiId} onChange={(e) => set("upiId", e.target.value)} placeholder="name@bank" autoCapitalize="none" />
              </Field>
              <Field label="Payee name" htmlFor="pm-payee">
                <Input id="pm-payee" value={f.payeeName} onChange={(e) => set("payeeName", e.target.value)} />
              </Field>
              <Field label={isEdit && method.qrImageUrl ? "Replace QR code" : "QR code"} htmlFor="pm-qr" hint="PNG or JPG, up to 1 MB. Without one, clients see a QR made from the UPI ID.">
                <Input
                  id="pm-qr"
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return setQr(null);
                    try {
                      setQr(checkFile(file, QR_FILE));
                      setError(null);
                    } catch (err) {
                      setQr(null);
                      e.target.value = "";
                      setError((err as Error).message);
                    }
                  }}
                />
              </Field>
            </>
          )}

          {f.kind === "BANK" && (
            <>
              <Field label="Account name" htmlFor="pm-an" error={shown.accountName}>
                <Input id="pm-an" value={f.accountName} onChange={(e) => set("accountName", e.target.value)} />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Account number" htmlFor="pm-num" error={shown.accountNumber}>
                  <Input id="pm-num" inputMode="numeric" value={f.accountNumber} onChange={(e) => set("accountNumber", e.target.value)} />
                </Field>
                <Field label="IFSC" htmlFor="pm-ifsc" error={shown.ifsc}>
                  <Input id="pm-ifsc" value={f.ifsc} onChange={(e) => set("ifsc", e.target.value.toUpperCase())} placeholder="HDFC0001234" autoCapitalize="characters" />
                </Field>
              </div>
              <Field label="Bank" htmlFor="pm-bank">
                <Input id="pm-bank" value={f.bankName} onChange={(e) => set("bankName", e.target.value)} placeholder="e.g. HDFC Bank" />
              </Field>
            </>
          )}

          {f.kind === "CRYPTO" && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Coin">
                  <SimpleSelect aria-label="Coin" value={f.asset} onChange={(v) => set("asset", v as CryptoAsset)} options={[{ value: "USDT", label: "USDT" }, { value: "USDC", label: "USDC" }]} />
                </Field>
                <Field label="Network">
                  <SimpleSelect
                    aria-label="Network"
                    value={f.network}
                    onChange={(v) => set("network", v as CryptoNetwork)}
                    options={[
                      { value: "TRC20", label: "TRC20 (Tron)" },
                      { value: "ERC20", label: "ERC20 (Ethereum)" },
                      { value: "BEP20", label: "BEP20 (BNB Chain)" },
                    ]}
                  />
                </Field>
              </div>
              <Field label="Wallet address" htmlFor="pm-wallet" error={shown.walletAddress}>
                <Input id="pm-wallet" className="font-mono" value={f.walletAddress} onChange={(e) => set("walletAddress", e.target.value)} autoCapitalize="none" spellCheck={false} />
              </Field>
              <Note tone="warn">Check the address and network twice. Money sent on the wrong network is lost.</Note>
            </>
          )}

          <Field label="Note for clients" htmlFor="pm-note" hint="Optional, e.g. “Add your name in the remarks”.">
            <Textarea id="pm-note" rows={2} value={f.note} onChange={(e) => set("note", e.target.value)} />
          </Field>

          {!isEdit && (
            <label className="flex items-center gap-2 text-[13px]">
              <Checkbox checked={live} onCheckedChange={(v) => setLive(v === true)} />
              Turn it on now, so clients see it
            </label>
          )}

          {error && <ErrorNote message={error} />}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : isEdit ? "Save" : "Add method"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
