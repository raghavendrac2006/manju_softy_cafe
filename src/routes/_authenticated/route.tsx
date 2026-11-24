import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { Home, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CloudStoreProvider } from "@/lib/cloud-store";
import { supabaseRepo } from "@/lib/supabase-repo";
import { SyncBadge } from "@/components/sync-badge";
import { defaultShopType } from "@/data/shopTemplates";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  return (
    <CloudStoreProvider key={user.id} userId={user.id} repo={supabaseRepo}>
      <div className="mx-auto min-h-screen max-w-md px-5 pb-32 pt-6">
        <div className="mb-4 flex justify-end"><SyncBadge /></div>
        <Outlet />
      </div>
      <nav className="fixed inset-x-0 bottom-0 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-md justify-center gap-3 p-3">
          <Link to="/shop/$type" params={{ type: defaultShopType }} activeOptions={{ exact: true }}
            className="flex h-16 min-w-32 flex-col items-center justify-center rounded-2xl text-muted-foreground data-[status=active]:bg-accent data-[status=active]:text-accent-foreground">
            <Home className="size-7" />
            <span className="text-sm font-semibold">Home</span>
          </Link>
          <button type="button" onClick={() => { if (window.confirm("Sign out of this phone?")) void supabase.auth.signOut(); }}
            className="flex h-16 min-w-32 flex-col items-center justify-center rounded-2xl text-muted-foreground">
            <LogOut className="size-7" />
            <span className="text-sm font-semibold">Sign out</span>
          </button>
        </div>
      </nav>
    </CloudStoreProvider>
  );
}
