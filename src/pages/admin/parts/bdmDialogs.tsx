import { useEffect, useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Copy, RefreshCw, UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { Bdm, Decimal, SettleEvery, SettleEveryNext } from "@/api";
import { useAddCorrectionMutation, useAdminRecordTopupMutation, useBdmQuery, useBdmsQuery, useClientsQuery, useCreateBdmMutation, useDefaultShareQuery, useMoveClientsMutation, useRequestsQuery, useSetBdmActiveMutation, useSetSettleEveryMutation, useSetShareMutation, useUpdateBdmMutation } from "@/api";
import { WEEKLY_SETTLEMENT_LIVE } from "@/api/config";
import { ErrorNote, Money, Note } from "@/components/common/bits";
import { ConfirmDialog, Field, SimpleSelect, TextDialog, useRun } from "@/components/common/forms";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EVERY_TEXT, addMonths, everyRule, generatePassword, monthLabel, monthOf, passwordProblem, round2 } from "@/domain/money";
import { everyOf } from "@/lib/settle";
import { bdmLabel, fmtUsd } from "@/lib/format";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const USERNAME_RE = /^[A-Za-z0-9._-]{3,50}$/;

/** What the BDM list rows and the BDM page both carry. */
export type BdmLike = Bdm & { percent: Decimal; clientCount: number };

const PROOF_TYPES = ["image/png", "image/jpeg", "application/pdf"];
const PROOF_MAX = 5 * 1024 * 1024;

/**
 * Money Dream Capital already received from this BDM, recorded and confirmed
 * in one step. The only way to top up a deactivated BDM; it doesn't reactivate them.
 */
export function AdminTopupDialog({ bdm, open, onOpenChange }: { bdm: BdmLike; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [record] = useAdminRecordTopupMutation();
  const { busy, error, setError, run } = useRun();
  const [method, setMethod] = useState("BANK");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const fid = useId();
  const a = Number(amount);
  const proofProblem = proof && (!PROOF_TYPES.includes(proof.type) ? "PNG, JPG or PDF only." : proof.size > PROOF_MAX ? "5 MB at most." : null);
  const valid = a > 0 && !!reference.trim() && !proofProblem;
  const close = (o: boolean) => {
    if (!o) {
      setAmount("");
      setReference("");
      setProof(null);
      setError(null);
    }
    onOpenChange(o);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record a top-up for {bdm.name}</DialogTitle>
          <DialogDescription>
            Only for money Dream Capital has already received from {bdm.name} outside the app. It's confirmed at once and added to their platform money.
            {bdm.isActive ? "" : " It doesn't reactivate them: do that separately."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const out = await run(() => record({ id: bdm.id, amountUsd: round2(a), method, reference: reference.trim(), proof }).unwrap(), `${fmtUsd(round2(a))} added to ${bdm.name}'s platform money`);
            if (out) close(false);
          }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="How they paid">
              <SimpleSelect
                aria-label="How they paid"
                value={method}
                onChange={setMethod}
                options={[
                  { value: "BANK", label: "Bank" },
                  { value: "UPI", label: "UPI" },
                  { value: "CRYPTO", label: "Crypto" },
                ]}
              />
            </Field>
            <Field label="Amount (USD)" error={amount !== "" && !(a > 0) ? "Enter an amount above $0." : null} htmlFor={`${fid}-amt`}>
              <Input id={`${fid}-amt`} type="number" inputMode="decimal" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
            </Field>
          </div>
          <Field label="Reference" hint="UTR, transaction hash or bank reference. Unique per BDM." htmlFor={`${fid}-ref`}>
            <Input id={`${fid}-ref`} value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
          <Field label="Proof (optional)" hint="PNG, JPG or PDF, 5 MB at most." error={proofProblem || null} htmlFor={`${fid}-proof`}>
            <Input id={`${fid}-proof`} type="file" accept="image/png,image/jpeg,application/pdf" onChange={(e) => setProof(e.target.files?.[0] ?? null)} />
          </Field>
          {error && <ErrorNote message={error} />}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !valid}>
              {busy ? "Recording…" : "Record and confirm"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Add a BDM. The password is made here, sent once and shown once. */
export function AddBdmDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const defaultShare = useDefaultShareQuery();
  const [create] = useCreateBdmMutation();
  const navigate = useNavigate();
  const { busy, error, setError, run } = useRun();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [percent, setPercent] = useState("");
  const [pw, setPw] = useState("");
  const [mustChange, setMustChange] = useState(true);
  const [every, setEvery] = useState<SettleEvery>("MONTH");
  const [created, setCreated] = useState<{ id: number; name: string } | null>(null);
  const fid = useId();

  useEffect(() => {
    if (open && percent === "" && defaultShare.data) setPercent(String(defaultShare.data.percent));
  }, [open, defaultShare.data, percent]);

  const reset = () => {
    setName("");
    setUsername("");
    setEmail("");
    setPhone("");
    setPercent("");
    setPw("");
    setMustChange(true);
    setEvery("MONTH");
    setCreated(null);
    setError(null);
  };
  const close = (o: boolean) => {
    if (!o) reset();
    onOpenChange(o);
  };

  const pct = Number(percent);
  const problems = {
    name: name.trim() ? null : "Enter a name.",
    username: USERNAME_RE.test(username.trim()) ? null : "3 to 50 letters, numbers, dots, underscores, dashes.",
    email: EMAIL_RE.test(email.trim()) ? null : "Enter an email.",
    percent: percent !== "" && Number.isFinite(pct) && pct >= 0 && pct <= 100 ? null : "From 0 to 100.",
    pw: pw ? passwordProblem(pw) : "Make a password.",
  };
  const [touched, setTouched] = useState(false);
  const show = (k: keyof typeof problems) => (touched ? problems[k] : null);
  const ok = Object.values(problems).every((p) => !p);

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{created ? `${created.name} is added` : "Add a BDM"}</DialogTitle>
          <DialogDescription>{created ? "Give them their username and this password. It's shown once here and never kept." : "They sign in with the username and password. They start with $0 platform money."}</DialogDescription>
        </DialogHeader>
        {created ? (
          <div className="space-y-3">
            <Note tone="pos">Copy the password now: it won't be shown again.</Note>
            <div className="rounded-lg border bg-muted px-3 py-2 text-[13px]">
              Username <span className="font-mono font-semibold">{username.trim()}</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border bg-muted px-3 py-2">
              <code className="flex-1 font-mono text-[14px] [overflow-wrap:anywhere]">{pw}</code>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  navigator.clipboard?.writeText(pw).then(
                    () => toast.success("Copied"),
                    () => toast.error("Couldn't copy: select it instead"),
                  )
                }
              >
                <Copy /> Copy
              </Button>
            </div>
            {mustChange && <p className="text-[12.5px] text-muted-foreground">They must change it at first sign-in.</p>}
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => close(false)}>
                Done
              </Button>
              <Button
                onClick={() => {
                  const id = created.id;
                  close(false);
                  navigate(`/admin/bdms/${id}`);
                }}
              >
                Open their page
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setTouched(true);
              if (!ok) return;
              const out = await run(() => create({ name: name.trim(), username: username.trim(), email: email.trim(), phone: phone.trim() || undefined, password: pw, mustChange, percent: round2(pct), ...(WEEKLY_SETTLEMENT_LIVE ? { settleEvery: every } : {}) }).unwrap());
              if (out) setCreated({ id: out.id, name: name.trim() });
            }}
          >
            <Field label="Name" error={show("name")} htmlFor={`${fid}-name`}>
              <Input id={`${fid}-name`} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Username" error={show("username")} htmlFor={`${fid}-user`}>
                <Input id={`${fid}-user`} value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} autoComplete="off" />
              </Field>
              <Field label="Share %" hint="Their % of net revenue." error={show("percent")} htmlFor={`${fid}-pct`}>
                <Input id={`${fid}-pct`} type="number" inputMode="decimal" min={0} max={100} step="0.01" value={percent} onChange={(e) => setPercent(e.target.value)} />
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Email" error={show("email")} htmlFor={`${fid}-email`}>
                <Input id={`${fid}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Phone (optional)" htmlFor={`${fid}-phone`}>
                <Input id={`${fid}-phone`} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Field>
            </div>
            {WEEKLY_SETTLEMENT_LIVE && (
              <Field label="Settled" hint={everyRule(every)} htmlFor={`${fid}-every`}>
                <SimpleSelect
                  id={`${fid}-every`}
                  value={every}
                  onChange={(v) => setEvery(v as SettleEvery)}
                  options={[
                    { value: "MONTH", label: "Monthly" },
                    { value: "WEEK", label: "Weekly" },
                  ]}
                />
              </Field>
            )}
            <Field label="Password" hint="Use Make one. It's shown once after adding." error={show("pw")} htmlFor={`${fid}-pw`}>
              <div className="flex gap-2">
                <Input id={`${fid}-pw`} value={pw} readOnly placeholder="Press Make one" className="font-mono" />
                <Button type="button" variant="outline" onClick={() => setPw(generatePassword())}>
                  <RefreshCw /> Make one
                </Button>
              </div>
            </Field>
            <label className="flex items-center gap-2 text-[13px]">
              <Checkbox checked={mustChange} onCheckedChange={(v) => setMustChange(v === true)} />
              Must change it at first sign-in
            </label>
            {error && <ErrorNote message={error} />}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => close(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                <UserPlus /> {busy ? "Adding…" : "Add BDM"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Edit name, username, email, phone. */
export function EditBdmDialog({ bdm, open, onOpenChange }: { bdm: BdmLike; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [update] = useUpdateBdmMutation();
  const { busy, error, setError, run } = useRun();
  const fid = useId();
  const [f, setF] = useState({ name: bdm.name, username: bdm.username, email: bdm.email, phone: bdm.phone ?? "" });
  useEffect(() => {
    if (open) setF({ name: bdm.name, username: bdm.username, email: bdm.email, phone: bdm.phone ?? "" });
  }, [open, bdm]);
  const problem = !f.name.trim() ? "Enter a name." : !USERNAME_RE.test(f.username.trim()) ? "Username: 3 to 50 letters, numbers, dots, underscores, dashes." : !EMAIL_RE.test(f.email.trim()) ? "Enter an email." : null;
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setError(null);
        onOpenChange(o);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {bdm.name}</DialogTitle>
          <DialogDescription>Their profile. Share %, password and status are changed separately.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (problem) return setError(problem);
            const out = await run(() => update({ id: bdm.id, name: f.name.trim(), username: f.username.trim(), email: f.email.trim(), phone: f.phone.trim() || undefined }).unwrap().then(() => true), "Saved");
            if (out) onOpenChange(false);
          }}
        >
          <Field label="Name" htmlFor={`${fid}-name`}>
            <Input id={`${fid}-name`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Username" htmlFor={`${fid}-user`}>
            <Input id={`${fid}-user`} value={f.username} onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase() })} autoComplete="off" />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Email" htmlFor={`${fid}-email`}>
              <Input id={`${fid}-email`} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            </Field>
            <Field label="Phone (optional)" htmlFor={`${fid}-phone`}>
              <Input id={`${fid}-phone`} type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            </Field>
          </div>
          {error && <ErrorNote message={error} />}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Save a new share % that counts from next month. */
export function ShareDialog({ bdm, open, onOpenChange }: { bdm: BdmLike; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [setShare] = useSetShareMutation();
  const { busy, error, setError, run } = useRun();
  const [value, setValue] = useState("");
  const fid = useId();
  const next = addMonths(monthOf(Date.now()), 1);
  useEffect(() => {
    if (open) setValue(String(Number(bdm.percent)));
  }, [open, bdm]);
  const p = Number(value);
  const valid = value !== "" && Number.isFinite(p) && p >= 0 && p <= 100;
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setError(null);
        onOpenChange(o);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set {bdm.name}'s % from next month</DialogTitle>
          <DialogDescription>
            It counts from {monthLabel(next)}. This month stays at {Number(bdm.percent)}%: a month is always settled at the % in force on its first day.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const out = await run(() => setShare({ id: bdm.id, percent: round2(p) }).unwrap().then(() => true), `Saved: ${round2(p)}% from ${monthLabel(next)}`);
            if (out) onOpenChange(false);
          }}
        >
          <Field label={`Share % from ${monthLabel(next)}`} error={value !== "" && !valid ? "From 0 to 100." : null} htmlFor={fid}>
            <Input id={fid} type="number" inputMode="decimal" min={0} max={100} step="0.01" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
          </Field>
          {error && <ErrorNote message={error} />}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !valid}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Weekly settlement (preview): settle a BDM monthly or weekly. Like a new %,
 * the change counts from the 1st of next month, so no day is left out or
 * settled twice. Choosing the current schedule again cancels a waiting change.
 */
export function SettleEveryDialog({
  bdm,
  open,
  onOpenChange,
}: {
  bdm: BdmLike & { settleEvery?: SettleEvery; settleEveryNext?: SettleEveryNext | null };
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [save] = useSetSettleEveryMutation();
  const { busy, error, setError, run } = useRun();
  const now = everyOf(bdm);
  const waiting = bdm.settleEveryNext ?? null;
  const [pick, setPick] = useState<SettleEvery>(now);
  const next = addMonths(monthOf(Date.now()), 1);
  useEffect(() => {
    if (open) setPick(waiting?.every ?? now);
  }, [open, now, waiting?.every]);
  const unchanged = pick === (waiting?.every ?? now);
  const cancels = !!waiting && pick === now;
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setError(null);
        onOpenChange(o);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>How often is {bdm.name} settled?</DialogTitle>
          <DialogDescription>
            A change counts from {monthLabel(next)}. {monthLabel(monthOf(Date.now()))} stays {EVERY_TEXT[now].toLowerCase()}.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const done = cancels ? `Change cancelled: stays ${EVERY_TEXT[now].toLowerCase()}` : `Saved: ${EVERY_TEXT[pick].toLowerCase()} from ${monthLabel(next)}`;
            const out = await run(() => save({ id: bdm.id, every: pick }).unwrap().then(() => true), done);
            if (out) onOpenChange(false);
          }}
        >
          <div role="radiogroup" aria-label="Settled" className="space-y-2">
            {(["MONTH", "WEEK"] as const).map((e) => (
              <label key={e} className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-[13px] ${pick === e ? "border-primary bg-primary/5" : ""}`}>
                <input type="radio" name="every" className="mt-0.5 accent-primary" checked={pick === e} onChange={() => setPick(e)} />
                <span>
                  <span className="font-semibold">{EVERY_TEXT[e]}</span>
                  {e === now && <span className="text-muted-foreground"> (now)</span>}
                  <span className="mt-0.5 block text-muted-foreground">{everyRule(e)}</span>
                </span>
              </label>
            ))}
          </div>
          {pick === "WEEK" && now === "MONTH" && !cancels && (
            <Note tone="warn">A losing week is taken off platform money that Monday, even if the month ends in profit. Each part of a split week settles at its own month's %.</Note>
          )}
          {cancels && <Note>This cancels the change to {EVERY_TEXT[waiting!.every].toLowerCase()} from {monthLabel(waiting!.fromMonth)}.</Note>}
          {error && <ErrorNote message={error} />}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || unchanged}>
              {busy ? "Saving…" : cancels ? "Cancel the change" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Deactivate (reason required) or reactivate a BDM. */
export function ActiveDialog({ bdm, open, onOpenChange }: { bdm: BdmLike | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [setActive] = useSetBdmActiveMutation();
  if (!bdm) return null;
  if (bdm.isActive)
    return (
      <TextDialog
        open={open}
        onOpenChange={onOpenChange}
        title={`Deactivate ${bdm.name}?`}
        description="They can't sign in. Their clients keep trading, but deposits and withdrawals are closed until you reactivate them. Their platform money stays as it is."
        label="Reason (they see it)"
        placeholder="e.g. Below zero for 7 days"
        confirmLabel="Deactivate"
        destructive
        multiline
        onSubmit={(reason) => setActive({ id: bdm.id, active: false, reason }).unwrap().then(() => true)}
      />
    );
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Reactivate ${bdm.name}?`}
      description={`They can sign in and act again, and their clients' deposits and withdrawals open again.${Number(bdm.balance) < 0 ? ` They're still below zero (${fmtUsd(bdm.balance)}): they get a fresh 7 days from today to top up.` : ""}`}
      confirmLabel="Reactivate"
      onConfirm={() => setActive({ id: bdm.id, active: true }).unwrap().then(() => true)}
    />
  );
}

/**
 * The main admin's last resort for a deactivated BDM who won't come back:
 * their clients (IBs included), IB rates, waiting requests and open trades go
 * to an active BDM. Each client's balance is recorded at that moment, so both
 * BDMs' checks still balance. Asks for a reason, then for a confirmation.
 */
export function MoveClientsDialog({ bdm, open, onOpenChange }: { bdm: BdmLike; open: boolean; onOpenChange: (o: boolean) => void }) {
  const bdms = useBdmsQuery(undefined, { skip: !open });
  const clients = useClientsQuery({ bdmId: bdm.id }, { skip: !open });
  const waiting = useRequestsQuery({ bdmId: bdm.id, status: "PENDING" }, { skip: !open });
  const [move] = useMoveClientsMutation();
  const { busy, error, setError, run } = useRun();
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [step, setStep] = useState<"pick" | "confirm">("pick");
  const fid = useId();
  const targets = (bdms.data ?? []).filter((b) => b.isActive && b.id !== bdm.id);
  const target = targets.find((b) => String(b.id) === to);
  const close = (o: boolean) => {
    if (!o) {
      setError(null);
      setTo("");
      setReason("");
      setStep("pick");
    }
    onOpenChange(o);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{step === "pick" ? `Move ${bdm.name}'s clients to another BDM` : `Move them to ${target?.name}?`}</DialogTitle>
          <DialogDescription>
            {bdm.clientCount} clients (IBs included), with their IB rates, waiting requests and open trades. Platform money and past records stay with {bdm.name}.
          </DialogDescription>
        </DialogHeader>
        {step === "pick" ? (
          <>
            <Note tone="warn">
              <span className="font-semibold">Last resort.</span> Reactivating {bdm.name} is the first option. Move their clients only if {bdm.name} won't be working with Dream Capital again: there's no undo.
            </Note>
            <Field label="Move to">
              <SimpleSelect aria-label="Move to" value={to} onChange={setTo} placeholder="Pick an active BDM" options={targets.map((b) => ({ value: String(b.id), label: `${bdmLabel(b.name, b.id)} (${b.clientCount} clients)` }))} />
            </Field>
            <Field label="Reason (kept with the move)" htmlFor={`${fid}-reason`}>
              <Textarea id={`${fid}-reason`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why the clients are being moved" />
            </Field>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => close(false)}>
                Cancel
              </Button>
              <Button disabled={!target || !reason.trim()} onClick={() => setStep("confirm")}>
                Review the move
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <ul className="list-disc space-y-1.5 pl-5 text-[13.5px]">
              <li>
                {plural(clients.data?.total ?? bdm.clientCount, "client")} go to {target?.name}, with {plural(waiting.data?.total ?? 0, "waiting request")} for {target?.name} to decide.
              </li>
              <li>
                Their balances are recorded as they are at the move: "balances moved out" in {bdm.name}'s check and "balances moved in" in {target?.name}'s.
              </li>
              <li>Commission already paid stays where it is; trades that close from now on count for {target?.name}.</li>
            </ul>
            <p className="rounded-lg border bg-muted px-3 py-2 text-[12.5px] text-muted-foreground [overflow-wrap:anywhere]">Reason: {reason.trim()}</p>
            {error && <ErrorNote message={error} />}
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setStep("pick")} disabled={busy}>
                Back
              </Button>
              <Button
                variant="destructive"
                disabled={busy || !target}
                onClick={async () => {
                  const out = await run(() => move({ id: bdm.id, toBdmId: Number(to), reason: reason.trim() }).unwrap());
                  if (out) {
                    toast.success(`Moved ${plural(out.moved, "client")} (${fmtUsd(out.balanceUsd)} in balances) to ${target!.name}`);
                    close(false);
                  }
                }}
              >
                {busy ? "Moving…" : `Move ${plural(clients.data?.total ?? bdm.clientCount, "client")}`}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export type MoneyMode = "GIVE" | "SET" | "REMOVE";

const MODE_WORDS: Record<MoneyMode, { title: string; button: string; busy: string; done: string }> = {
  GIVE: { title: "Give money to", button: "Give money", busy: "Giving…", done: "Money given" },
  SET: { title: "Set the balance of", button: "Set balance", busy: "Setting…", done: "Balance set" },
  REMOVE: { title: "Remove money from", button: "Remove money", busy: "Removing…", done: "Money removed" },
};

/**
 * The admin gives, sets or removes a BDM's platform money, with a reason.
 * Every change is an admin correction on the backend, so it lands in the
 * BDM's ledger (with the reason and "by Admin") and in the audit log.
 * "Set" sends the difference from the balance read just now, plus that balance,
 * so the backend refuses it (409) if the balance moved in between.
 */
export function AdminMoneyDialog({ bdm, mode: initial, open, onOpenChange }: { bdm: BdmLike; mode: MoneyMode; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [add] = useAddCorrectionMutation();
  // Read the balance fresh when the dialog opens, so "set" works from the real figure.
  const fresh = useBdmQuery(bdm.id, { skip: !open, refetchOnMountOrArgChange: true });
  const { busy, error, setError, run } = useRun();
  const [mode, setMode] = useState<MoneyMode>(initial);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const fid = useId();

  useEffect(() => {
    if (open) setMode(initial);
  }, [open, initial]);

  const now = round2(Number(fresh.data?.balance ?? bdm.balance));
  const a = Number(amount);
  const typed = amount.trim() !== "" && Number.isFinite(a);
  const amountError = !typed ? null : mode === "SET" ? (a < 0 ? "Enter $0 or more." : null) : a > 0 ? null : "Enter an amount above $0.";
  // What actually moves: for "set", the difference from now.
  const delta = !typed || amountError ? 0 : mode === "GIVE" ? round2(a) : mode === "REMOVE" ? -round2(a) : round2(a - now);
  const after = round2(now + delta);
  const ready = typed && !amountError && delta !== 0 && !!reason.trim() && !fresh.isFetching;
  const words = MODE_WORDS[mode];

  const close = (o: boolean) => {
    if (!o) {
      setError(null);
      setAmount("");
      setReason("");
    }
    onOpenChange(o);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {words.title} {bdm.name}
          </DialogTitle>
          <DialogDescription>Changes their platform money at once. It's recorded in their ledger and the audit log with your reason, and {bdm.name} sees it in their own ledger.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!ready) return;
            const why = reason.trim();
            const note = mode === "SET" ? `Set balance to ${fmtUsd(after)} (was ${fmtUsd(now)}): ${why}` : why;
            const out = await run(() => add({ id: bdm.id, direction: delta > 0 ? "CREDIT" : "DEBIT", amountUsd: Math.abs(delta), reason: note, ...(mode === "SET" && { expectedBalanceUsd: now }) }).unwrap(), words.done);
            if (out) close(false);
            // Balance moved meanwhile (409 BALANCE_CHANGED): show the real figure so the admin can retry.
            else fresh.refetch();
          }}
        >
          <Field label="What to do">
            <SimpleSelect
              aria-label="What to do"
              value={mode}
              onChange={(v) => {
                setMode(v as MoneyMode);
                setAmount("");
              }}
              options={[
                { value: "GIVE", label: "Give money (add to the balance)" },
                { value: "SET", label: "Set the balance to an amount" },
                { value: "REMOVE", label: "Remove money (take off the balance)" },
              ]}
            />
          </Field>
          <Field label={mode === "SET" ? "New balance (USD)" : "Amount (USD)"} error={amountError} htmlFor={`${fid}-amt`}>
            <Input id={`${fid}-amt`} type="number" inputMode="decimal" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </Field>
          <Field label="Reason (required)" htmlFor={`${fid}-why`}>
            <Textarea
              id={`${fid}-why`}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={mode === "GIVE" ? "e.g. Advance agreed with Dream Capital for December" : mode === "SET" ? "e.g. Opening balance agreed on 15 Dec" : "e.g. Top-up of 3 Dec was entered $100 too high"}
            />
          </Field>
          <div className="rounded-lg border bg-muted/50 px-3 py-2 text-[13px]">
            {fresh.isFetching ? (
              "Reading the balance…"
            ) : (
              <>
                Now <Money value={now} className="font-semibold" /> → after <Money value={after} className={after < 0 ? "font-semibold text-neg" : "font-semibold"} />
                {delta !== 0 && (
                  <span className={delta > 0 ? "text-pos" : "text-neg"}>
                    {" "}
                    ({delta > 0 ? "+" : "−"}
                    {fmtUsd(Math.abs(delta))})
                  </span>
                )}
              </>
            )}
          </div>
          {mode === "SET" && typed && !amountError && delta === 0 && !fresh.isFetching && <Note>The balance is already {fmtUsd(now)}.</Note>}
          {after < 0 && now >= 0 && <Note tone="warn">This takes {bdm.name} below zero: their approvals stop and they get 7 days to top up.</Note>}
          {error && <ErrorNote message={error} />}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" variant={delta < 0 ? "destructive" : "default"} disabled={busy || !ready}>
              {busy ? words.busy : words.button}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
