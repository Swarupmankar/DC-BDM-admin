import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage, useLoginMutation } from "@/api";
import { ErrorNote } from "@/components/common/bits";
import { Field } from "@/components/common/forms";
import { HOME, signedIn, useAppDispatch, useSession } from "@/store";

/** One sign-in for the main admin and every BDM: the server answers which one it is (§3.1). */
export default function SignIn() {
  const { user } = useSession();
  if (user) return <Navigate to={HOME[user.role]} replace />;
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-10">
      <div className="pointer-events-none absolute -right-48 -top-48 h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,hsl(var(--brand)/0.14),transparent_70%)]" />
      <div className="relative w-full max-w-[440px]">
        <div className="mb-8 flex justify-center">
          <img src="/brand/dc-lockup-on-dark.svg" alt="Dream Capital" className="hidden h-11 dark:block" />
          <img src="/brand/dc-lockup-on-light.svg" alt="Dream Capital" className="h-11 dark:hidden" />
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-[0_22px_60px_rgb(0_0_0/0.25)] sm:p-7">
          <h1 className="text-[22px] font-bold">Sign in to the admin</h1>
          <p className="mt-1 text-[13.5px] text-muted-foreground">The main admin and each BDM use this same address and see their own menu.</p>
          <div className="mt-6">
            <PasswordForm />
          </div>
        </div>
      </div>
    </div>
  );
}

function PasswordForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [login, { isLoading }] = useLoginMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await login({ username: username.trim(), password }).unwrap();
      // This app only has the BDM screens; a standard broker's admin gets 404 on all of them.
      if (res.role === "BROKER" && res.broker.model !== "BDM") return setError("This admin is for BDM brokers only. Use your usual broker admin.");
      dispatch(signedIn(res));
      navigate(res.role === "BROKER" ? HOME.ADMIN : HOME.BDM, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      <Field label="Username">
        <Input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus />
      </Field>
      <Field label="Password">
        <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      </Field>
      {error && <ErrorNote message={error} />}
      <Button type="submit" className="w-full" disabled={isLoading || !username.trim() || !password}>
        {isLoading ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
