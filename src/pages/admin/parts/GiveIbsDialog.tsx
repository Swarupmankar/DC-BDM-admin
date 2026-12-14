import { useEffect, useMemo, useState } from "react";
import type { BdmLike } from "./bdmDialogs";
import { useClientsQuery, useIbsQuery, useSetBdmIbsMutation } from "@/api";
import { ErrorNote, Loading } from "@/components/common/bits";
import { useRun } from "@/components/common/forms";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { fullName } from "@/lib/format";
import { useBdmName } from "./filters";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * Sets which people are this BDM's IBs (PUT the whole list). Ticked: IB of
 * this BDM. An IB that already belongs to another BDM is refused by the
 * server (409), and the message shows here.
 */
export function GiveIbsDialog({ bdm, open, onOpenChange }: { bdm: BdmLike; open: boolean; onOpenChange: (o: boolean) => void }) {
  // shortcut: lists the first 200 clients (the API maximum per page); add search if a BDM has more.
  const clients = useClientsQuery({ bdmId: bdm.id, limit: 200 }, { skip: !open });
  const allIbs = useIbsQuery(undefined, { skip: !open, selectFromResult: (r) => ({ ...r, data: r.data?.filter((i) => !i.removedAt) }) });
  const bdmName = useBdmName();
  const [save] = useSetBdmIbsMutation();
  const { busy, error, setError, run } = useRun();
  const current = useMemo(() => (allIbs.data ?? []).filter((i) => i.bdmId === bdm.id).map((i) => i.ibUserId), [allIbs.data, bdm.id]);
  const others = (allIbs.data ?? []).filter((i) => i.bdmId !== bdm.id);
  const [picked, setPicked] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (open) setPicked(new Set(current));
  }, [open, current]);

  const toggle = (id: number, on: boolean) => {
    const next = new Set(picked);
    if (on) next.add(id);
    else next.delete(id);
    setPicked(next);
  };
  const added = [...picked].filter((id) => !current.includes(id)).length;
  const removed = current.filter((id) => !picked.has(id)).length;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setError(null);
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Give IBs to {bdm.name}</DialogTitle>
          <DialogDescription>Tick who should be {bdm.name}'s IBs. An IB belongs to one BDM only. Unticking someone takes them off as an IB of {bdm.name}.</DialogDescription>
        </DialogHeader>
        {clients.isLoading || allIbs.isLoading ? (
          <Loading />
        ) : (
          <div className="space-y-4">
            <section>
              <div className="eyebrow mb-1.5">{bdm.name}'s clients</div>
              {clients.data?.results.length ? (
                <div className="divide-y rounded-lg border">
                  {clients.data.results.map((c) => (
                    <label key={c.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-[13px] hover:bg-muted/40">
                      <Checkbox checked={picked.has(c.id)} onCheckedChange={(v) => toggle(c.id, v === true)} />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{fullName(c)}</span>
                        <span className="block truncate text-[11.5px] text-muted-foreground">{c.email}</span>
                      </span>
                      {current.includes(c.id) && <span className="text-[11.5px] text-brand-text">IB now</span>}
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-muted-foreground">No clients yet.</p>
              )}
            </section>
            {others.length > 0 && (
              <section>
                <div className="eyebrow mb-1.5">Other BDMs' IBs</div>
                <div className="divide-y rounded-lg border">
                  {others.map((i) => (
                    <label key={i.ibUserId} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-[13px] hover:bg-muted/40">
                      <Checkbox checked={picked.has(i.ibUserId)} onCheckedChange={(v) => toggle(i.ibUserId, v === true)} />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{fullName(i.user)}</span>
                        <span className="block truncate text-[11.5px] text-muted-foreground">IB of {bdmName(i.bdmId)}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
        {error && <ErrorNote message={error} />}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={busy || (added === 0 && removed === 0)}
            onClick={async () => {
              const ok = await run(() => save({ id: bdm.id, ibUserIds: [...picked] }).unwrap().then(() => true), "IBs saved");
              if (ok) onOpenChange(false);
            }}
          >
            {busy ? "Saving…" : added || removed ? `Save (${[added ? `${added} added` : "", removed ? `${removed} taken off` : ""].filter(Boolean).join(", ")})` : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
