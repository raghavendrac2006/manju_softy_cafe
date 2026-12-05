import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { Home, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CloudStoreProvider } from "@/lib/cloud-store";
import { SessionExpiryBoundary } from "@/components/session-expiry";
import { supabaseRepo } from "@/lib/supabase-repo";
import { SyncBadge } from "@/components/sync-badge";
import { defaultShopType } from "@/data/shopTemplates";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";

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

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = Route.useNavigate();
  const signOut = async () => {
    if (!window.confirm("Sign out of this phone?")) return;
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return window.alert("Could not sign out. Please try again.");
    await navigate({ to: "/auth", replace: true });
  };
  return (
    <SessionExpiryBoundary key={user.id} userId={user.id} email={user.email}>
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
            <Button variant="ghost" type="button" onClick={() => void signOut()}
              className="flex h-16 min-w-32 flex-col items-center justify-center rounded-2xl text-muted-foreground [&_svg]:size-7">
              <LogOut className="size-7" />
              <span className="text-sm font-semibold">Sign out</span>
            </Button>
          </div>
        </nav>
      </CloudStoreProvider>
    </SessionExpiryBoundary>
  );
}
