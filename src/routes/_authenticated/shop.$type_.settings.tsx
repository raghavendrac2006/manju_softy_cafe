import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LogOut, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SetupForm } from "@/components/shop-settings";
import { getVisibleShopTemplate } from "@/data/shopTemplates";
import { supabase } from "@/integrations/supabase/client";
import { useShopStore } from "@/lib/shop-store";

export const Route = createFileRoute("/_authenticated/shop/$type_/settings")({
  loader: ({ params }) => { if (!getVisibleShopTemplate(params.type)) throw notFound(); },
  head: () => ({ meta: [
    { title: "Shop settings — Manju Softy Café" },
    { name: "description", content: "Set the UPI ID for payment QR codes, manage menu items and sign out." },
    { property: "og:title", content: "Shop settings — Manju Softy Café" },
    { property: "og:description", content: "UPI ID, menu items and sign out for Manju Softy Café billing." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: SettingsPage,
});

const big = "h-16 w-full rounded-2xl text-xl font-bold [&_svg]:size-6";

function SettingsPage() {
  const { type } = Route.useParams();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const template = getVisibleShopTemplate(type);
  const { ready } = useShopStore();
  const [saved, setSaved] = useState(false);
  if (!template) throw notFound();
  if (!ready) return null;
  const signOut = async () => {
    if (!window.confirm("Sign out of this phone?")) return;
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return window.alert("Could not sign out. Please try again.");
    await navigate({ to: "/auth", replace: true });
  };
  return <div className="space-y-8">
    <h1 className="text-4xl">Shop settings</h1>
    <Button asChild className={big}><Link to="/shop/$type/items" params={{ type }}><Package /> Manage items</Link></Button>
    <section className="space-y-4 rounded-3xl border-2 border-dashed bg-card p-5">
      <SetupForm template={template} fixedName={template.name} onDone={() => setSaved(true)} />
      {saved && <p role="status" className="text-lg font-semibold text-brand-green">UPI ID saved ✓</p>}
    </section>
    <Button variant="outline" type="button" onClick={() => void signOut()} className={big}><LogOut /> Sign out</Button>
  </div>;
}
