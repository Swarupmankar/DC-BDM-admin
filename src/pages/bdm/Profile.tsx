import { useState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { errorMessage, useChangeMyPasswordMutation, useMeQuery } from "@/api";
import { Badge, Card, ErrorNote, Facts, Loading, PageHeader } from "@/components/common/bits";
import { PasswordDialog } from "@/components/common/forms";
import { passwordChanged, useAppDispatch } from "@/store";
import { percentText } from "@/lib/format";

export default function BdmProfile() {
  const me = useMeQuery();
  const [change] = useChangeMyPasswordMutation();
  const dispatch = useAppDispatch();
  const [pw, setPw] = useState(false);

  if (me.isLoading) return <Loading />;
  if (me.error || !me.data) return <ErrorNote message={errorMessage(me.error)} />;
  const b = me.data;

  return (
    <div className="space-y-5">
      <PageHeader title="Profile" description="Your details and sign-in. Only Dream Capital can change your details or your share %." />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Your details">
          <div className="p-4 sm:p-5">
            <Facts
              rows={[
                ["Name", b.name],
                ["Username", b.username],
                ["Email", b.email],
                ["Phone", b.phone ?? "—"],
                ["Status", <Badge key="s" status="ACTIVE" />],
              ]}
            />
          </div>
        </Card>

        <div className="space-y-4">
          <Card title="Your share">
            <div className="p-4 sm:p-5">
              <Facts
                rows={[
                  ["This month", <span key="p" className="font-semibold">{percentText(me.data.percent)}</span>],
                ]}
              />
              <p className="mt-3 text-[12.5px] text-muted-foreground">Your share of the net revenue each month. Dream Capital sets it.</p>
            </div>
          </Card>

          <Card
            title="Sign-in"
            actions={
              <Button size="sm" onClick={() => setPw(true)}>
                <KeyRound /> Change password
              </Button>
            }
          >
            <div className="p-4 text-[13px] sm:p-5">
              Change your password any time. Your other sessions end when you do.
            </div>
          </Card>
        </div>
      </div>

      <PasswordDialog
        open={pw}
        onOpenChange={setPw}
        own
        onSubmit={({ password, currentPassword }) => change({ currentPassword, password }).unwrap().then((res) => dispatch(passwordChanged(res.tokens)))}
      />
    </div>
  );
}
