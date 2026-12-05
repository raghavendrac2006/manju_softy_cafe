import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import { Pencil, Check, ReceiptText, History, Wallet, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getVisibleShopTemplate, type ShopTemplate } from "@/data/shopTemplates";
import { useShopStore } from "@/lib/shop-store";
import { useBill } from "@/lib/bill-store";
import { useCatalog } from "@/lib/cloud-store";

export const Route = createFileRoute("/_authenticated/shop/$type")({
  validateSearch: (search: Record<string, unknown>): { edit?: boolean } => search["edit"] === true || search["edit"] === "true" ? { edit: true } : {},
  loader: ({ params }) => {
    const t = getVisibleShopTemplate(params.type);
    if (!t) throw notFound();
    return { name: t.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.name ?? "Shop"} — Counter` },
      { name: "description", content: `Set up and manage your ${loaderData?.name ?? "shop"}.` },
      { property: "og:title", content: `${loaderData?.name ?? "Shop"} — Counter` },
      { property: "og:description", content: "Simple billing for small local shops." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ShopPage,
});

const BIG_BUTTON =
  "flex h-16 w-full items-center justify-center gap-2 rounded-2xl text-xl font-bold shadow-soft transition active:scale-[0.98]";

function ShopPage() {
  const { type } = Route.useParams();
  const navigate = Route.useNavigate();
  const template = getVisibleShopTemplate(type);
  const { settings, ready } = useShopStore();
  const { edit } = Route.useSearch();
  const [editing, setEditing] = useState(edit === true);
  useEffect(() => { if (edit) setEditing(true); }, [edit]);
  const { paid, setQuantities } = useBill(type);
  if (!template) throw notFound();
  if (!ready) return null;
  const saved = settings[type];
  if (!saved || editing) return <SetupForm template={template} onDone={() => setEditing(false)} />;

  const Icon = template.icon;
  return (
    <div className="space-y-8">
      <Button asChild className={`${BIG_BUTTON} [&_svg]:size-6`}>
        <Link to="/shop/$type/bill" params={{ type }} onClick={() => { if (paid) setQuantities({}); }}><ReceiptText /> New Bill</Link>
      </Button>
      <Button asChild variant="outline" className={`${BIG_BUTTON} [&_svg]:size-6`}>
        <Link to="/shop/$type/items" params={{ type }}><Package /> Manage items</Link>
      </Button>
      <Button asChild variant="outline" className={`${BIG_BUTTON} [&_svg]:size-6`}>
        <Link to="/shop/$type/history" params={{ type }}><History /> History</Link>
      </Button>
      <Button asChild variant="outline" className={`${BIG_BUTTON} [&_svg]:size-6`}>
        <Link to="/shop/$type/owner" params={{ type }}><Wallet /> Profit &amp; Expenses</Link>
      </Button>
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
      <ItemsSection template={template} onManageItems={() => void navigate({ to: "/shop/$type/items", params: { type } })} />
    </div>
  );
}

export function ItemsSection({ template, onManageItems }: { template: ShopTemplate; onManageItems: () => void }) {
  const { items: catalog } = useCatalog(template);
  const items = catalog.filter((item) => !item.archived);
  if (items.length === 0) return <EmptyItems template={template} onManageItems={onManageItems} />;
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">Your items</h2>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.key} className="flex min-h-16 items-center justify-between gap-3 rounded-2xl bg-card px-5 py-4 shadow-soft">
            <span className="min-w-0 break-words text-xl font-medium">{item.emoji} {item.name}</span>
            <span className="text-xl font-bold text-primary">₹{item.price}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EmptyItems({ template, onManageItems }: { template: ShopTemplate; onManageItems: () => void }) {
  const Icon = template.icon;
  return (
    <section className="rounded-3xl border-2 border-dashed border-input bg-card p-6 text-center shadow-soft">
      <span className={`tile-icon tile-${template.id} mx-auto grid size-16 place-items-center rounded-2xl`}>
        <Icon className="size-8" />
      </span>
      <h2 className="mt-5 text-2xl font-bold">No items yet</h2>
      <p className="mt-2 text-lg text-muted-foreground">Add your first item to start billing customers.</p>
      <button onClick={onManageItems} className={`${BIG_BUTTON} mt-6 bg-primary text-primary-foreground`}>
        <Package className="size-6" /> Add your first item
      </button>
    </section>
  );
}

export function SetupForm({ template, onDone }: { template: ShopTemplate; onDone: () => void }) {
  const { items: catalog } = useCatalog(template);
  const editableItems = catalog.filter((item) => !item.archived).map((item) => ({ id: item.key, name: item.name, price: item.price }));
  const { settings, saveSettings, buyPrices: storedBuyPrices, saveBuyPrices } = useShopStore();
  const existing = settings[template.id];
  const [shopName, setShopName] = useState(existing?.shopName ?? "");
  const [upiId, setUpiId] = useState(existing?.upiId ?? "");
  const [error, setError] = useState("");
  const [buyPrices, setBuyPrices] = useState<Record<string, string>>({});
  useEffect(() => {
    setBuyPrices(Object.fromEntries(Object.entries(storedBuyPrices(template.id)).map(([id, value]) => [id, String(value)])));
  }, [template.id]);
  const Icon = template.icon;
  const canSave = shopName.trim().length > 0 && upiId.trim().length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    if (!/^[\w.\-]+@[\w]+$/.test(upiId.trim())) return setError("Enter a valid UPI ID, like name@bank.");
    const entered = Object.entries(buyPrices).filter(([, value]) => value.trim() !== "");
    if (entered.some(([, value]) => !Number.isFinite(Number(value)) || Number(value) < 0)) return setError("Buy prices must be zero or more.");
    saveSettings(template.id, { shopName: shopName.trim(), upiId: upiId.trim() });
    if (existing) saveBuyPrices(template.id, Object.fromEntries(entered.map(([id, value]) => [id, Number(value)])));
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
      <Field
        label="Shop Name"
        helper="This name appears on your bills"
        value={shopName}
        onChange={setShopName}
        placeholder="e.g. Ravi's Salon"
      />
      <Field
        label="UPI ID"
        helper="Customers scan this to pay you"
        value={upiId}
        onChange={setUpiId}
        placeholder="e.g. ravi@okbank"
        inputMode="email"
      />
      {existing && <section className="space-y-5">
        <h2 className="text-2xl font-bold">Item prices</h2>
        {editableItems.map((item) => <div key={item.id} className="space-y-3 border-b pb-5">
          <h3 className="text-xl font-semibold">{item.name}</h3>
          <div className="grid grid-cols-2 items-end gap-4">
            <div className="space-y-2"><p className="text-lg font-semibold">Selling price (₹)</p><p className="flex h-14 items-center text-xl font-bold text-primary">₹{item.price}</p></div>
            <label className="space-y-2"><span className="block text-lg font-semibold">Buy price (₹)</span>
              <input aria-label={`${item.name} buy price (₹)`} type="number" min="0" step="0.01" inputMode="decimal"
                value={buyPrices[item.id] ?? ""} onChange={(event) => setBuyPrices((previous) => ({ ...previous, [item.id]: event.target.value }))}
                className="h-14 w-full min-w-0 rounded-2xl border-2 border-input bg-card px-3 text-xl focus:border-primary" />
            </label>
          </div>
        </div>)}
      </section>}
      {error && <p role="alert" className="text-lg font-medium text-destructive">{error}</p>}
      <Button
        type="submit"
        disabled={!canSave}
        className={`${BIG_BUTTON} bg-primary text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none`}
      >
        <Check className="size-6" /> Save
      </Button>
    </form>
  );
}

function Field(props: {
  label: string;
  helper: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  inputMode?: "email";
}) {
  const id = useId();
  return (
    <label className="block space-y-2">
      <span className="text-lg font-semibold">{props.label}</span>
      <input
        id={id}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder={props.placeholder}
        inputMode={props.inputMode}
        autoCapitalize={props.inputMode ? "none" : "words"}
        aria-describedby={`${id}-helper`}
        className="h-16 w-full rounded-2xl border-2 border-input bg-card px-5 text-xl outline-none focus:border-primary"
      />
      <span id={`${id}-helper`} className="block text-base text-muted-foreground">
        {props.helper}
      </span>
    </label>
  );
}
