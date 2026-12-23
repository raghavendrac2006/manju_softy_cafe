import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { History, Home, Settings, Wallet } from "lucide-react";
import { BrandMark, BrandName } from "@/components/brand";
import { supabase } from "@/integrations/supabase/client";
import { CloudStoreProvider } from "@/lib/cloud-store";
import { SessionExpiryBoundary } from "@/components/session-expiry";
import { supabaseRepo } from "@/lib/supabase-repo";
import { SyncBadge } from "@/components/sync-badge";
import { defaultShopType } from "@/data/shopTemplates";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // The persistent client hydrates and refreshes the session before this resolves.
    // Do not turn a transient getUser network failure into an owner sign-out.
    // Cloud reads/writes still validate the token and enforce owner-only RLS.
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data.session) throw redirect({ to: "/auth" });
    return { user: data.session.user };
  },
  component: AuthenticatedLayout,
});

const tab = "flex h-16 min-w-0 flex-1 flex-col items-center justify-center rounded-2xl text-muted-foreground data-[status=active]:bg-accent data-[status=active]:text-accent-foreground";

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  const type = defaultShopType;
  return (
    <SessionExpiryBoundary key={user.id} userId={user.id} email={user.email}>
      <CloudStoreProvider key={user.id} userId={user.id} repo={supabaseRepo}>
        <div className="mx-auto min-h-screen max-w-md px-5 pb-32 pt-5">
          <header className="mb-5 flex items-center justify-between gap-3 border-b-2 border-dashed pb-4">
            <Link to="/shop/$type" params={{ type }} aria-label="Manju Softy Café, home" className="flex min-h-14 min-w-0 items-center gap-3">
              <BrandMark className="size-12" /><BrandName className="text-2xl" />
            </Link>
            <SyncBadge />
          </header>
          <Outlet />
        </div>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex max-w-md gap-1 p-3">
            <Link to="/shop/$type" params={{ type }} activeOptions={{ exact: true }} className={tab}><Home className="size-7" /><span className="text-sm font-semibold">Home</span></Link>
            <Link to="/shop/$type/history" params={{ type }} className={tab}><History className="size-7" /><span className="text-sm font-semibold">History</span></Link>
            <Link to="/shop/$type/owner" params={{ type }} className={tab}><Wallet className="size-7" /><span className="text-sm font-semibold">Profit</span></Link>
            <Link to="/shop/$type/settings" params={{ type }} className={tab}><Settings className="size-7" /><span className="text-sm font-semibold">Settings</span></Link>
          </div>
        </nav>
      </CloudStoreProvider>
    </SessionExpiryBoundary>
  );
}
