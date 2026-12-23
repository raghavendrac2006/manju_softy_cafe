import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LogIn, UserPlus } from "lucide-react";
import { BrandMark, BrandName } from "@/components/brand";
import { shopTagline } from "@/data/shopTemplates";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { defaultShopType } from "@/data/shopTemplates";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Manju Softy Café" },
      { name: "description", content: "Owner sign-in for Manju Softy Café billing, history and profit." },
      { property: "og:title", content: "Sign in — Manju Softy Café" },
      { property: "og:description", content: "Owner sign-in for Manju Softy Café billing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

const field = "h-16 w-full rounded-2xl border-2 border-input bg-card px-5 text-xl outline-none focus:border-primary";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const goHome = () => navigate({ to: "/shop/$type", params: { type: defaultShopType }, replace: true });
  useEffect(() => { void supabase.auth.getSession().then(({ data }) => { if (data.session) void goHome(); }); }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setMessage(null);
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setBusy(false);
      if (error) return setMessage({ text: error.message === "Invalid login credentials" ? "Wrong email or password." : error.message, error: true });
      void goHome();
    } else {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin } });
      setBusy(false);
      if (error) return setMessage({ text: error.message, error: true });
      if (data.session) return void goHome();
      setMessage({ text: "Check your email and tap the link to confirm, then sign in here.", error: false });
      setMode("signin");
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-8 px-5 py-10">
      <header className="space-y-4">
        <div className="flex items-center gap-4"><BrandMark className="size-20" /><p><BrandName className="block text-4xl" /><span className="mt-2 block text-lg text-brand-green">{shopTagline}</span></p></div>
        <h1 className="text-3xl leading-tight">{mode === "signin" ? "Owner sign in" : "Create owner account"}</h1>
        <p className="text-lg text-muted-foreground">Your bills, expenses and profit are saved safely to your account.</p>
      </header>
      <form onSubmit={submit} className="space-y-6">
        <label className="block space-y-2"><span className="text-lg font-semibold">Email</span>
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} /></label>
        <label className="block space-y-2"><span className="text-lg font-semibold">Password</span>
          <input type="password" required minLength={6} autoComplete={mode === "signin" ? "current-password" : "new-password"}
            value={password} onChange={(e) => setPassword(e.target.value)} className={field} /></label>
        {message && <p role={message.error ? "alert" : "status"} className={`text-lg font-medium ${message.error ? "text-destructive" : "text-primary"}`}>{message.text}</p>}
        <Button type="submit" disabled={busy} className="h-16 w-full rounded-2xl text-xl font-bold [&_svg]:size-6!">
          {mode === "signin" ? <><LogIn /> Sign in</> : <><UserPlus /> Create account</>}
        </Button>
      </form>
      <Button variant="outline" className="h-14 w-full rounded-2xl text-lg font-semibold"
        onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(null); }}>
        {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
      </Button>
    </main>
  );
}
