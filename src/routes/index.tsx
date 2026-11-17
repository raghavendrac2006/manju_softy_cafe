import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { shopTemplates } from "@/data/shopTemplates";
import { useShopStore } from "@/lib/shop-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Choose your shop — Counter" },
      { name: "description", content: "Simple billing for barber shops, restaurants and snack stores." },
      { property: "og:title", content: "Choose your shop — Counter" },
      { property: "og:description", content: "Simple billing for small local shops." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { settings } = useShopStore();
  return (
    <div className="space-y-8">
      <header className="space-y-2 pt-2">
        <p className="text-base font-semibold uppercase tracking-widest text-primary">Welcome</p>
        <h1 className="font-display text-4xl font-bold leading-tight">What kind of shop do you run?</h1>
      </header>
      <ul className="space-y-4">
        {shopTemplates.map((t, i) => {
          const Icon = t.icon;
          const saved = settings[t.id];
          return (
            <li key={t.id}>
              <Link
                to="/shop/$type"
                params={{ type: t.id }}
                className="tile flex items-center gap-5 rounded-3xl bg-card p-5"
                style={{ animationDelay: `${i * 70}ms` }}
              >
                <span className={`tile-icon tile-${t.id} grid size-20 shrink-0 place-items-center rounded-2xl`}>
                  <Icon className="size-10" strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-2xl font-bold">{t.name}</span>
                  <span className="block truncate text-lg text-muted-foreground">
                    {saved ? saved.shopName : t.tagline}
                  </span>
                </span>
                <ChevronRight className="size-7 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
