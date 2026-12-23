import { useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAddClientMutation, useCreditMutation, useMetaQuery, useMyClientsQuery, useMyIbsQuery, useOpenAccountMutation, useSetReferrerMutation } from "@/api";
import type { ClientRow } from "@/api";
import { errorMessage } from "@/api/errors";
import { ErrorNote, Money, Note } from "@/components/common/bits";
import { Field, SimpleSelect, useRun } from "@/components/common/forms";
import { generatePassword, passwordProblem, round2 } from "@/domain/money";
import { fullName } from "@/lib/format";
import { ReferrerPicker, referrerFromKey, referrerKey } from "./bits";

// shortcut: the referrer pickers list the first 200 clients (the API's page cap); add a search picker if a BDM has more.
const PICKER_CLIENTS = { limit: 200 };

function Footer({ busy, label, onCancel, disabled }: { busy: boolean; label: string; onCancel: () => void; disabled?: boolean }) {
  return (
    <DialogFooter className="gap-2">
      <Button type="button" variant="outline" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" disabled={busy || disabled}>
        {busy ? "Working…" : label}
      </Button>
    </DialogFooter>
  );
}

/** Add a client: the BDM adds every client, sets their password and picks who referred them. No referral links, no KYC. */
export function AddClientDialog({ open, onOpenChange, onAdded }: { open: boolean; onOpenChange: (o: boolean) => void; onAdded?: (id: number) => void }) {
  const ibs = useMyIbsQuery(undefined, { skip: !open });
  const clients = useMyClientsQuery(PICKER_CLIENTS, { skip: !open });
  const [add] = useAddClientMutation();
  const { busy, error, run, setError } = useRun();
  const blank = () => ({ firstName: "", lastName: "", email: "", phone: "", code: "+91", country: "India", password: generatePassword(), referrer: "BDM" });
  const [f, setF] = useState(blank);
  const close = () => {
    setF(blank());
    setError(null);
    onOpenChange(false);
  };
  const phone = f.phone.replace(/\D/g, "");
  const phoneOk = /^[0-9]{6,15}$/.test(phone);
  const pwProblem = passwordProblem(f.password);
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add a client</DialogTitle>
          <DialogDescription>They sign in to the portal with this password and must change it first. Copy it now: it isn't shown again.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await run(
              () =>
                add({
                  firstName: f.firstName.trim(),
                  lastName: f.lastName.trim(),
                  email: f.email.trim(),
                  phoneNumber: phone,
                  phoneCountryCode: f.code.trim() || undefined,
                  country: f.country.trim() || undefined,
                  password: f.password,
                  mustChange: true,
                  referrer: referrerFromKey(f.referrer),
                }).unwrap(),
              `${f.firstName} added`,
            );
            if (res) {
              onAdded?.(res.id);
              close();
            }
          }}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="nc-first">
              <Input id="nc-first" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} autoFocus />
            </Field>
            <Field label="Last name" htmlFor="nc-last">
              <Input id="nc-last" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
            </Field>
          </div>
          <Field label="Email" htmlFor="nc-email">
            <Input id="nc-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
          <div className="grid grid-cols-[90px_1fr] gap-4">
            <Field label="Code" htmlFor="nc-code">
              <Input id="nc-code" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
            </Field>
            <Field label="Phone" htmlFor="nc-phone" error={f.phone && !phoneOk ? "6 to 15 digits." : null}>
              <Input id="nc-phone" type="tel" inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="9876543210" />
            </Field>
          </div>
          <Field label="Country" htmlFor="nc-country">
            <Input id="nc-country" value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} />
          </Field>
          <Field label="Portal password" htmlFor="nc-pw" error={pwProblem}>
            <div className="flex gap-2">
              <Input id="nc-pw" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className="font-mono" spellCheck={false} autoComplete="off" />
              <Button type="button" variant="outline" onClick={() => setF({ ...f, password: generatePassword() })} aria-label="Make a new password">
                <RefreshCw />
              </Button>
            </div>
          </Field>
          <Field label="Who referred them" htmlFor="nc-ref" hint="You, one of your IBs, or one of your clients.">
            <ReferrerPicker id="nc-ref" value={f.referrer} onChange={(v) => setF({ ...f, referrer: v })} ibs={ibs.data ?? []} clients={clients.data?.results ?? []} />
          </Field>
          {error && <ErrorNote message={error} />}
          <Footer busy={busy} label="Add client" onCancel={close} disabled={!f.firstName.trim() || !f.lastName.trim() || !f.email.trim() || !phoneOk || !!pwProblem} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Open a real or demo trading account. Leverage comes from the account type. Demo accounts never touch platform money or revenue. */
export function OpenAccountDialog({ client, onOpenChange }: { client: ClientRow | null; onOpenChange: (o: boolean) => void }) {
  // Refetch on open: the main admin may have changed the account types since they were cached.
  const meta = useMetaQuery(undefined, { skip: !client, refetchOnMountOrArgChange: true });
  const [openAccount] = useOpenAccountMutation();
  const { busy, error, run, setError } = useRun();
  const [picked, setPicked] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState(generatePassword);
  // Set once the account is open: its type, and the accounts the client had before it.
  const [opened, setOpened] = useState<{ typeName: string; before: number[] } | null>(null);
  const close = () => {
    if (busy) return; // The result, with the password, is still to come.
    setPicked(null);
    setNickname("");
    setPassword(generatePassword());
    setOpened(null);
    setError(null);
    onOpenChange(false);
  };
  const types = meta.data?.accountTypes ?? [];
  const type = picked ?? (types[0] ? String(types[0].id) : "");
  const chosen = types.find((t) => String(t.id) === type);
  const pwProblem = passwordProblem(password);
  // The client list reloads after opening; the new account is the newest one that wasn't there before.
  const account = opened ? client?.tradingAccounts.filter((a) => !opened.before.includes(a.id)).sort((a, b) => b.id - a.id)[0] : undefined;
  const message = opened ? `Your trading account is ready.\nAccount type: ${opened.typeName}\nLogin ID: ${account?.tradingUsername ?? "loading…"}\nPassword: ${password}` : "";
  return (
    <Dialog open={!!client} onOpenChange={(o) => !o && close()}>
      {/* Once open, a stray click outside must not lose the password: it can't be shown again. */}
      <DialogContent onInteractOutside={(e) => opened && e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{opened ? "Trading account opened" : `Open a trading account for ${client ? fullName(client) : ""}`}</DialogTitle>
          <DialogDescription>{opened ? `Send these details to ${client ? fullName(client) : "the client"}. Copy them now: the password isn't shown again.` : "The account shows in their portal and the web terminal straight away."}</DialogDescription>
        </DialogHeader>
        {opened ? (
          <div className="space-y-4">
            <pre className="whitespace-pre-wrap rounded-lg border bg-muted px-3 py-2.5 font-mono text-[13px] [overflow-wrap:anywhere]">{message}</pre>
            {!account && <Note>Getting the login ID. If it doesn't appear, copy the password above and find the login in the client's account list.</Note>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={close}>
                Done
              </Button>
              <Button
                type="button"
                disabled={!account}
                onClick={() => {
                  navigator.clipboard?.writeText(message).then(
                    () => toast.success("Copied"),
                    () => toast.error("Couldn't copy: select it instead"),
                  );
                }}
              >
                <Copy /> Copy details
              </Button>
            </DialogFooter>
          </div>
        ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!client || !chosen) return;
            const next = { typeName: `${chosen.name}${chosen.accountType === "DEMO" ? " (demo)" : " (real)"}`, before: client.tradingAccounts.map((a) => a.id) };
            const res = await run(() => openAccount({ userId: client.id, accountTypeId: Number(type), nickname: nickname.trim() || undefined, tradingPassword: password }).unwrap().then(() => true), "Account opened");
            if (res) setOpened(next);
          }}
        >
          <Field label="Account type" hint={chosen ? `Leverage 1:${chosen.leverage}, set by the account type.` : undefined}>
            <SimpleSelect value={type} onChange={setPicked} aria-label="Account type" options={types.map((t) => ({ value: String(t.id), label: `${t.name}${t.accountType === "DEMO" ? " (demo)" : " (real)"}` }))} />
          </Field>
          <Field label="Nickname (optional)" htmlFor="oa-nick">
            <Input id="oa-nick" value={nickname} onChange={(e) => setNickname(e.target.value)} />
          </Field>
          <Field label="Trading password" htmlFor="oa-pw" error={pwProblem} hint="Keep this one or type your own. You can copy it with the login ID after the account opens.">
            <div className="flex gap-2">
              <Input id="oa-pw" value={password} onChange={(e) => setPassword(e.target.value)} className="font-mono" spellCheck={false} autoComplete="off" />
              <Button type="button" variant="outline" onClick={() => setPassword(generatePassword())} aria-label="Make a new trading password">
                <RefreshCw />
              </Button>
            </div>
          </Field>
          {chosen?.accountType === "DEMO" && <Note>A demo account has practice money only. It never touches your platform money or revenue.</Note>}
          {meta.isError && <ErrorNote message={`Couldn't load the account types: ${errorMessage(meta.error)}`} />}
          {meta.isSuccess && types.length === 0 && <Note tone="warn">There are no account types yet. The main admin adds them on the Account types page.</Note>}
          {error && <ErrorNote message={error} />}
          <Footer busy={busy} label="Open account" onCancel={close} disabled={!chosen || !!pwProblem} />
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Credit a client without a request: a payment reference is required. */
export function CreditDialog({ client, left, onOpenChange }: { client: ClientRow | null; left: number; onOpenChange: (o: boolean) => void }) {
  const [credit] = useCreditMutation();
  const { busy, error, run, setError } = useRun();
  const blank = { target: "WALLET", amount: "", reference: "", note: "" };
  const [f, setF] = useState(blank);
  const close = () => {
    setF(blank);
    setError(null);
    onOpenChange(false);
  };
  const real = (client?.tradingAccounts ?? []).filter((a) => a.accountType === "REAL" && a.accountStatus === "ACTIVE");
  const amount = round2(Number(f.amount) || 0);
  return (
    <Dialog open={!!client} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Credit {client ? fullName(client) : ""} directly</DialogTitle>
          <DialogDescription>No request needed. The amount comes off your platform money, and the client sees "Added by your BDM".</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!client) return;
            const common = { userId: client.id, amountUsd: amount, reference: f.reference.trim(), note: f.note.trim() || undefined };
            const body = f.target === "WALLET" ? { ...common, target: "WALLET" as const } : { ...common, target: "TRADING" as const, tradingAccountId: Number(f.target) };
            const res = await run(() => credit(body).unwrap(), `Credited ${fullName(client)}`);
            if (res) close();
          }}
        >
          <Field label="Where">
            <SimpleSelect
              value={f.target}
              onChange={(v) => setF({ ...f, target: v })}
              aria-label="Where to credit"
              options={[{ value: "WALLET", label: "Wallet" }, ...real.map((a) => ({ value: String(a.id), label: `Trading account ${a.tradingUsername}` }))]}
            />
          </Field>
          <Field label="Amount (USD)" htmlFor="cr-amount" hint={amount > 0 ? <span>Platform money: <Money value={left} /> → <Money value={round2(left - amount)} /></span> : <span>You have <Money value={left} /> left.</span>}>
            <Input id="cr-amount" type="number" inputMode="decimal" min="0" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          </Field>
          <Field label="Payment reference" htmlFor="cr-ref" hint="The UTR or transaction hash of what the client paid you.">
            <Input id="cr-ref" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
          </Field>
          <Field label="Note (optional)" htmlFor="cr-note">
            <Textarea id="cr-note" rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. Paid ₹16,800 by UPI on a call" />
          </Field>
          {error && <ErrorNote message={error} />}
          <Footer busy={busy} label="Credit" onCancel={close} disabled={!(amount > 0) || !f.reference.trim()} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Move a client to another referrer of this BDM's. Commission already paid stays with the old referrer. */
export function ReferrerDialog({ client, onOpenChange }: { client: ClientRow | null; onOpenChange: (o: boolean) => void }) {
  const ibs = useMyIbsQuery(undefined, { skip: !client });
  const clients = useMyClientsQuery(PICKER_CLIENTS, { skip: !client });
  const [setReferrer] = useSetReferrerMutation();
  const { busy, error, run, setError } = useRun();
  const [value, setValue] = useState<string | null>(null);
  const close = () => {
    setValue(null);
    setError(null);
    onOpenChange(false);
  };
  const current = client?.referrer ? referrerKey(client.referrer) : "BDM";
  const v = value ?? current;
  return (
    <Dialog open={!!client} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move {client ? fullName(client) : ""} to another referrer</DialogTitle>
          <DialogDescription>Commission already paid stays with the old referrer; trades that close after the move pay the new one.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!client) return;
            const res = await run(() => setReferrer({ userId: client.id, referrer: referrerFromKey(v) }).unwrap().then(() => true), "Referrer changed");
            if (res) close();
          }}
        >
          <Field label="New referrer">
            <ReferrerPicker value={v} onChange={setValue} ibs={ibs.data ?? []} clients={clients.data?.results ?? []} excludeId={client?.id} />
          </Field>
          {error && <ErrorNote message={error} />}
          <Footer busy={busy} label="Move" onCancel={close} disabled={v === current} />
        </form>
      </DialogContent>
    </Dialog>
  );
}
