import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, Check } from "lucide-react";
import { getShopTemplate, type ShopTemplate } from "@/data/shopTemplates";
import { useShopStore } from "@/lib/shop-store";

export const Route = createFileRoute("/shop/$type")({
  loader: ({ params }) => {
    const t = getShopTemplate(params.type);
    if (!t) throw notFound();
    return { name: t.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.name ?? "Shop"} — Counter` },
      { name: "description", content: `Set up and manage your ${loaderData?.name ?? "shop"}.` },
      { property: "og:title", content: `${loaderData?.name ?? "Shop"} — Counter` },
      { property: "og:description", content: "Simple billing for small local shops." },
    ],
  }),
  component: ShopPage,
});

function ShopPage() {
  const { type } = Route.useParams();
  const template = getShopTemplate(type)!;
  const { settings, ready } = useShopStore();
  const [editing, setEditing] = useState(false);
  if (!ready) return null;
  const saved = settings[type];
  if (!saved || editing) return <SetupForm template={template} onDone={() => setEditing(false)} />;

  const Icon = template.icon;
  return (
    <div className="space-y-8">
      <section className="flex items-center gap-4 rounded-3xl bg-card p-5 shadow-soft">
        <span className={`tile-icon tile-${template.id} grid size-16 shrink-0 place-items-center rounded-2xl`}>
          <Icon className="size-8" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold">{saved.shopName}</h1>
          <p className="truncate text-lg text-muted-foreground">{saved.upiId}</p>
        </div>
        <button onClick={() => setEditing(true)} aria-label="Edit shop details"
          className="grid size-14 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
          <Pencil className="size-6" />
        </button>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold">Your items</h2>
        <ul className="space-y-3">
          {template.items.map((item) => (
            <li key={item.id} className="flex min-h-16 items-center justify-between rounded-2xl bg-card px-5 py-4 shadow-soft">
              <span className="text-xl font-medium">{item.name}</span>
              <span className="text-xl font-bold text-primary">₹{item.price}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function SetupForm({ template, onDone }: { template: ShopTemplate; onDone: () => void }) {
  const { settings, saveSettings } = useShopStore();
  const existing = settings[template.id];
  const [shopName, setShopName] = useState(existing?.shopName ?? "");
  const [upiId, setUpiId] = useState(existing?.upiId ?? "");
  const [error, setError] = useState("");
  const Icon = template.icon;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) return setError("Please enter your shop name.");
    if (!/^[\w.\-]+@[\w]+$/.test(upiId.trim())) return setError("Enter a valid UPI ID, like name@bank.");
    saveSettings(template.id, { shopName: shopName.trim(), upiId: upiId.trim() });
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-8">
      <header className="space-y-4">
        <span className={`tile-icon tile-${template.id} grid size-20 place-items-center rounded-2xl`}>
          <Icon className="size-10" />
        </span>
        <h1 className="font-display text-3xl font-bold">Set up your {template.name}</h1>
        <p className="text-lg text-muted-foreground">Just two details and you're ready.</p>
      </header>
      <Field label="Shop Name" value={shopName} onChange={setShopName} placeholder="e.g. Ravi's Salon" />
      <Field label="UPI ID" value={upiId} onChange={setUpiId} placeholder="e.g. ravi@okbank" inputMode="email" />
      {error && <p role="alert" className="text-lg font-medium text-destructive">{error}</p>}
      <button type="submit"
        className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-xl font-bold text-primary-foreground shadow-soft active:scale-[0.98] transition">
        <Check className="size-6" /> Save
      </button>
    </form>
  );
}

function Field(props: { label: string; value: string; onChange: (v: string) => void; placeholder: string; inputMode?: "email" }) {
  return (
    <label className="block space-y-2">
      <span className="text-lg font-semibold">{props.label}</span>
      <input value={props.value} onChange={(e) => props.onChange(e.target.value)} placeholder={props.placeholder}
        inputMode={props.inputMode} autoCapitalize={props.inputMode ? "none" : "words"}
        className="h-16 w-full rounded-2xl border-2 border-input bg-card px-5 text-xl outline-none focus:border-primary" />
    </label>
  );
}
