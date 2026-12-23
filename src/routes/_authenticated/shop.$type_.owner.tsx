import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OwnerScreen } from "@/components/owner-screen";
import { getVisibleShopTemplate } from "@/data/shopTemplates";
import { usePaidHistory } from "@/lib/bill-store";
import { useExpenses } from "@/lib/cloud-store";
import { useShopStore } from "@/lib/shop-store";

export const Route = createFileRoute("/_authenticated/shop/$type_/owner")({
  loader: ({ params }) => {
    const template = getVisibleShopTemplate(params.type);
    if (!template) throw notFound();
    return { name: template.name };
  },
  head: ({ loaderData }) => ({ meta: [
    { title: `Profit & Expenses · ${loaderData?.name ?? "Shop"} — Manju Softy Café` },
    { name: "description", content: "Track today's sales, item costs, expenses and estimated shop profit at Manju Softy Café." },
    { property: "og:title", content: `Profit & Expenses · ${loaderData?.name ?? "Shop"} — Manju Softy Café` },
    { property: "og:description", content: "Daily sales, costs and expenses for your local shop." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: OwnerPage,
});

function OwnerPage() {
  const { type } = Route.useParams();
  const navigate = Route.useNavigate();
  const template = getVisibleShopTemplate(type);
  const history = usePaidHistory(type);
  const expenses = useExpenses(type);
  const { settings, ready } = useShopStore();
  if (!template) throw notFound();
  if (!history.ready || !ready) return null;
  return <div className="space-y-6">
    <Button asChild variant="outline" className="h-14 w-full rounded-2xl text-lg font-semibold">
      <Link to="/shop/$type" params={{ type }}><ArrowLeft className="size-6!" /> Back to shop</Link>
    </Button>
    <OwnerScreen shopType={type} shopName={settings[type]?.shopName ?? template.name} bills={history.bills}
      expenses={expenses.expenses} expenseNames={expenses.names} nameStats={expenses.nameStats} onAddExpense={expenses.addExpense} onVoidExpense={expenses.voidExpense}
      onEdit={() => navigate({ to: "/shop/$type/items", params: { type } })} />
  </div>;
}