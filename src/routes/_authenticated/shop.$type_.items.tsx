import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ItemsScreen } from "@/components/items-screen";
import { getVisibleShopTemplate } from "@/data/shopTemplates";
import { useShopStore } from "@/lib/shop-store";

export const Route = createFileRoute("/_authenticated/shop/$type_/items")({
  loader: ({ params }) => { if (!getVisibleShopTemplate(params.type)) throw notFound(); },
  head: () => ({ meta: [
    { title: "Manage items · Ice Cream Shop — Counter" },
    { name: "description", content: "Manage snack and ice cream prices, emojis and archived items in Counter." },
    { property: "og:title", content: "Manage items · Ice Cream Shop — Counter" },
    { property: "og:description", content: "Add, edit, archive and restore your shop items." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ItemsPage,
});
function ItemsPage() {
  const { type } = Route.useParams();
  const template = getVisibleShopTemplate(type);
  const { ready } = useShopStore();
  if (!template) throw notFound();
  if (!ready) return null;
  return <div className="space-y-6"><Button asChild variant="outline" className="h-14 w-full rounded-xl text-lg [&_svg]:size-6"><Link to="/shop/$type" params={{ type }}><ArrowLeft /> Back to Home</Link></Button><ItemsScreen template={template} /></div>;
}