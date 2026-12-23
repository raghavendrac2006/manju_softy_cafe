import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect } from "react";
import { BillScreen } from "@/components/bill-screen";
import { getVisibleShopTemplate, shopPhoto, shopTagline } from "@/data/shopTemplates";
import { useBill } from "@/lib/bill-store";
import { useShopStore } from "@/lib/shop-store";

export const Route = createFileRoute("/_authenticated/shop/$type")({
  loader: ({ params }) => {
    const t = getVisibleShopTemplate(params.type);
    if (!t) throw notFound();
    return { name: t.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.name ?? "Manju Softy Café"} — Billing` },
      { name: "description", content: "Tap menu items to build a bill, then take UPI payment by QR at Manju Softy Café." },
      { property: "og:title", content: `${loaderData?.name ?? "Manju Softy Café"} — Billing` },
      { property: "og:description", content: "Fast counter billing with UPI QR payments. Eat… Enjoy… Repeat…" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

/** Home is the billing counter: menu tiles by category with the cart always in reach. */
function HomePage() {
  const { type } = Route.useParams();
  const navigate = Route.useNavigate();
  const template = getVisibleShopTemplate(type);
  const { ready } = useShopStore();
  const { paid, setQuantities } = useBill(type);
  // Coming back after a paid bill starts a fresh one; the paid bill is already saved in history.
  useEffect(() => { if (paid) setQuantities({}); }, [paid]);
  if (!template) throw notFound();
  if (!ready) return null;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <img src={shopPhoto} alt="" width={64} height={64} fetchPriority="high" className="size-16 shrink-0 rotate-[-4deg] rounded-full border-2 border-dashed border-brand-pink object-cover" />
        <p className="font-display text-2xl text-brand-green">{shopTagline}</p>
      </div>
      <BillScreen key={type} template={template} shopName={template.name}
        onNext={() => void navigate({ to: "/shop/$type/qr", params: { type } })}
        onManageItems={() => void navigate({ to: "/shop/$type/items", params: { type } })} />
    </div>
  );
}
