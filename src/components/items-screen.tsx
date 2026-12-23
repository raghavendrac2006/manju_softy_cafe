import { useState } from "react";
import { Archive, Check, Pencil, Plus, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ShopTemplate } from "@/data/shopTemplates";
import type { ItemRow } from "@/lib/cloud-repo";
import { useCatalog } from "@/lib/cloud-store";
import { itemCategory, menuCategories, otherCategory, snackEmojis } from "@/lib/item-catalog";
import { ItemPhoto } from "@/components/item-photo";
import { isSafeImageUrl, isValidMoney, roundMoney } from "@/lib/validation";

const big = "h-14 w-full rounded-xl text-lg font-semibold [&_svg]:size-6";
const field = "h-14 w-full min-w-0 rounded-xl border-2 border-input bg-card px-4 text-xl focus:border-primary";

export function ItemsScreen({ template }: { template: ShopTemplate }) {
  const { items, saveItems } = useCatalog(template);
  const [editing, setEditing] = useState<ItemRow | null>(null);
  const [adding, setAdding] = useState(false);
  const change = (item: ItemRow) => saveItems(items.map((row) => row.key === item.key ? item : row));
  return <div className="space-y-6">
    <header><h1 className="text-4xl">Manage items</h1></header>
    {adding || editing ? <ItemForm key={editing?.key ?? "new"} item={editing} categories={[...new Set([...menuCategories(items), otherCategory])]} onCancel={() => { setAdding(false); setEditing(null); }} onSave={(item) => {
      if (editing) change(item); else saveItems([...items, { ...item, order: items.length }]);
      setAdding(false); setEditing(null);
    }} /> : <Button onClick={() => setAdding(true)} className={big}><Plus /> Add item</Button>}
    {[false, true].map((archived) => <section key={String(archived)} className="space-y-3" aria-label={archived ? "Archived" : "Active items"}>
      <h2 className="text-xl font-bold">{archived ? "Archived" : "Items"}</h2>
      {items.filter((item) => Boolean(item.archived) === archived).length === 0 && <p className="text-lg text-muted-foreground">{archived ? "No archived items." : "No items yet."}</p>}
      <ul className="space-y-3">{items.filter((item) => Boolean(item.archived) === archived).map((item) => <li key={item.key} className="rounded-xl border bg-card p-4">
        <div className="flex items-start gap-3"><ItemPhoto src={item.imageUrl} emoji={item.emoji ?? "🍦"} className="size-20 shrink-0 rounded-xl text-4xl" /><div className="min-w-0 flex-1">
          <h3 className="break-words text-xl font-bold">{item.name}</h3><p className="text-base text-brand-blue">{itemCategory(item)}</p><p className="text-lg">Selling: ₹{item.price.toLocaleString("en-IN")}</p><p className="text-lg text-muted-foreground">Buy: {item.buyPrice === null ? "Not set" : `₹${item.buyPrice.toLocaleString("en-IN")}`}</p>
        </div></div>
        <div className="mt-4 flex gap-2">{archived ? <Button variant="outline" className={big} aria-label={`Restore ${item.name}`} onClick={() => change({ ...item, archived: false })}><RotateCcw /> Restore</Button> : <>
          <Button variant="outline" className="h-14 flex-1 rounded-xl text-lg [&_svg]:size-6" onClick={() => { setEditing(item); setAdding(false); }} aria-label={`Edit ${item.name}`}><Pencil /> Edit</Button>
          <Button variant="outline" className="h-14 flex-1 rounded-xl text-lg text-destructive [&_svg]:size-6" aria-label={`Archive ${item.name}`} onClick={() => { if (window.confirm(`Archive ${item.name}? Past bills stay unchanged.`)) change({ ...item, archived: true }); }}><Archive /> Archive</Button>
        </>}</div>
      </li>)}</ul>
    </section>)}
  </div>;
}

function ItemForm({ item, categories, onSave, onCancel }: { item: ItemRow | null; categories: string[]; onSave: (item: ItemRow) => void; onCancel: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [price, setPrice] = useState(item ? String(item.price) : "");
  const [buy, setBuy] = useState(item?.buyPrice == null ? "" : String(item.buyPrice));
  const [emoji, setEmoji] = useState(item?.emoji ?? "🍦");
  const [category, setCategory] = useState(item ? itemCategory(item) : categories[0] ?? otherCategory);
  const [imageUrl, setImageUrl] = useState(item?.imageUrl ?? "");
  const cleanUrl = imageUrl.trim();
  const safeUrl = isSafeImageUrl(cleanUrl);
  const valid = name.trim().length > 0 && price.trim() !== "" && isValidMoney(Number(price)) && (buy === "" || isValidMoney(Number(buy))) && safeUrl;
  return <form className="space-y-5 border-y py-5" onSubmit={(event) => { event.preventDefault(); if (valid) onSave({ ...item, key: item?.key ?? crypto.randomUUID(), name: name.trim(), price: roundMoney(Number(price)), buyPrice: buy === "" ? null : roundMoney(Number(buy)), emoji, category, imageUrl: cleanUrl }); }}>
    <h2 className="text-2xl font-bold">{item ? "Edit item" : "Add item"}</h2>
    <label className="block space-y-2"><span className="text-lg font-semibold">Item name</span><input autoFocus required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className={field} /></label>
    <label className="block space-y-2"><span className="text-lg font-semibold">Selling price (₹)</span><input required type="number" min="0" step="0.01" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} className={field} /></label>
    <label className="block space-y-2"><span className="text-lg font-semibold">Buy price (₹) (optional)</span><input type="number" min="0" step="0.01" inputMode="decimal" value={buy} onChange={(event) => setBuy(event.target.value)} className={field} /></label>
    <label className="block space-y-2"><span className="text-lg font-semibold">Category</span><select aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value)} className={field}>{categories.map((value) => <option key={value}>{value}</option>)}</select></label>
    <label className="block space-y-2"><span className="text-lg font-semibold">Photo link (optional)</span><input type="url" inputMode="url" placeholder="https://…" maxLength={500} value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} className={field} />
      {!safeUrl ? <span role="alert" className="block text-base font-medium text-destructive">Photo link must start with https://.</span>
        : <span className="block text-base text-muted-foreground">Paste a link to a photo. If it does not load, the emoji is shown instead.</span>}</label>
    <ItemPhoto src={imageUrl.trim() || undefined} emoji={emoji} className="h-32 w-full rounded-xl" />
    <fieldset className="space-y-3"><legend className="text-lg font-semibold">Emoji (shown if the photo does not load)</legend><div className="grid grid-cols-4 gap-2 min-[380px]:grid-cols-5">{snackEmojis.map((value) => <Button key={value} type="button" aria-label={`Choose ${value}`} aria-pressed={emoji === value} variant={emoji === value ? "default" : "outline"} className="h-14 min-w-0 rounded-lg p-0 text-3xl" onClick={() => setEmoji(value)}>{value}</Button>)}</div></fieldset>
    <Button type="submit" disabled={!valid} className={big}><Check /> Save item</Button>
    <Button type="button" variant="outline" onClick={onCancel} className={big}><X /> Cancel</Button>
  </form>;
}