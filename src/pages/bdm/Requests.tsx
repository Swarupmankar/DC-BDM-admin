import { useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isConflict, useApproveRequestMutation, useMeQuery, useMyRequestsQuery, useRejectRequestMutation } from "@/api";
import type { RequestRow } from "@/api";
import { Card, Facts, Mono, Money, Note, PageHeader } from "@/components/common/bits";
import { Pager } from "@/components/common/DataTable";
import { ConfirmDialog, SimpleSelect, TextDialog } from "@/components/common/forms";
import { RequestsTable } from "@/components/shared/RequestsTable";
import { fmtLocal, fullName, modeText, payoutDetailsText } from "@/lib/format";
import { round2 } from "@/domain/money";
import { BelowZeroNote, done } from "./parts/bits";

type Dialog = { kind: "approve-deposit" | "pay-withdrawal" | "reject"; r: RequestRow } | null;

/** A 409 means someone (or a double click) already decided it; tags refresh the list. */
const alreadyDecided = (e: unknown): never => {
  if (isConflict(e)) throw new Error("Already decided. The list has been refreshed.");
  throw e;
};

/** "₹50,400 at ₹84" when the request was in rupees. */
const localText = (r: RequestRow) => (r.inrAmount ? `${fmtLocal(r.inrAmount, "INR")} at ₹${r.fxRate}` : null);

export default function BdmRequests() {
  const [tab, setTab] = useState<"waiting" | "all">("waiting");
  const [type, setType] = useState<"all" | "DEPOSIT" | "WITHDRAW">("all");
  const [page, setPage] = useState(1);
  const limit = 50;
  const q = useMyRequestsQuery({ status: tab === "waiting" ? "PENDING" : undefined, type: type === "all" ? undefined : type, page, limit });
  const me = useMeQuery();
  const [approve] = useApproveRequestMutation();
  const [reject] = useRejectRequestMutation();
  const [dialog, setDialog] = useState<Dialog>(null);

  const left = Number(me.data?.balance ?? 0);
  const close = () => setDialog(null);
  const name = (r: RequestRow) => fullName(r.user);

  return (
    <div className="space-y-5">
      <PageHeader title="Requests" description="Your clients' and IBs' deposit and withdrawal requests. Only you approve or reject them." />
      {me.data && <BelowZeroNote left={me.data.balance} daysLeft={me.data.daysLeftToTopUp} />}
      <Note>
        <span className="font-semibold">Deposit:</span> check the money reached your UPI, bank or wallet, then approve; the amount comes off your platform money and goes into the client's wallet.{" "}
        <span className="font-semibold">Withdrawal:</span> the amount is already held in the client's wallet. Pay the client yourself first, then approve with your payout reference; the amount comes back to your platform money.
      </Note>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
          <Tabs
            value={tab}
            onValueChange={(v) => {
              setTab(v as typeof tab);
              setPage(1);
            }}
          >
            <TabsList>
              <TabsTrigger value="waiting">Waiting{me.data ? ` (${me.data.waitingRequests})` : ""}</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
          </Tabs>
          <SimpleSelect
            className="w-[170px]"
            aria-label="Type"
            value={type}
            onChange={(v) => {
              setType(v as typeof type);
              setPage(1);
            }}
            options={[
              { value: "all", label: "Deposits and withdrawals" },
              { value: "DEPOSIT", label: "Deposits" },
              { value: "WITHDRAW", label: "Withdrawals" },
            ]}
          />
        </div>
        <RequestsTable
          rows={q.data?.results}
          loading={q.isLoading}
          empty={tab === "waiting" ? "Nothing waiting for you." : "No requests yet."}
          actions={(r) =>
            r.transactionStatus === "PENDING" && r.transactionType !== "DIRECT_CREDIT" ? (
              <>
                {/* Below zero, no request can be approved until a top-up. */}
                {r.transactionType === "DEPOSIT" ? (
                  <Button size="sm" disabled={left < 0} title={left < 0 ? "Top up first: platform money is below zero" : undefined} onClick={() => setDialog({ kind: "approve-deposit", r })}>
                    <Check /> Approve
                  </Button>
                ) : (
                  <Button size="sm" disabled={left < 0} title={left < 0 ? "Top up first: platform money is below zero" : undefined} onClick={() => setDialog({ kind: "pay-withdrawal", r })}>
                    <Check /> Pay, then approve
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "reject", r })}>
                  <X /> Reject
                </Button>
              </>
            ) : null
          }
        />
        {q.data && <Pager page={q.data.page} limit={q.data.limit} total={q.data.total} onPage={setPage} />}
      </Card>

      {dialog?.kind === "approve-deposit" && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && close()}
          title={`Approve ${name(dialog.r)}'s deposit?`}
          description="Only approve once the money is in your account."
          confirmLabel={`Approve ${fmtLocal(dialog.r.amount, "USD")}`}
          onConfirm={() => approve({ id: dialog.r.id }).unwrap().then(done(`Approved: ${name(dialog.r)}'s wallet is up ${fmtLocal(dialog.r.amount, "USD")}`), alreadyDecided)}
        >
          <Facts
            rows={[
              ["Client paid", localText(dialog.r) ?? `${fmtLocal(dialog.r.amount, "USD")} (1:1)`],
              ["Method", dialog.r.paymentMethod ? `${dialog.r.paymentMethod.label} · ${modeText(dialog.r)}` : modeText(dialog.r)],
              ["Reference", dialog.r.utrNo ? <Mono key="r">{dialog.r.utrNo}</Mono> : "—"],
              ...(dialog.r.proofUrl
                ? ([
                    [
                      "Proof",
                      <a key="pf" href={dialog.r.proofUrl} target="_blank" rel="noreferrer" className="text-primary underline">
                        View proof
                      </a>,
                    ],
                  ] as [string, React.ReactNode][])
                : []),
              ["Client's wallet", <span key="w">+<Money value={dialog.r.amount} /></span>],
              [
                "Platform money",
                <span key="p">
                  <Money value={left} /> → <Money value={round2(left - Number(dialog.r.amount))} className={left - Number(dialog.r.amount) < 0 ? "text-neg" : "font-semibold"} />
                </span>,
              ],
            ]}
          />
        </ConfirmDialog>
      )}

      {dialog?.kind === "pay-withdrawal" && (
        <TextDialog
          open
          onOpenChange={(o) => !o && close()}
          title={`Pay ${name(dialog.r)}, then approve`}
          description="Pay the client outside the system first. Approving takes the held amount out of their wallet and adds it back to your platform money."
          label="Your payout reference (UTR or transaction hash)"
          placeholder="e.g. UTR123456789012"
          confirmLabel="Approve withdrawal"
          onSubmit={(ref) => approve({ id: dialog.r.id, payoutReference: ref }).unwrap().then(done("Withdrawal approved: platform money is back up"), alreadyDecided)}
        >
          <Facts
            rows={[
              [
                "Pay",
                localText(dialog.r) ? (
                  <span key="a" className="font-semibold">
                    {fmtLocal(dialog.r.inrAmount!, "INR")}{" "}
                    <span className="font-normal text-muted-foreground">
                      (<Money value={dialog.r.amount} /> at ₹{dialog.r.fxRate})
                    </span>
                  </span>
                ) : (
                  <span key="a" className="font-semibold">
                    <Money value={dialog.r.amount} /> {dialog.r.cryptoAsset ? `in ${dialog.r.cryptoAsset} (1:1)` : ""}
                  </span>
                ),
              ],
              ["By", modeText(dialog.r)],
              ["To", <span key="t" className="[overflow-wrap:anywhere]">{payoutDetailsText(dialog.r)}</span>],
              [
                "Platform money",
                <span key="p">
                  <Money value={left} /> → <Money value={round2(left + Number(dialog.r.amount))} className="font-semibold" />
                </span>,
              ],
            ]}
          />
        </TextDialog>
      )}

      {dialog?.kind === "reject" && (
        <TextDialog
          open
          onOpenChange={(o) => !o && close()}
          title={`Reject ${name(dialog.r)}'s ${dialog.r.transactionType === "DEPOSIT" ? "deposit" : "withdrawal"}?`}
          description={dialog.r.transactionType === "WITHDRAW" ? "The held amount goes back to the client's wallet. Nothing changes in your platform money." : "Nothing changes in your platform money or the client's wallet."}
          label="Reason (the client sees this)"
          placeholder="e.g. This UTR isn't in my bank statement"
          confirmLabel="Reject"
          destructive
          multiline
          onSubmit={(reason) => reject({ id: dialog.r.id, reason }).unwrap().then(done("Rejected"), alreadyDecided)}
        />
      )}
    </div>
  );
}
