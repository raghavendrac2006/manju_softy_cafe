import { Check, CloudOff, Loader2 } from "lucide-react";
import { useCloud } from "@/lib/cloud-store";

/** Shows the owner whether their latest changes are safely saved in the cloud. */
export function SyncBadge() {
  const { status, pendingCount } = useCloud();
  const view = {
    loading: { icon: <Loader2 className="size-5 animate-spin" />, text: "Loading…", tone: "text-muted-foreground" },
    saving: { icon: <Loader2 className="size-5 animate-spin" />, text: pendingCount > 0 ? `Waiting to sync (${pendingCount})` : "Saving…", tone: "text-muted-foreground" },
    saved: { icon: <Check className="size-5" />, text: "Saved ✓", tone: "text-primary" },
    offline: { icon: <CloudOff className="size-5" />, text: pendingCount > 0 ? `Offline — ${pendingCount} saved on phone` : "Offline — saved on phone", tone: "text-destructive" },
  }[status];
  return <p role="status" aria-label="Save status" className={`flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-card px-3 text-sm font-semibold shadow-soft ${view.tone}`}>
    {status !== "saved" && view.icon}{view.text}
  </p>;
}
