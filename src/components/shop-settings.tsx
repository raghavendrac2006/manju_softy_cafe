import { useEffect, useId, useState } from "react";
import { Check, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ShopTemplate } from "@/data/shopTemplates";
import { useShopStore } from "@/lib/shop-store";
import { useCatalog } from "@/lib/cloud-store";
import { isValidMoney, isValidUpiId, roundMoney } from "@/lib/validation";

const BIG_BUTTON =
  "flex h-16 w-full items-center justify-center gap-2 rounded-2xl text-xl font-bold shadow-soft transition active:scale-[0.98]";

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

/** With fixedName the shop name is not asked (this app is for one shop) and only the UPI ID is edited. */
export function SetupForm({ template, onDone, fixedName }: { template: ShopTemplate; onDone: () => void; fixedName?: string }) {
  const { items: catalog } = useCatalog(template);
  const editableItems = catalog.filter((item) => !item.archived).map((item) => ({ id: item.key, name: item.name, price: item.price }));
  const { settings, saveSettings, buyPrices: storedBuyPrices, saveBuyPrices } = useShopStore();
  const existing = settings[template.id];
  const [shopName, setShopName] = useState(fixedName ?? existing?.shopName ?? "");
  const [upiId, setUpiId] = useState(existing?.upiId ?? "");
  const [error, setError] = useState("");
  const [buyPrices, setBuyPrices] = useState<Record<string, string>>({});
  useEffect(() => {
    setBuyPrices(Object.fromEntries(Object.entries(storedBuyPrices(template.id)).map(([id, value]) => [id, String(value)])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template.id]);
  const Icon = template.icon;
  const canSave = shopName.trim().length > 0 && upiId.trim().length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    if (!isValidUpiId(upiId)) return setError("Enter a valid UPI ID, like name@bank.");
    const entered = Object.entries(buyPrices).filter(([, value]) => value.trim() !== "");
    if (entered.some(([, value]) => !isValidMoney(Number(value)))) return setError("Buy prices must be zero or more.");
    saveSettings(template.id, { shopName: shopName.trim(), upiId: upiId.trim() });
    if (existing && !fixedName) saveBuyPrices(template.id, Object.fromEntries(entered.map(([id, value]) => [id, roundMoney(Number(value))])));
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-8">
      {fixedName ? <header className="space-y-2">
        <h2 className="text-3xl">UPI ID</h2>
        <p className="text-lg text-muted-foreground">Payments from the bill QR go to this UPI ID.</p>
      </header> : <>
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
        maxLength={120}
      />
      </>}
      <Field
        label="UPI ID"
        helper="Customers scan this to pay you"
        value={upiId}
        onChange={setUpiId}
        placeholder="e.g. manju@okbank"
        inputMode="email"
        maxLength={120}
      />
      {existing && !fixedName && <section className="space-y-5">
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
  maxLength?: number;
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
        maxLength={props.maxLength}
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
