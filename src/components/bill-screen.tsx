import { ArrowRight, Minus, Plus, ReceiptText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ShopTemplate } from "@/data/shopTemplates";
import { useBill } from "@/lib/bill-store";
import { formatBillNumber } from "@/lib/cloud-repo";
import { billTotal } from "@/lib/upi";

export const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

export function BillScreen({ template, shopName, onNext }: { template: ShopTemplate; shopName: string; onNext: () => void }) {
  const { quantities, setQuantities, number, hasDraft } = useBill(template.id);
  const lines = template.items.filter((item) => (quantities[item.id] ?? 0) > 0);
  const total = billTotal(template.items, quantities);
  const changeQuantity = (id: string, delta: number) => {
    const next = { ...quantities };
    const quantity = (next[id] ?? 0) + delta;
    if (quantity <= 0) delete next[id];
    else next[id] = quantity;
    setQuantities(next);
  };

  return (
    <div className="space-y-8 pb-52">
      <header className="space-y-2">
        <p className="break-words text-lg font-semibold text-primary">{shopName}</p>
        <h1 className="flex items-center gap-3 font-display text-3xl font-bold">
          <ReceiptText className="size-8 shrink-0" /> New bill
        </h1>
        <p aria-label="Bill number" className="font-display text-4xl font-bold tabular-nums">
          Bill No. {hasDraft ? formatBillNumber(number) : "—"}
        </p>
        {!hasDraft && <p className="text-lg text-muted-foreground">A number is given when you add the first item.</p>}
      </header>

      <section aria-labelledby="bill-items-heading" className="space-y-4">
        <h2 id="bill-items-heading" className="text-xl font-bold">Items</h2>
        <div className="grid grid-cols-2 gap-3">
          {template.items.map((item) => (
            <Button key={item.id} variant="outline" onClick={() => changeQuantity(item.id, 1)}
              aria-label={`Add ${item.name}, ${rupees(item.price)}`}
              className="h-auto min-h-32 min-w-0 flex-col items-start justify-between whitespace-normal rounded-2xl bg-card p-4 text-left shadow-soft active:bg-accent">
              <span className="w-full break-words text-xl font-semibold">{item.name}</span>
              <span className="mt-3 flex w-full items-center justify-between gap-2 text-xl font-bold text-primary">
                {rupees(item.price)} <Plus className="size-6!" />
              </span>
            </Button>
          ))}
        </div>
        {template.items.length === 0 && <p className="text-lg text-muted-foreground">No items available.</p>}
      </section>

      <section aria-labelledby="current-bill-heading" className="space-y-4">
        <h2 id="current-bill-heading" className="text-xl font-bold">Current bill</h2>
        {lines.length === 0 ? (
          <p className="text-lg text-muted-foreground">Your bill is empty.</p>
        ) : (
          <ul className="space-y-3">
            {lines.map((item) => (
              <li key={item.id} aria-label={`${item.name} bill row`} className="rounded-2xl bg-card p-4 shadow-soft">
                <p className="break-words text-xl font-semibold">{item.name}</p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="flex shrink-0 items-center">
                    <Button variant="secondary" size="icon" aria-label={`Remove one ${item.name}`}
                      onClick={() => changeQuantity(item.id, -1)} className="size-14 rounded-xl">
                      <Minus className="size-6!" />
                    </Button>
                    <span aria-label={`${item.name} quantity`} className="min-w-10 px-1 text-center text-xl font-bold tabular-nums">{quantities[item.id]}</span>
                    <Button variant="secondary" size="icon" aria-label={`Add one ${item.name}`}
                      onClick={() => changeQuantity(item.id, 1)} className="size-14 rounded-xl">
                      <Plus className="size-6!" />
                    </Button>
                  </div>
                  <span aria-label={`${item.name} line total`} className="min-w-0 break-all text-right text-xl font-bold tabular-nums">{rupees(item.price * (quantities[item.id] ?? 0))}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Button variant="outline" disabled={lines.length === 0}
          onClick={() => { if (window.confirm("Clear all items from this bill?")) setQuantities({}); }}
          className="h-14 w-full rounded-2xl text-lg font-semibold">
          <Trash2 className="size-6!" /> Clear bill
        </Button>
      </section>

      <footer className="fixed inset-x-0 bottom-[calc(89px+env(safe-area-inset-bottom))] z-10 border-t bg-card">
        <div className="mx-auto max-w-md space-y-3 px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xl font-semibold">Total</span>
            <output aria-label="Bill total" aria-live="polite" className="min-w-0 break-all text-right font-display text-3xl font-bold tabular-nums text-primary">{rupees(total)}</output>
          </div>
          <Button disabled={total <= 0} onClick={onNext}
            className="h-14 w-full rounded-2xl text-xl font-bold disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100">
            Next: Show QR <ArrowRight className="size-6!" />
          </Button>
        </div>
      </footer>
    </div>
  );
}