import { cloneElement, isValidElement, useId, useState, type ReactElement, type ReactNode } from "react";
import { toast } from "sonner";
import { Copy, KeyRound, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/api/errors";
import { generatePassword, passwordProblem } from "@/domain/money";
import { fmtShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ErrorNote, Note } from "./bits";

export function Field({ label, hint, error, children, className, htmlFor }: { label: ReactNode; hint?: ReactNode; error?: string | null; children: ReactNode; className?: string; htmlFor?: string }) {
  // Point the label at the one control inside, giving it an id when it has none.
  const autoId = useId();
  const child = isValidElement(children) ? (children as ReactElement<{ id?: string }>) : null;
  const id = htmlFor ?? child?.props.id ?? (child ? autoId : undefined);
  const control = child && !htmlFor && !child.props.id ? cloneElement(child, { id }) : children;
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-[12.5px] font-semibold">
        {label}
      </Label>
      {control}
      {hint && !error && <p className="text-[12px] text-muted-foreground">{hint}</p>}
      {error && <p className="text-[12px] text-neg">{error}</p>}
    </div>
  );
}

export interface Option {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

export function SimpleSelect({ value, onChange, options, placeholder, className, id, "aria-label": ariaLabel }: { value: string; onChange: (v: string) => void; options: Option[]; placeholder?: string; className?: string; id?: string; "aria-label"?: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} aria-label={ariaLabel} className={cn("h-10 bg-card", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Runs an API call, shows a toast when it works, and keeps the error message
 * to show inside the form when it doesn't.
 */
export function useRun() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run<T>(fn: () => Promise<T>, success?: string): Promise<T | undefined> {
    setBusy(true);
    setError(null);
    try {
      const out = await fn();
      if (success) toast.success(success);
      return out;
    } catch (e) {
      setError(errorMessage(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}

/**
 * A dialog that asks for one piece of text (a reason, a payment reference)
 * before an action. `onSubmit` throws to show the server's message.
 */
export function TextDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  placeholder,
  confirmLabel,
  destructive,
  multiline,
  required = true,
  children,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: ReactNode;
  label: string;
  placeholder?: string;
  confirmLabel: string;
  destructive?: boolean;
  multiline?: boolean;
  required?: boolean;
  children?: ReactNode;
  onSubmit: (text: string) => Promise<unknown>;
}) {
  const [text, setText] = useState("");
  const { busy, error, run, setError } = useRun();
  const close = (o: boolean) => {
    if (!o) {
      setText("");
      setError(null);
    }
    onOpenChange(o);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(async () => (await onSubmit(text.trim()), true));
            if (ok) close(false);
          }}
        >
          <Field label={label}>
            {multiline ? <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} rows={3} autoFocus /> : <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} autoFocus />}
          </Field>
          {error && <ErrorNote message={error} />}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={busy || (required && !text.trim())}>
              {busy ? "Working…" : confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive,
  children,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  children?: ReactNode;
  onConfirm: () => Promise<unknown>;
}) {
  const { busy, error, run, setError } = useRun();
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
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
        {error && <ErrorNote message={error} />}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={busy}
            onClick={async () => {
              const ok = await run(async () => (await onConfirm(), true));
              if (ok) onOpenChange(false);
            }}
          >
            {busy ? "Working…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Sets someone's password, or (with `own`) the signed-in user's. The password
 * is made in this browser (or typed), sent once, and never kept: only when it
 * was set is stored.
 */
export function PasswordDialog({
  open,
  onOpenChange,
  who,
  own = false,
  allowMustChange = !own,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** Whose password it is; not needed with `own`. */
  who?: string;
  own?: boolean;
  allowMustChange?: boolean;
  /** currentPassword is only for `own`: apart from the body, because the set-password endpoints refuse it. */
  onSubmit: (body: { password: string; mustChange: boolean }, currentPassword: string) => Promise<unknown>;
}) {
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  const [mustChange, setMustChange] = useState(true);
  const [done, setDone] = useState(false);
  const { busy, error, run, setError } = useRun();
  const problem = pw ? passwordProblem(pw) : null;
  const close = (o: boolean) => {
    if (!o) {
      setCurrent("");
      setPw("");
      setDone(false);
      setError(null);
    }
    onOpenChange(o);
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{own ? "Change your password" : `Set ${who}'s password`}</DialogTitle>
          <DialogDescription>
            At least 8 characters with an upper-case letter, a lower-case letter, a number and a special character. {own ? "Use it the next time you sign in. It's shown once here and never kept." : "It's shown once here and never kept: give it to them now."}
          </DialogDescription>
        </DialogHeader>
        {done ? (
          <div className="space-y-3">
            <Note tone="pos">{own ? "Password changed. Keep it somewhere safe: it won't be shown again." : "Password set. Copy it now: it won't be shown again."}</Note>
            <div className="flex items-center gap-2 rounded-lg border bg-muted px-3 py-2">
              <code className="flex-1 font-mono text-[14px] [overflow-wrap:anywhere]">{pw}</code>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard?.writeText(pw).then(
                    () => toast.success("Copied"),
                    () => toast.error("Couldn't copy: select it instead"),
                  );
                }}
              >
                <Copy /> Copy
              </Button>
            </div>
            <DialogFooter>
              <Button onClick={() => close(false)}>Done</Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await run(async () => (await onSubmit({ password: pw, mustChange: allowMustChange && mustChange }, current), true));
              if (ok) {
                setCurrent("");
                setDone(true);
              }
            }}
          >
            {own && (
              <Field label="Current password">
                <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
              </Field>
            )}
            <Field label="New password" error={problem}>
              <div className="flex gap-2">
                <Input value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" className="font-mono" placeholder="Make one or type one" />
                <Button type="button" variant="outline" onClick={() => setPw(generatePassword())} title="Make a password">
                  <RefreshCw /> Make one
                </Button>
              </div>
            </Field>
            {allowMustChange && (
              <label className="flex items-center gap-2 text-[13px]">
                <Checkbox checked={mustChange} onCheckedChange={(v) => setMustChange(v === true)} />
                Must change it at first sign-in
              </label>
            )}
            {error && <ErrorNote message={error} />}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => close(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy || !pw || !!problem || (own && !current)}>
                <KeyRound /> {busy ? "Saving…" : own ? "Change password" : "Set password"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** A small "Password set 3 Dec · must change" line. */
export function LoginLine({ login }: { login: { passwordSetAt: string | null; setBy: string | null; mustChange: boolean } }) {
  if (!login.passwordSetAt) return <span className="text-muted-foreground">No password yet</span>;
  return (
    <span>
      Set {fmtShortDate(login.passwordSetAt)}
      {login.setBy ? ` by ${login.setBy}` : ""}
      {login.mustChange && <span className="text-warn"> · must change</span>}
    </span>
  );
}
