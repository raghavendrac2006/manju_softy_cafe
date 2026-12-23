import { useState } from "react";
import { ArrowRight, Ban, Check, Minus, Package, Pencil, Plus, ReceiptText, ShoppingBag, ShoppingCart, Trash2, UtensilsCrossed, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GridEditor } from "@/components/grid-editor";
import { ItemPhoto } from "@/components/item-photo";
import type { ShopTemplate } from "@/data/shopTemplates";
import { useBill } from "@/lib/bill-store";
import { useCatalog } from "@/lib/cloud-store";
import { formatBillNumber } from "@/lib/cloud-repo";
import { gridItems, itemCategory, menuCategories } from "@/lib/item-catalog";
import { TAKEAWAY_CHARGE, TAKEAWAY_ID, TAKEAWAY_NAME } from "@/lib/takeaway";
import { billTotal } from "@/lib/upi";

export const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

/** Menu-board chalk colours, one per menu section in turn. */
const chalk = [
  { text: "text-brand-pink", chip: "border-brand-pink text-brand-pink" },
  { text: "text-brand-yellow", chip: "border-brand-yellow text-brand-yellow" },
  { text: "text-brand-green", chip: "border-brand-green text-brand-green" },
  { text: "text-brand-blue", chip: "border-brand-blue text-brand-blue" },
] as const;
const chalkFor = (index: number) => chalk[index % chalk.length] ?? chalk[0];

type Props = { template: ShopTemplate; shopName: string; onNext: () => void; onManageItems?: () => void };
const sectionId = (index: number) => `menu-section-${index}`;

export function BillScreen({ template, shopName, onNext, onManageItems }: Props) {
  const { quantities, setQuantities, number, hasDraft, items: ticketItems, openBills, activeId, selectBill, newBill, cancelOpen, takeaway, setTakeaway } = useBill(template.id);
  const { items: catalog, saveItems } = useCatalog(template);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const tiles = gridItems(catalog);
  const categories = menuCategories(tiles);
  const sectioned = categories.length > 1;
  const items = ticketItems.length ? ticketItems : catalog.map((item) => ({ id: item.key, name: item.name, price: item.price }));
  const lines = items.filter((item) => item.id !== TAKEAWAY_ID && (quantities[item.id] ?? 0) > 0);
  const count = lines.reduce((sum, item) => sum + (quantities[item.id] ?? 0), 0);
  const total = billTotal(items, quantities);
  const changeQuantity = (id: string, delta: number) => {
    const next = { ...quantities };
    const quantity = (next[id] ?? 0) + delta;
    if (quantity <= 0) delete next[id]; else next[id] = quantity;
    setQuantities(next);
  };
  const checkout = (withTakeaway: boolean) => { setTakeaway(withTakeaway); setAsking(false); onNext(); };
  const askOrderType = () => { setCartOpen(false); setAsking(true); };
  const jumpTo = (index: number) => document.getElementById(sectionId(index))?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  return <div className="space-y-4 pb-[calc(110px+env(safe-area-inset-bottom))]">
    <header className="space-y-1">
      <p className="sr-only">{shopName}</p>
      <h1 className="sr-only">New bill</h1>
      <p aria-label="Bill number" className="flex items-center gap-3 font-display text-3xl tabular-nums"><ReceiptText className="size-7 shrink-0 text-brand-yellow" /> Bill No. {hasDraft ? formatBillNumber(number) : "—"}</p>
    </header>
    <div className="flex gap-2 overflow-x-auto pb-1">
      <div role="tablist" aria-label="Open bills" className="flex gap-2">{openBills.map((bill) => <Button role="tab" key={bill.id} aria-selected={activeId === bill.id} variant={activeId === bill.id ? "default" : "outline"} className="h-14 shrink-0 rounded-xl text-lg" onClick={() => selectBill(bill.id)}>#{formatBillNumber(bill.number)} {rupees(billTotal(bill.items ?? [], bill.quantities ?? {}))}</Button>)}</div>
      <Button variant="outline" onClick={newBill} className="h-14 shrink-0 rounded-xl text-lg font-bold [&_svg]:size-6"><Plus /> New bill</Button>
    </div>
    <section aria-labelledby="bill-items-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3"><h2 id="bill-items-heading" className="text-2xl">Menu</h2><Button variant="outline" onClick={() => setEditing(!editing)} className="h-14 rounded-xl text-lg [&_svg]:size-6">{editing ? <Check /> : <Pencil />}{editing ? "Done" : "Edit grid"}</Button></div>
      {!editing && sectioned && <nav aria-label="Menu categories" className="sticky top-0 z-[5] -mx-5 flex gap-2 overflow-x-auto bg-background px-5 py-2">
        {categories.map((name, index) => <button key={name} type="button" onClick={() => jumpTo(index)}
          className={`h-14 shrink-0 cursor-pointer rounded-full border-2 border-dashed px-5 text-lg font-bold active:bg-accent ${chalkFor(index).chip}`}>{name}</button>)}
      </nav>}
      {editing ? <GridEditor items={catalog} onChange={saveItems} /> : categories.map((category, index) => <section key={category} id={sectionId(index)} aria-label={sectioned ? category : undefined} className="scroll-mt-20 space-y-3">
        {sectioned && <h3 className={`font-display text-2xl ${chalkFor(index).text}`}>{category}</h3>}
        <div className="grid grid-cols-2 gap-3">{tiles.filter((item) => itemCategory(item) === category).map((item) => {
          const inCart = quantities[item.key] ?? 0;
          return <Button key={item.key} variant="outline" onClick={() => changeQuantity(item.key, 1)} aria-label={`Add ${item.name}, ${rupees(item.price)}`} className="relative h-auto min-h-44 min-w-0 flex-col items-stretch justify-start gap-0 overflow-hidden whitespace-normal rounded-2xl border-2 bg-card p-0 text-left shadow-soft active:scale-[0.98] active:bg-accent">
            <ItemPhoto src={item.imageUrl} emoji={item.emoji ?? "🍦"} className="h-24 w-full" />
            {inCart > 0 && <span aria-hidden="true" className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-brand-yellow text-lg font-bold tabular-nums text-primary-foreground shadow-soft">{inCart}</span>}
            <span className="flex flex-1 flex-col justify-between gap-2 p-3">
              <span className="w-full break-words text-lg font-semibold leading-snug">{item.name}</span>
              <span className={`flex w-full items-center justify-between gap-2 font-display text-2xl ${chalkFor(index).text}`}>{rupees(item.price)} <Plus className="size-6!" /></span>
            </span>
          </Button>;
        })}</div>
      </section>)}
      {!editing && tiles.length === 0 && <div className="space-y-4 rounded-3xl border-2 border-dashed border-input p-6 text-center">
        <p className="text-lg text-muted-foreground">No items in your grid.</p>
        {onManageItems && <Button onClick={onManageItems} className="h-14 w-full rounded-2xl text-lg font-bold [&_svg]:size-6"><Package /> Add your first item</Button>}
      </div>}
    </section>
    <footer className="fixed inset-x-0 bottom-[calc(89px+env(safe-area-inset-bottom))] z-10 border-t-2 border-dashed bg-card">
      <div className="mx-auto flex max-w-md items-center gap-3 px-5 py-3">
        <Button variant="secondary" onClick={() => setCartOpen(true)} aria-label={`View cart, ${count} ${count === 1 ? "item" : "items"}`} className="relative size-14 shrink-0 rounded-2xl p-0 [&_svg]:size-7!">
          <ShoppingCart />
          <span aria-hidden="true" className="absolute -right-2 -top-2 grid h-7 min-w-7 place-items-center rounded-full bg-brand-yellow px-1 text-base font-bold tabular-nums text-primary-foreground">{count}</span>
        </Button>
        <p className="min-w-0 flex-1 leading-tight"><span className="block text-base text-muted-foreground">{count} {count === 1 ? "item" : "items"}</span>
          <output aria-label="Bill total" aria-live="polite" className="block break-all font-display text-3xl tabular-nums text-brand-yellow">{rupees(total)}</output></p>
        <Button disabled={total <= 0} onClick={askOrderType} className="h-14 shrink-0 rounded-2xl px-5 text-xl font-bold disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100">Checkout <ArrowRight className="size-6!" /></Button>
      </div>
    </footer>
    <Sheet open={cartOpen} onOpenChange={setCartOpen}>
      <SheetContent side="bottom" className="mx-auto flex max-h-[85dvh] max-w-md flex-col gap-4 rounded-t-3xl border-2 border-dashed p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] [&>button]:right-2 [&>button]:top-2 [&>button]:grid [&>button]:size-14 [&>button]:place-items-center [&>button_svg]:size-6">
        <SheetHeader className="text-left"><SheetTitle className="font-display text-3xl font-normal">Current bill</SheetTitle>
          <SheetDescription className="text-lg">{hasDraft ? `Bill No. ${formatBillNumber(number)}` : "No bill started yet"}</SheetDescription></SheetHeader>
        {lines.length === 0 ? <p className="text-lg text-muted-foreground">Your cart is empty. Tap an item to add it.</p> : <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain">{lines.map((item) => <li key={item.id} aria-label={`${item.name} bill row`} className="flex items-center gap-2 border-b pb-2">
          <p className="min-w-0 flex-1 break-words text-lg font-semibold leading-snug">{item.name}</p>
          <div className="flex shrink-0 items-center">
            <Button variant="secondary" size="icon" aria-label={`Remove one ${item.name}`} onClick={() => changeQuantity(item.id, -1)} className="size-14 rounded-xl"><Minus className="size-6!" /></Button>
            <span aria-label={`${item.name} quantity`} className="min-w-9 px-1 text-center text-xl font-bold tabular-nums">{quantities[item.id]}</span>
            <Button variant="secondary" size="icon" aria-label={`Add one ${item.name}`} onClick={() => changeQuantity(item.id, 1)} className="size-14 rounded-xl"><Plus className="size-6!" /></Button></div>
          <span aria-label={`${item.name} line total`} className="min-w-14 shrink-0 text-right text-xl font-bold tabular-nums">{rupees(item.price * (quantities[item.id] ?? 0))}</span>
        </li>)}
          {takeaway && <li aria-label={`${TAKEAWAY_NAME} bill row`} className="flex items-center justify-between gap-3 pb-1">
            <p className="flex items-center gap-2 text-lg font-semibold"><ShoppingBag className="size-6 shrink-0 text-brand-blue" /> {TAKEAWAY_NAME}</p>
            <span className="flex items-center gap-1"><span aria-label={`${TAKEAWAY_NAME} line total`} className="text-xl font-bold tabular-nums">{rupees(TAKEAWAY_CHARGE)}</span>
              <Button variant="ghost" size="icon" title="Change to dine in" aria-label="Remove takeaway charge" onClick={() => setTakeaway(false)} className="size-14 [&_svg]:size-6"><X /></Button></span>
          </li>}
        </ul>}
        <div className="flex items-center justify-between gap-4"><span className="text-xl font-semibold">Total</span><span aria-label="Cart total" className="min-w-0 break-all text-right font-display text-4xl tabular-nums text-brand-yellow">{rupees(total)}</span></div>
        <Button disabled={total <= 0} onClick={askOrderType} className="h-14 w-full shrink-0 rounded-2xl text-xl font-bold disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100">Checkout <ArrowRight className="size-6!" /></Button>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" disabled={lines.length === 0} onClick={() => { if (window.confirm("Clear all items from this bill?")) setQuantities({}); }} className="h-14 rounded-2xl text-lg [&_svg]:size-6"><Trash2 /> Clear bill</Button>
          <Button variant="outline" disabled={!hasDraft} onClick={() => { if (window.confirm("Cancel this open bill? Its number stays in history.")) { cancelOpen(); setCartOpen(false); } }} className="h-14 rounded-2xl text-lg text-destructive [&_svg]:size-6"><Ban /> Cancel bill</Button>
        </div>
      </SheetContent>
    </Sheet>
    <Dialog open={asking} onOpenChange={setAsking}>
      <DialogContent className="max-w-sm gap-5 rounded-3xl border-2 border-dashed p-6">
        <DialogHeader><DialogTitle className="text-center font-display text-3xl font-normal">Dine in or Takeaway?</DialogTitle>
          <DialogDescription className="text-center text-lg">Takeaway adds a {rupees(TAKEAWAY_CHARGE)} charge to the bill.</DialogDescription></DialogHeader>
        <Button autoFocus onClick={() => checkout(false)} className="h-20 w-full rounded-2xl text-2xl font-bold [&_svg]:size-7!"><UtensilsCrossed /> Dine in</Button>
        <Button variant="outline" onClick={() => checkout(true)} className="h-20 w-full rounded-2xl border-2 text-2xl font-bold [&_svg]:size-7!"><ShoppingBag /> Takeaway +{rupees(TAKEAWAY_CHARGE)}</Button>
      </DialogContent>
    </Dialog>
  </div>;
}
