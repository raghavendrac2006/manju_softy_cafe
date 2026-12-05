import { useEffect, useState, type ReactNode } from "react";
import { IceCreamCone, LockKeyhole, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type SessionState = "checking" | "ready" | "expired";

/**
 * Keeps the protected page and its store mounted behind this screen. Hiding, rather
 * than unmounting, is what preserves the selected open bill and its cart on expiry.
 */
export function SessionExpiryBoundary({ userId, email, children }: { userId: string; email?: string | undefined; children: ReactNode }) {
  const [state, setState] = useState<SessionState>("checking");

  useEffect(() => {
    let live = true;
    const check = async () => {
      // getSession renews an expired persisted session when its refresh token is valid.
      const { data, error } = await supabase.auth.getSession();
      if (!live) return;
      // A network error is not proof of sign-out; the backend still protects every request.
      if (error) return setState("ready");
      setState(data.session ? "ready" : "expired");
    };
    void check();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!live) return;
      if (event === "SIGNED_OUT") setState("expired");
      else if (session && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED")) setState("ready");
    });
    return () => { live = false; data.subscription.unsubscribe(); };
  }, [userId]);

  return <>
    <div hidden={state !== "ready"}>{children}</div>
    {state === "checking" && <SessionCheck />}
    {state === "expired" && <SignInAgain userId={userId} email={email} onRestored={() => setState("ready")} />}
  </>;
}

function SessionCheck() {
  return <main className="mx-auto grid min-h-screen max-w-md place-items-center px-5 py-10 text-center" aria-live="polite">
    <div className="space-y-5">
      <span className="tile-icon tile-snacks mx-auto grid size-20 place-items-center rounded-2xl"><IceCreamCone className="size-10" /></span>
      <h1 className="font-display text-4xl font-bold">Still signed in?</h1>
      <p className="text-xl text-muted-foreground">Checking your saved sign-in…</p>
    </div>
  </main>;
}

function SignInAgain({ userId, email, onRestored }: { userId: string; email?: string | undefined; onRestored: () => void }) {
  const [ownerEmail, setOwnerEmail] = useState(email ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setError("");
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: ownerEmail.trim(), password });
    setBusy(false);
    if (signInError) return setError(signInError.message === "Invalid login credentials" ? "Wrong email or password. Your bill is still here." : signInError.message);
    if (!data.session || data.user.id !== userId) {
      await supabase.auth.signOut({ scope: "local" });
      return setError("Sign in with the same owner account to continue this bill.");
    }
    onRestored();
    // Flush any changes that were queued while the session was unavailable.
    window.dispatchEvent(new Event("online"));
  };

  return <main className="mx-auto min-h-screen max-w-md space-y-8 px-5 py-10">
    <header className="space-y-4">
      <span className="tile-icon tile-snacks grid size-20 place-items-center rounded-2xl"><LockKeyhole className="size-10" /></span>
      <h1 className="font-display text-4xl font-bold leading-tight">Please sign in again</h1>
      <p className="text-xl text-muted-foreground">Your sign-in expired. Your open bill and cart are still here.</p>
    </header>
    <form onSubmit={submit} className="space-y-6">
      <label className="block space-y-2"><span className="text-lg font-semibold">Email</span>
        <input type="email" required autoComplete="email" value={ownerEmail} onChange={(event) => setOwnerEmail(event.target.value)}
          className="h-16 w-full rounded-2xl border-2 border-input bg-card px-5 text-xl outline-none focus:border-primary" /></label>
      <label className="block space-y-2"><span className="text-lg font-semibold">Password</span>
        <input type="password" required minLength={6} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)}
          className="h-16 w-full rounded-2xl border-2 border-input bg-card px-5 text-xl outline-none focus:border-primary" /></label>
      {error && <p role="alert" className="text-lg font-medium text-destructive">{error}</p>}
      <Button type="submit" disabled={busy} className="h-16 w-full rounded-2xl text-xl font-bold [&_svg]:size-6!">
        <LogIn /> {busy ? "Signing in…" : "Sign in and return to my bill"}
      </Button>
    </form>
  </main>;
}
