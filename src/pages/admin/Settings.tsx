import { useState } from "react";
import { errorMessage, useDefaultShareQuery, useFxQuery, useSetDefaultShareMutation, useSetFxMutation, type BrokerFx } from "@/api";
import { Card, ErrorNote, Loading, Note, PageHeader, Stat } from "@/components/common/bits";
import { DataTable } from "@/components/common/DataTable";
import { Field, useRun } from "@/components/common/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDateTime, percentText } from "@/lib/format";

export default function AdminSettings() {
  const q = useFxQuery();
  const share = useDefaultShareQuery();
  if (q.isLoading || share.isLoading) return <Loading />;
  if (q.error || !q.data || share.error || !share.data) return <ErrorNote message={errorMessage(q.error ?? share.error)} />;
  const fx = q.data;

  return (
    <>
      <PageHeader title="Settings" description="The rupee rate in force, and the default share for BDMs you add from now on." />
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Rupee rate now"
          value={fx.rate === null ? "Not set" : `₹${fx.rate}`}
          hint={fx.rate === null ? "Set it below: bank and UPI requests are closed until then" : `per $1 · since ${fmtDateTime(fx.setAt)}`}
          tone={fx.rate === null ? "warn" : "brand"}
        />
        <Stat label="Default share for new BDMs" value={percentText(share.data.percent)} hint="Fills in when adding a BDM" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RupeeRateCard fx={fx} />
        <DefaultShareCard percent={Number(share.data.percent)} />
      </div>
    </>
  );
}

/**
 * The main admin sets one rupee rate for all their BDMs. Every BDM and their clients see
 * it at once; requests already sent keep the rate they were made at.
 */
function RupeeRateCard({ fx }: { fx: BrokerFx }) {
  const [save] = useSetFxMutation();
  const { busy, error, run } = useRun();
  const [value, setValue] = useState("");
  const rate = Number(value);
  // The server takes 1 to 1000; up to 4 decimals here.
  const valid = /^\d+(\.\d{1,4})?$/.test(value) && rate >= 1 && rate <= 1000;
  return (
    <Card title="Rupee rate" description="One rate for all your BDMs and their clients: rupees per $1. It applies to new requests only.">
      <form
        className="space-y-3 p-4 sm:px-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(() => save({ rate }).unwrap(), `Rupee rate set to ₹${rate}`);
          if (ok) setValue("");
        }}
      >
        <Field label="Rupees per $1" error={value !== "" && !valid ? "Enter a rate from 1 to 1000, up to 4 decimals." : null} htmlFor="inr-rate">
          <Input id="inr-rate" type="number" inputMode="decimal" step="0.0001" min={1} max={1000} value={value} onChange={(e) => setValue(e.target.value)} placeholder={fx.rate === null ? "e.g. 84" : String(fx.rate)} />
        </Field>
        {fx.rate === null && <Note>No rate is set yet, so clients can't send bank or UPI deposits or withdrawals.</Note>}
        {error && <ErrorNote message={error} />}
        <Button type="submit" disabled={busy || !valid || rate === fx.rate}>
          {busy ? "Saving…" : "Set rupee rate"}
        </Button>
      </form>
      {fx.history.length > 0 && (
        <div className="border-t">
          <DataTable
            rows={fx.history.slice(0, 10)}
            rowKey={(h) => h.id}
            empty="Never changed."
            columns={[
              { key: "at", header: "Changed", cell: (h) => fmtDateTime(h.setAt) },
              { key: "rate", header: "Rate", align: "right", cell: (h) => <span className="num font-semibold">₹{Number(h.rate)}</span> },
            ]}
          />
        </div>
      )}
    </Card>
  );
}

/** The default % fills in when adding a BDM. Changing it never touches BDMs who already exist. */
function DefaultShareCard({ percent }: { percent: number }) {
  const [save] = useSetDefaultShareMutation();
  const { busy, error, run } = useRun();
  const [value, setValue] = useState("");
  const p = Number(value);
  const valid = value !== "" && Number.isFinite(p) && p >= 0 && p <= 100;
  return (
    <Card title="Default share for new BDMs" description="Applies only to BDMs you add after the change. BDMs who already exist keep their own %; change one on that BDM's page.">
      <form
        className="space-y-3 p-4 sm:px-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(() => save({ percent: p }).unwrap(), `New BDMs will start at ${percentText(p)}`);
          if (ok) setValue("");
        }}
      >
        <Field label="Share % for new BDMs" error={value !== "" && !valid ? "Enter a share from 0 to 100." : null} htmlFor="default-share">
          <Input id="default-share" type="number" inputMode="decimal" step="0.01" min={0} max={100} value={value} onChange={(e) => setValue(e.target.value)} placeholder={String(percent)} />
        </Field>
        {error && <ErrorNote message={error} />}
        <Button type="submit" disabled={busy || !valid || p === percent}>
          {busy ? "Saving…" : "Set default share"}
        </Button>
      </form>
    </Card>
  );
}
