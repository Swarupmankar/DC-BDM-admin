import type { ReactNode } from "react";
import { useBdmsQuery } from "@/api";
import { SimpleSelect } from "@/components/common/forms";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { bdmLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

export const ALL = "all";

/** "All BDMs" or one BDM, as a string for the select ("all" or the id). */
export function BdmSelect({ value, onChange, className, allLabel = "All BDMs" }: { value: string; onChange: (v: string) => void; className?: string; allLabel?: string }) {
  const bdms = useBdmsQuery();
  return (
    <SimpleSelect
      aria-label="BDM"
      className={className}
      value={value}
      onChange={onChange}
      options={[{ value: ALL, label: allLabel }, ...(bdms.data ?? []).map((b) => ({ value: String(b.id), label: `${bdmLabel(b.name, b.id)}${b.isActive ? "" : " (deactivated)"}` }))]}
    />
  );
}

/** A row of filters that wraps on phones. */
export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mb-4 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-end", className)}>{children}</div>;
}

export function FilterItem({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1 sm:min-w-[170px]", className)}>
      <Label className="text-[11.5px] font-semibold text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

export function DateInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return <Input type="date" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="h-10 bg-card" />;
}

/** The select value as a number id, or undefined for "all". */
export const idOrUndefined = (v: string) => (v === ALL || v === "" ? undefined : Number(v));

/** A BDM's name from the (cached) BDM list, for rows that only carry `bdmId`. */
export function useBdmName() {
  const bdms = useBdmsQuery();
  return (id: number) => bdmLabel(bdms.data?.find((b) => b.id === id)?.name, id);
}
