import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HistoryScreen } from "@/components/history-screen";
import { getVisibleShopTemplate } from "@/data/shopTemplates";
import { usePaidHistory } from "@/lib/bill-store";
import { useShopStore } from "@/lib/shop-store";

export const Route = createFileRoute("/_authenticated/shop/$type_/history")({
  loader: ({ params }) => {
    const template = getVisibleShopTemplate(params.type);
    if (!template) throw notFound();
    return { name: template.name };
  },
  head: ({ loaderData }) => ({ meta: [
    { title: `Paid history · ${loaderData?.name ?? "Shop"} — Manju Softy Café` },
    { name: "description", content: "See today's paid bills, items, and total for your shop at Manju Softy Café." },
    { property: "og:title", content: `Paid history · ${loaderData?.name ?? "Shop"} — Manju Softy Café` },
    { property: "og:description", content: "Daily paid bill totals and itemized shop history." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: HistoryPage,
});

function HistoryPage() {
  const { type } = Route.useParams();
  const template = getVisibleShopTemplate(type);
  const history = usePaidHistory(type);
  const { settings, ready } = useShopStore();
  if (!template) throw notFound();
  if (!history.ready || !ready) return null;
  return <div className="space-y-6">
    <Button asChild variant="outline" className="h-14 w-full rounded-2xl text-lg font-semibold">
      <Link to="/shop/$type" params={{ type }}><ArrowLeft className="size-6!" /> Back to shop</Link>
    </Button>
    <HistoryScreen shopName={settings[type]?.shopName ?? template.name} bills={history.bills} onCancel={history.cancelBill} onFind={history.findBill} />
  </div>;
}