import { useState } from "react";
import { ArrowRight, Ban, Check, Minus, Pencil, Plus, ReceiptText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GridEditor } from "@/components/grid-editor";
import type { ShopTemplate } from "@/data/shopTemplates";
import { useBill } from "@/lib/bill-store";
import { useCatalog } from "@/lib/cloud-store";
import { formatBillNumber } from "@/lib/cloud-repo";
import { gridItems } from "@/lib/item-catalog";
import { billTotal } from "@/lib/upi";

export const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

export function BillScreen({ template, shopName, onNext }: { template: ShopTemplate; shopName: string; onNext: () => void }) {
  const { quantities, setQuantities, number, hasDraft, items: ticketItems, openBills, activeId, selectBill, newBill, cancelOpen } = useBill(template.id);
  const { items: catalog, saveItems } = useCatalog(template);
  const [editing, setEditing] = useState(false);
  const tiles = gridItems(catalog);
  const items = ticketItems.length ? ticketItems : catalog.map((item) => ({ id: item.key, name: item.name, price: item.price }));
  const lines = items.filter((item) => (quantities[item.id] ?? 0) > 0);
  const total = billTotal(items, quantities);
  const changeQuantity = (id: string, delta: number) => {
    const next = { ...quantities };
    const quantity = (next[id] ?? 0) + delta;
    if (quantity <= 0) delete next[id]; else next[id] = quantity;
    setQuantities(next);
  };
  return <div className="space-y-4 pb-[calc(420px+env(safe-area-inset-bottom))]">
    <header className="space-y-2">
      <p className="break-words text-lg font-semibold text-primary">{shopName}</p>
      <h1 className="sr-only">New bill</h1>
      <p aria-label="Bill number" className="flex items-center gap-3 font-display text-3xl font-bold tabular-nums"><ReceiptText className="size-7 shrink-0" /> Bill No. {hasDraft ? formatBillNumber(number) : "—"}</p>
    </header>
    <div className="flex gap-2 overflow-x-auto pb-1">
      <div role="tablist" aria-label="Open bills" className="flex gap-2">{openBills.map((bill) => <Button role="tab" key={bill.id} aria-selected={activeId === bill.id} variant={activeId === bill.id ? "default" : "outline"} className="h-14 shrink-0 rounded-xl text-lg" onClick={() => selectBill(bill.id)}>#{formatBillNumber(bill.number)} {rupees(billTotal(bill.items ?? [], bill.quantities ?? {}))}</Button>)}</div>
      <Button variant="outline" onClick={newBill} className="h-14 shrink-0 rounded-xl text-lg font-bold [&_svg]:size-6"><Plus /> New bill</Button>
    </div>
    <section aria-labelledby="bill-items-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3"><h2 id="bill-items-heading" className="text-xl font-bold">Items</h2><Button variant="outline" onClick={() => setEditing(!editing)} className="h-14 rounded-xl text-lg [&_svg]:size-6">{editing ? <Check /> : <Pencil />}{editing ? "Done" : "Edit grid"}</Button></div>
      {editing ? <GridEditor items={catalog} onChange={saveItems} /> : <div className="grid grid-cols-2 gap-3">{tiles.map((item) => <Button key={item.key} variant="outline" onClick={() => changeQuantity(item.key, 1)} aria-label={`Add ${item.name}, ${rupees(item.price)}`} className="h-auto min-h-40 min-w-0 flex-col items-start justify-between whitespace-normal rounded-2xl bg-card p-4 text-left shadow-soft active:bg-accent">
        <span aria-hidden="true" className="text-4xl">{item.emoji ?? "🍦"}</span><span className="mt-2 w-full break-words text-xl font-semibold">{item.name}</span><span className="mt-3 flex w-full items-center justify-between gap-2 text-xl font-bold text-primary">{rupees(item.price)} <Plus className="size-6!" /></span>
      </Button>)}</div>}
      {!editing && tiles.length === 0 && <p className="text-lg text-muted-foreground">No items in your grid.</p>}
    </section>
    <footer className="fixed inset-x-0 bottom-[calc(89px+env(safe-area-inset-bottom))] z-10 border-t bg-card">
      <div className="mx-auto max-w-md space-y-3 px-5 py-4">
        <div className="flex items-center justify-between gap-2"><h2 className="text-xl font-bold">Current bill</h2><div className="flex gap-1">
          <Button variant="ghost" size="icon" title="Clear bill" aria-label="Clear bill" disabled={lines.length === 0} onClick={() => { if (window.confirm("Clear all items from this bill?")) setQuantities({}); }} className="size-14 [&_svg]:size-6"><Trash2 /></Button>
          <Button variant="ghost" size="icon" title="Cancel bill" aria-label="Cancel bill" disabled={!hasDraft} onClick={() => { if (window.confirm("Cancel this open bill? Its number stays in history.")) cancelOpen(); }} className="size-14 text-destructive [&_svg]:size-6"><Ban /></Button>
        </div></div>
        {lines.length === 0 ? <p className="text-lg text-muted-foreground">Your bill is empty.</p> : <ul className="max-h-[24dvh] space-y-3 overflow-y-auto overscroll-contain">{lines.map((item) => <li key={item.id} aria-label={`${item.name} bill row`} className="space-y-2 border-b pb-3">
          <p className="break-words text-lg font-semibold">{item.name}</p><div className="flex items-center justify-between gap-3"><div className="flex shrink-0 items-center">
            <Button variant="secondary" size="icon" aria-label={`Remove one ${item.name}`} onClick={() => changeQuantity(item.id, -1)} className="size-14 rounded-xl"><Minus className="size-6!" /></Button>
            <span aria-label={`${item.name} quantity`} className="min-w-10 px-1 text-center text-xl font-bold tabular-nums">{quantities[item.id]}</span>
            <Button variant="secondary" size="icon" aria-label={`Add one ${item.name}`} onClick={() => changeQuantity(item.id, 1)} className="size-14 rounded-xl"><Plus className="size-6!" /></Button></div>
            <span aria-label={`${item.name} line total`} className="min-w-0 break-all text-right text-xl font-bold tabular-nums">{rupees(item.price * (quantities[item.id] ?? 0))}</span></div>
        </li>)}</ul>}
        <div className="flex items-center justify-between gap-4"><span className="text-xl font-semibold">Total</span><output aria-label="Bill total" aria-live="polite" className="min-w-0 break-all text-right font-display text-3xl font-bold tabular-nums text-primary">{rupees(total)}</output></div>
        <Button disabled={total <= 0} onClick={onNext} className="h-14 w-full rounded-2xl text-xl font-bold disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100">Next: Show QR <ArrowRight className="size-6!" /></Button>
      </div>
    </footer>
  </div>;
}
