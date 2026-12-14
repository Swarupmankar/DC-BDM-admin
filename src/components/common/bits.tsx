import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtUsd } from "@/lib/format";

/** A title, a line on what the page is for, and the page's main actions. */
export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className="text-[22px] font-bold leading-tight sm:text-[26px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-3xl text-[13.5px] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A dollar amount, green when up and red when down if `tone` is set. */
export function Money({ value: raw, sign, tone, className, short }: { value: number | string | null | undefined; sign?: boolean; tone?: boolean; className?: string; short?: boolean }) {
  if (raw === null || raw === undefined || raw === "") return <span className="text-muted-foreground">—</span>;
  // The API sends money as decimal strings; Number() is for display only.
  const value = Number(raw);
  return (
    <span className={cn("num whitespace-nowrap", tone && value > 0 && "text-pos", tone && value < 0 && "text-neg", className)}>
      {fmtUsd(value, { sign, short })}
    </span>
  );
}

/** Marks a top-up the main admin recorded for the BDM (decision 50). */
export function RecordedByAdmin() {
  return <span className="inline-block whitespace-nowrap rounded-md border bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">Recorded by admin</span>;
}

export function Card({ children, className, title, actions, description }: { children: ReactNode; className?: string; title?: ReactNode; actions?: ReactNode; description?: ReactNode }) {
  return (
    <section className={cn("rounded-[10px] border bg-card", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b px-4 py-3 sm:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-[12.5px] text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/** A number tile. */
export function Stat({ label, value, hint, tone = "default", className, onClick }: { label: ReactNode; value: ReactNode; hint?: ReactNode; tone?: "default" | "pos" | "neg" | "warn" | "brand"; className?: string; onClick?: () => void }) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      onClick={onClick}
      className={cn(
        "flex flex-col rounded-[10px] border bg-card p-4 text-left",
        onClick && "transition-colors hover:border-primary/50 hover:bg-muted/40",
        tone === "warn" && "border-warn/40 bg-warn-soft",
        tone === "neg" && "border-neg/40 bg-neg-soft",
        className,
      )}
    >
      <span className="eyebrow">{label}</span>
      <span className={cn("num mt-2 text-[24px] font-bold leading-none tracking-tight", tone === "pos" && "text-pos", tone === "neg" && "text-neg", tone === "warn" && "text-warn", tone === "brand" && "text-brand-text")}>{value}</span>
      {hint && <span className="mt-2 text-[12px] text-muted-foreground">{hint}</span>}
    </Comp>
  );
}

const BADGE: Record<string, string> = {
  PENDING: "bg-warn-soft text-warn border-warn/30",
  LATE: "bg-neg-soft text-neg border-neg/30",
  APPROVED: "bg-pos-soft text-pos border-pos/30",
  CONFIRMED: "bg-pos-soft text-pos border-pos/30",
  PAID: "bg-pos-soft text-pos border-pos/30",
  DONE: "bg-pos-soft text-pos border-pos/30",
  REJECTED: "bg-neg-soft text-neg border-neg/30",
  FAILED: "bg-neg-soft text-neg border-neg/30",
  OPEN: "bg-accent text-accent-foreground border-primary/30",
  CLOSED: "bg-muted text-muted-foreground border-border",
  CANCELLED: "bg-muted text-muted-foreground border-border",
  ACTIVE: "bg-pos-soft text-pos border-pos/30",
  INACTIVE: "bg-neg-soft text-neg border-neg/30",
  OFF: "bg-muted text-muted-foreground border-border",
  INFO: "bg-accent text-accent-foreground border-primary/30",
};

const BADGE_TEXT: Record<string, string> = { PENDING: "Waiting", LATE: "Late", APPROVED: "Approved", CONFIRMED: "Confirmed", PAID: "Paid", DONE: "Settled", REJECTED: "Rejected", FAILED: "Failed", OPEN: "Open", CLOSED: "Closed", CANCELLED: "Cancelled", ACTIVE: "Active", INACTIVE: "Deactivated", OFF: "Off" };

/** A status chip. `status` is an API status (PENDING, APPROVED…) or a word for `tone`. */
export function Badge({ status, children, className }: { status: string; children?: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-semibold", BADGE[status] ?? BADGE.CLOSED, className)}>{children ?? BADGE_TEXT[status] ?? status}</span>;
}

export function Loading({ label = "Loading…", className }: { label?: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-2 py-12 text-[13px] text-muted-foreground", className)}>
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </div>
  );
}

export function ErrorNote({ message, className }: { message: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start gap-2 rounded-lg border border-neg/30 bg-neg-soft px-3 py-2.5 text-[13px] text-neg", className)}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{message}</div>
    </div>
  );
}

export function Note({ children, tone = "info", className, icon }: { children: ReactNode; tone?: "info" | "warn" | "neg" | "pos"; className?: string; icon?: ReactNode }) {
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-[13px]",
        tone === "info" && "border-primary/25 bg-accent/60 text-foreground",
        tone === "warn" && "border-warn/40 bg-warn-soft text-warn",
        tone === "neg" && "border-neg/30 bg-neg-soft text-neg",
        tone === "pos" && "border-pos/30 bg-pos-soft text-pos",
        className,
      )}
    >
      {icon}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Empty({ children = "Nothing here yet.", className }: { children?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 py-10 text-center text-[13px] text-muted-foreground", className)}>
      <Inbox className="h-5 w-5 opacity-60" />
      <div>{children}</div>
    </div>
  );
}

/** Label/value rows for a details panel. */
export function Facts({ rows, className }: { rows: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-[minmax(110px,auto)_1fr] gap-x-4 gap-y-2 text-[13px]", className)}>
      {rows.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Monospace text that wraps (references, hashes, addresses). */
export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("font-mono text-[12px] [overflow-wrap:anywhere]", className)}>{children}</span>;
}
