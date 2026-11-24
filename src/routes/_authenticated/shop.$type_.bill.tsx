import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { BillScreen } from "@/components/bill-screen";
import { getVisibleShopTemplate } from "@/data/shopTemplates";
import { useShopStore } from "@/lib/shop-store";

export const Route = createFileRoute("/_authenticated/shop/$type_/bill")({
  loader: ({ params }) => {
    const template = getVisibleShopTemplate(params.type);
    if (!template) throw notFound();
    return { name: template.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `New bill · ${loaderData?.name ?? "Shop"} — Counter` },
      { name: "description", content: "Create a shop bill with item quantities and a live rupee total in Counter." },
      { property: "og:title", content: `New bill · ${loaderData?.name ?? "Shop"} — Counter` },
      { property: "og:description", content: "Add shop items and adjust quantities with a live bill total." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BillPage,
});

function BillPage() {
  const { type } = Route.useParams();
  const template = getVisibleShopTemplate(type);
  const { settings, ready } = useShopStore();
  const navigate = useNavigate();
  if (!template) throw notFound();
  if (!ready) return null;
  return <BillScreen key={type} template={template} shopName={settings[type]?.shopName ?? template.name}
    onNext={() => navigate({ to: "/shop/$type/qr", params: { type } })} />;
}