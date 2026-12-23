import { createFileRoute, redirect } from "@tanstack/react-router";
import { defaultShopType } from "@/data/shopTemplates";

/** The app opens straight to the Ice Cream shop; other shop types stay hidden as data. */
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Manju Softy Café — Billing" },
      { name: "description", content: "Billing, UPI QR payments, history and profit for Manju Softy Café." },
      { property: "og:title", content: "Manju Softy Café — Billing" },
      { property: "og:description", content: "Simple billing and UPI payments for Manju Softy Café." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => { throw redirect({ to: "/shop/$type", params: { type: defaultShopType } }); },
});
