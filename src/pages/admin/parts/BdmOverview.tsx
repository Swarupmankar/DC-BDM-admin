import { useState } from "react";
import { ArrowDownToLine, ArrowRightLeft, CalendarClock, KeyRound, Pencil, Percent, Power, PowerOff } from "lucide-react";
import type { BdmDetail } from "@/api";
import { useSetBdmPasswordMutation } from "@/api";
import { WEEKLY_SETTLEMENT_LIVE } from "@/api/config";
import { Badge, Card, Facts, Money, Note, Stat } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { PasswordDialog } from "@/components/common/forms";
import { Button } from "@/components/ui/button";
import { fmtDate, fmtDateTime, monthLabel, percentText } from "@/lib/format";
import { EVERY_TEXT, dayLabel, everyRule, periodLabel } from "@/domain/money";
import { periodNow } from "@/lib/settle";
import { ActiveDialog, AdminTopupDialog, EditBdmDialog, MoveClientsDialog, SettleEveryDialog, ShareDialog } from "./bdmDialogs";
import { bdmDaysLeft, daysLeftText } from "./words";

/** Profile, share %, password and status of one BDM. */
export function BdmOverview({ bdm }: { bdm: BdmDetail }) {
  const [dialog, setDialog] = useState<null | "edit" | "share" | "every" | "password" | "active" | "move" | "topup">(null);
  const [setPassword] = useSetBdmPasswordMutation();
  const close = (o: boolean) => !o && setDialog(null);
  const daysLeft = bdmDaysLeft(bdm);
  const net = Number(bdm.thisMonth.netRevenue);
  const now = periodNow(bdm);

  return (
    <div className="space-y-4">
      {!bdm.isActive && (
        <Note tone="warn">
          <div className="space-y-2.5">
            <p>
              Deactivated: {(bdm.deactivatedReason ?? "no reason given").replace(/\.\s*$/, "")}.{" "}
              {bdm.clientCount > 0 ? `${bdm.clientCount} client${bdm.clientCount === 1 ? " is" : "s are"} still with them: their deposits and withdrawals stay closed until you reactivate ${bdm.name}.` : "No clients left with them."}{" "}
              {bdm.name} can't sign in, so if they paid Dream Capital outside the app, record the top-up for them. It doesn't reactivate them.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setDialog("topup")}>
                <ArrowDownToLine /> Record a top-up
              </Button>
              <Button size="sm" variant="outline" onClick={() => setDialog("active")}>
                <Power /> Reactivate
              </Button>
              {bdm.clientCount > 0 && (
                <Button size="sm" variant="outline" onClick={() => setDialog("move")}>
                  <ArrowRightLeft /> Move clients (last resort)
                </Button>
              )}
            </div>
          </div>
        </Note>
      )}
      {bdm.isActive && daysLeft !== null && (
        <Note tone="neg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Below zero since {fmtDate(bdm.belowZeroSince)}. {daysLeftText(daysLeft)}, or they're deactivated automatically.
            </span>
            <Button size="sm" variant="outline" onClick={() => setDialog("topup")}>
              <ArrowDownToLine /> Record a top-up
            </Button>
          </div>
        </Note>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Platform money left" value={<Money value={bdm.balance} />} tone={Number(bdm.balance) < 0 ? "neg" : "default"} hint={daysLeftText(daysLeft) ?? "Funds deposit approvals and credits"} />
        <Stat label="Share now" value={percentText(bdm.percent)} tone="brand" hint="Of net revenue" />
        <Stat label="Clients" value={bdm.clientCount} hint="IBs included" />
        <Stat label="Net result this month" value={<Money value={bdm.thisMonth.netRevenue} sign />} tone={net < 0 ? "neg" : net > 0 ? "pos" : "default"} hint={<>Their share so far <Money value={bdm.thisMonth.shareSoFar} sign /></>} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="Profile"
          actions={
            <Button size="sm" variant="outline" onClick={() => setDialog("edit")}>
              <Pencil /> Edit
            </Button>
          }
        >
          <div className="p-4 sm:px-5">
            <Facts
              rows={[
                ["Name", bdm.name],
                ["BDM number", `#${bdm.id}`],
                ["Username", <span key="u" className="font-mono">{bdm.username}</span>],
                ["Email", bdm.email],
                ["Phone", bdm.phone ?? <span key="p" className="text-muted-foreground">None</span>],
                ["Added", fmtDate(bdm.createdAt)],
              ]}
            />
          </div>
        </Card>

        <div className="space-y-4">
          <Card
            title="Sign-in"
            actions={
              <Button size="sm" variant="outline" onClick={() => setDialog("password")}>
                <KeyRound /> Set password
              </Button>
            }
          >
            <div className="p-4 text-[13px] sm:px-5">
              {bdm.mustChangePassword ? "Must change their password at next sign-in." : "Password set; no change needed."}
            </div>
          </Card>
          <Card
            title="Status"
            actions={
              <Button size="sm" variant={bdm.isActive ? "outline" : "default"} onClick={() => setDialog("active")}>
                {bdm.isActive ? <PowerOff /> : <Power />} {bdm.isActive ? "Deactivate" : "Reactivate"}
              </Button>
            }
          >
            <div className="flex flex-wrap items-center gap-2 p-4 text-[13px] sm:px-5">
              <Badge status={bdm.isActive ? "ACTIVE" : "INACTIVE"} />
              {bdm.isActive ? <span className="text-muted-foreground">Can sign in and act.</span> : <span className="text-muted-foreground">{bdm.deactivatedReason}</span>}
            </div>
          </Card>
        </div>
      </div>

      <Card
        title="Settlement"
        description={WEEKLY_SETTLEMENT_LIVE ? "Monthly or weekly. A change counts from the 1st of next month." : "Preview: switching a BDM to weekly needs the backend's weekly runs."}
        actions={
          <Button size="sm" variant="outline" disabled={!WEEKLY_SETTLEMENT_LIVE} onClick={() => setDialog("every")}>
            <CalendarClock /> Change
          </Button>
        }
      >
        <div className="p-4 sm:px-5">
          <Facts
            rows={[
              ["Settled", <span key="e" className="font-semibold">{EVERY_TEXT[now.every]}</span>],
              ["When", everyRule(now.every)],
              [
                "Now earning",
                <span key="n">
                  {periodLabel(now.period)} · settles {dayLabel(now.runDay)}
                  {now.figures && (
                    <span className="text-muted-foreground">
                      {" "}
                      · net <Money value={now.figures.netRevenue} sign />, their share <Money value={now.figures.shareSoFar} sign />
                    </span>
                  )}
                </span>,
              ],
              ...(bdm.settleEveryNext
                ? [["Changing", <span key="c" className="font-semibold text-warn">{EVERY_TEXT[bdm.settleEveryNext.every]} from {monthLabel(bdm.settleEveryNext.fromMonth)}</span>] as [string, JSX.Element]]
                : []),
            ]}
          />
        </div>
      </Card>

      <Card
        title="Share %"
        description="A new % always counts from next month. Each month settles at the % in force on its first day."
        actions={
          <Button size="sm" variant="outline" onClick={() => setDialog("share")}>
            <Percent /> Set % from next month
          </Button>
        }
      >
        <DataTable
          rows={bdm.shareHistory.slice().sort((a, b) => b.fromMonth.localeCompare(a.fromMonth) || b.setAt.localeCompare(a.setAt))}
          rowKey={(r) => `${r.fromMonth}-${r.setAt}`}
          empty="No share history."
          columns={[
            { key: "from", header: "From", cell: (r) => <span className="font-medium">{monthLabel(r.fromMonth)}</span> },
            { key: "pct", header: "Share", align: "right", cell: (r) => <span className="num">{percentText(r.percent)}</span> },
            { key: "by", header: "Set by", cell: (r) => r.setBy },
            { key: "at", header: "When", hideOnMobile: true, cell: (r) => fmtDateTime(r.setAt) },
          ]}
        />
      </Card>

      <EditBdmDialog bdm={bdm} open={dialog === "edit"} onOpenChange={close} />
      <ShareDialog bdm={bdm} open={dialog === "share"} onOpenChange={close} />
      <SettleEveryDialog bdm={bdm} open={dialog === "every"} onOpenChange={close} />
      <ActiveDialog bdm={bdm} open={dialog === "active"} onOpenChange={close} />
      <MoveClientsDialog bdm={bdm} open={dialog === "move"} onOpenChange={close} />
      <AdminTopupDialog bdm={bdm} open={dialog === "topup"} onOpenChange={close} />
      <PasswordDialog open={dialog === "password"} onOpenChange={close} who={bdm.name} onSubmit={(b) => setPassword({ id: bdm.id, ...b }).unwrap().then(() => true)} />
    </div>
  );
}
