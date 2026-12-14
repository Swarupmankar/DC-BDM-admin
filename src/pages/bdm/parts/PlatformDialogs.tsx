import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAskMoneyBackMutation, useMyMoneyBackQuery, useRecordTopupMutation } from "@/api";
import type { CryptoAsset, CryptoNetwork, PayoutDetails, PayoutKind, TopupCurrency } from "@/api";
import { ErrorNote, Money } from "@/components/common/bits";
import { Field, SimpleSelect, useRun } from "@/components/common/forms";
import { ACCOUNT_NUMBER_RE, IFSC_RE, UPI_RE, round2, walletProblem } from "@/domain/money";
import { fmtUsd } from "@/lib/format";
import { PROOF_FILE, checkFile } from "./bits";

const HOW: { value: PayoutKind; label: string }[] = [
  { value: "UPI", label: "UPI" },
  { value: "BANK", label: "Bank transfer" },
  { value: "CRYPTO", label: "Crypto (USDT or USDC)" },
];
const CURRENCIES: TopupCurrency[] = ["USD", "INR", "USDT", "USDC"];

/** The BDM records a top-up they paid to Dream Capital; it counts only once the admin confirms it. Multipart. */
export function TopupDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [record] = useRecordTopupMutation();
  const { busy, error, run, setError } = useRun();
  const [method, setMethod] = useState<PayoutKind>("UPI");
  const [currency, setCurrency] = useState<TopupCurrency>("INR");
  const [amountUsd, setAmountUsd] = useState("");
  const [amountLocal, setAmountLocal] = useState("");
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const close = () => {
    setAmountUsd("");
    setAmountLocal("");
    setReference("");
    setProof(null);
    setError(null);
    onOpenChange(false);
  };
  const usd = round2(Number(amountUsd) || 0);
  const local = Number(amountLocal) || 0;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record a top-up</DialogTitle>
          <DialogDescription>Pay Dream Capital first, then record it here. It's added to your platform money once Dream Capital confirms the money arrived.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const body = { amountUsd: usd, amountLocal: currency !== "USD" && local > 0 ? local : undefined, currency, method, reference: reference.trim(), proof };
            const res = await run(() => record(body).unwrap(), "Top-up recorded: waiting for Dream Capital to confirm");
            if (res) close();
          }}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="How you paid">
              <SimpleSelect aria-label="How you paid" value={method} onChange={(v) => setMethod(v as PayoutKind)} options={HOW} />
            </Field>
            <Field label="Paid in">
              <SimpleSelect aria-label="Paid in" value={currency} onChange={(v) => setCurrency(v as TopupCurrency)} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Amount (USD)" htmlFor="tu-usd" hint="What's added to your platform money once confirmed.">
              <Input id="tu-usd" type="number" inputMode="decimal" min="0" step="0.01" value={amountUsd} onChange={(e) => setAmountUsd(e.target.value)} />
            </Field>
            {currency !== "USD" && (
              <Field label={`Amount paid (${currency}, optional)`} htmlFor="tu-local">
                <Input id="tu-local" type="number" inputMode="decimal" min="0" step="0.01" value={amountLocal} onChange={(e) => setAmountLocal(e.target.value)} />
              </Field>
            )}
          </div>
          <Field label={method === "CRYPTO" ? "Transaction hash" : "UTR / payment reference"} htmlFor="tu-ref">
            <Input id="tu-ref" value={reference} onChange={(e) => setReference(e.target.value)} className="font-mono" spellCheck={false} />
          </Field>
          <Field label="Proof (optional)" htmlFor="tu-proof" hint="PNG, JPG or PDF, up to 5 MB.">
            <Input
              id="tu-proof"
              type="file"
              accept="image/png,image/jpeg,application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return setProof(null);
                try {
                  setProof(checkFile(file, PROOF_FILE));
                  setError(null);
                } catch (err) {
                  setProof(null);
                  e.target.value = "";
                  setError((err as Error).message);
                }
              }}
            />
          </Field>
          {error && <ErrorNote message={error} />}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !(usd > 0) || !reference.trim()}>
              {busy ? "Saving…" : "Record top-up"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Payout details per kind (§10), checked as the server checks them. */
export function payoutDetailsFrom(kind: PayoutKind, f: Record<string, string>): { details?: PayoutDetails; problem?: string } {
  const v = (k: string) => (f[k] ?? "").trim();
  if (kind === "UPI") {
    if (!UPI_RE.test(v("upiId").toLowerCase())) return { problem: "Enter a UPI ID like name@bank." };
    return { details: { upiId: v("upiId"), ...(v("payeeName") && { payeeName: v("payeeName") }) } };
  }
  if (kind === "BANK") {
    const ifsc = v("ifsc").toUpperCase();
    if (!v("accountName")) return { problem: "Enter the account name." };
    if (!ACCOUNT_NUMBER_RE.test(v("accountNumber"))) return { problem: "The account number is 6 to 20 digits." };
    if (!IFSC_RE.test(ifsc)) return { problem: "Enter an IFSC like HDFC0001234." };
    return { details: { accountName: v("accountName"), accountNumber: v("accountNumber"), ifsc, ...(v("bankName") && { bankName: v("bankName") }) } };
  }
  const network = (v("network") || "TRC20") as CryptoNetwork;
  const walletAddress = v("walletAddress").replace(/\s+/g, "");
  const problem = walletProblem(network, walletAddress);
  if (problem) return { problem };
  return { details: { asset: (v("asset") || "USDT") as CryptoAsset, network, walletAddress } };
}

/** The fields for one payout kind. */
export function PayoutFields({ kind, value, onChange, idPrefix }: { kind: PayoutKind; value: Record<string, string>; onChange: (v: Record<string, string>) => void; idPrefix: string }) {
  const input = (key: string, label: string, mono = false) => (
    <Field label={label} htmlFor={`${idPrefix}-${key}`}>
      <Input id={`${idPrefix}-${key}`} value={value[key] ?? ""} onChange={(e) => onChange({ ...value, [key]: e.target.value })} className={mono ? "font-mono" : undefined} spellCheck={false} />
    </Field>
  );
  if (kind === "UPI")
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {input("upiId", "UPI ID", true)}
        {input("payeeName", "Name (optional)")}
      </div>
    );
  if (kind === "BANK")
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {input("accountName", "Account name")}
        {input("accountNumber", "Account number", true)}
        {input("ifsc", "IFSC", true)}
        {input("bankName", "Bank (optional)")}
      </div>
    );
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Coin">
          <SimpleSelect aria-label="Coin" value={value.asset ?? "USDT"} onChange={(a) => onChange({ ...value, asset: a })} options={[{ value: "USDT", label: "USDT" }, { value: "USDC", label: "USDC" }]} />
        </Field>
        <Field label="Network">
          <SimpleSelect aria-label="Network" value={value.network ?? "TRC20"} onChange={(n) => onChange({ ...value, network: n })} options={["TRC20", "ERC20", "BEP20"].map((n) => ({ value: n, label: n }))} />
        </Field>
      </div>
      {input("walletAddress", "Wallet address", true)}
    </div>
  );
}

/**
 * Ask Dream Capital to pay back some platform money. It comes off only when they
 * mark it paid, so a new request can't be more than what's left minus the requests already waiting.
 */
export function MoneyBackDialog({ open, onOpenChange, left }: { open: boolean; onOpenChange: (o: boolean) => void; left: number }) {
  const [ask] = useAskMoneyBackMutation();
  const mine = useMyMoneyBackQuery({ status: "PENDING" }, { skip: !open });
  const waiting = round2((mine.data ?? []).reduce((n, m) => n + Number(m.amountUsd), 0));
  const available = Math.max(round2(left - waiting), 0);
  const { busy, error, run, setError } = useRun();
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<PayoutKind>("BANK");
  const [fields, setFields] = useState<Record<string, string>>({});
  const close = () => {
    setAmount("");
    setFields({});
    setError(null);
    onOpenChange(false);
  };
  const usd = Number(amount) || 0;
  const over = usd > available;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ask for money back</DialogTitle>
          <DialogDescription>Dream Capital pays you, then marks it paid. Only then does it come off your platform money.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const { details, problem } = payoutDetailsFrom(kind, fields);
            if (!details) return setError(problem ?? "Check the payout details.");
            const res = await run(() => ask({ amountUsd: round2(usd), payoutKind: kind, payoutDetails: details }).unwrap(), "Asked for money back");
            if (res) close();
          }}
        >
          <Field
            label="Amount (USD)"
            htmlFor="mb-amount"
            error={over ? `You can ask for up to ${fmtUsd(available)}.` : null}
            hint={
              !over ? (
                waiting > 0 ? (
                  <span>
                    You have <Money value={left} /> left and already asked for <Money value={waiting} />, so you can ask for up to <Money value={available} />.
                  </span>
                ) : (
                  <span>
                    You have <Money value={left} /> left.
                  </span>
                )
              ) : undefined
            }
          >
            <Input id="mb-amount" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Pay me by">
            <SimpleSelect
              aria-label="Pay me by"
              value={kind}
              onChange={(v) => {
                setKind(v as PayoutKind);
                setFields({});
              }}
              options={HOW}
            />
          </Field>
          <PayoutFields kind={kind} value={fields} onChange={setFields} idPrefix="mb" />
          {error && <ErrorNote message={error} />}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !(usd > 0) || over}>
              {busy ? "Sending…" : "Ask for money back"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
