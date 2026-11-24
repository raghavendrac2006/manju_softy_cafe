import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { QrScreen } from "@/components/qr-screen";
import { getVisibleShopTemplate } from "@/data/shopTemplates";
import { useShopStore } from "@/lib/shop-store";

export const Route = createFileRoute("/_authenticated/shop/$type_/qr")({
  loader: ({ params }) => {
    const template = getVisibleShopTemplate(params.type);
    if (!template) throw notFound();
    return { name: template.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `Payment QR · ${loaderData?.name ?? "Shop"} — Counter` },
      { name: "description", content: "Show customers a UPI QR code for the current bill amount." },
      { property: "og:title", content: `Payment QR · ${loaderData?.name ?? "Shop"} — Counter` },
      { property: "og:description", content: "Customers scan with any UPI app to pay the bill." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QrPage,
});

function QrPage() {
  const { type } = Route.useParams();
  const template = getVisibleShopTemplate(type);
  const { settings, ready } = useShopStore();
  const navigate = useNavigate();
  if (!template) throw notFound();
  if (!ready) return null;
  const toBill = () => navigate({ to: "/shop/$type/bill", params: { type } });
  return (
    <QrScreen template={template} shopName={settings[type]?.shopName ?? template.name}
      upiId={settings[type]?.upiId?.trim() || undefined}
      onBack={toBill} onNewBill={toBill}
      onOpenSettings={() => navigate({ to: "/shop/$type", params: { type } })} />
  );
}
