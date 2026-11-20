import { useEffect, useState } from "react";
import { Check, Pencil, Plus, ReceiptText, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { rupees } from "@/components/bill-screen";
import type { PaidBill } from "@/lib/paid-history";
import { addExpense, categories, deleteExpense, localDate, ownerSummary, readExpenses, validDate, type Expense } from "@/lib/owner-data";

const big = "h-16 w-full rounded-2xl text-xl font-bold [&_svg]:size-6!";
const field = "h-16 w-full min-w-0 rounded-2xl border-2 border-input bg-card px-4 text-xl outline-none focus:border-primary";

export function OwnerScreen({ shopType, shopName, bills, onEdit }: { shopType: string; shopName: string; bills: PaidBill[]; onEdit: () => void }) {
  const [now, setNow] = useState<Date | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [adding, setAdding] = useState(false);
  const [stored, setStored] = useState(true);
  useEffect(() => {
    setExpenses(readExpenses(shopType));
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, [shopType]);
  if (!now) return null;
  const summary = ownerSummary(bills, expenses, now);
  return <div className="space-y-8">
    <header className="space-y-2">
      <p className="break-words text-lg font-semibold text-primary">{shopName}</p>
      <h1 className="font-display text-3xl font-bold">Profit &amp; Expenses</h1>
      <p className="text-lg text-muted-foreground">{now.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</p>
    </header>
    <dl className="grid grid-cols-2 gap-x-5 gap-y-7 border-y py-6">
      {[["Sales", summary.sales], ["Cost of items sold", summary.cost], ["Expenses", summary.expenses]].map(([label, value]) =>
        <div key={label} className="min-w-0 space-y-2"><dt className="text-lg font-semibold">{label}</dt><dd aria-label={String(label)} className="break-all font-display text-3xl font-bold tabular-nums">{rupees(Number(value))}</dd></div>)}
      <div className="col-span-2 space-y-2 border-t pt-6"><dt className="text-xl font-semibold">Estimated profit</dt>
        <dd aria-label="Estimated profit" className={`break-all font-display text-5xl font-bold tabular-nums ${summary.profit > 0 ? "text-profit-positive" : summary.profit < 0 ? "text-destructive" : "text-foreground"}`}>{rupees(summary.profit)}</dd>
      </div>
    </dl>
    {summary.missingBuyPrice && <section role="note" className="space-y-4 border-l-4 border-input pl-4">
      <p className="text-lg font-medium">Some items have no buy price, so profit may be higher than it really is.</p>
      <Button onClick={onEdit} variant="outline" className={big}><Pencil /> Edit shop details</Button>
    </section>}
    <section className="space-y-5">
      <h2 className="text-2xl font-bold">Expenses</h2>
      {adding ? <ExpenseForm today={localDate(now)} onCancel={() => setAdding(false)} onSave={(expense) => {
        const result = addExpense(shopType, expense); setExpenses(result.expenses); setStored(result.stored); setAdding(false);
      }} /> : <Button className={big} onClick={() => setAdding(true)}><Plus /> Add expense</Button>}
      {!stored && <p role="alert" className="text-lg text-destructive">This device could not save your expense changes. They are available until you reload.</p>}
      {summary.todaysExpenses.length === 0 ? <div className="space-y-3 py-6 text-center"><ReceiptText className="mx-auto size-12 text-muted-foreground" /><p className="text-xl font-semibold">No expenses added today.</p></div>
        : <ul className="space-y-4">{summary.todaysExpenses.map((expense) => <li key={expense.id} className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-soft">
          <div className="min-w-0 flex-1"><p className="text-xl font-semibold">{expense.category}</p>{expense.note && <p className="break-words text-lg text-muted-foreground">{expense.note}</p>}<p className="break-all text-xl font-bold tabular-nums">{rupees(expense.amount)}</p></div>
          <Button variant="outline" aria-label={`Delete ${expense.category} expense`} title="Delete expense" className="size-14 shrink-0 text-destructive [&_svg]:size-6!" onClick={() => {
            if (!window.confirm(`Delete this ${expense.category} expense of ${rupees(expense.amount)}?`)) return;
            const result = deleteExpense(shopType, expense.id); setExpenses(result.expenses); setStored(result.stored);
          }}><Trash2 /></Button>
        </li>)}</ul>}
    </section>
  </div>;
}

function ExpenseForm({ today, onSave, onCancel }: { today: string; onSave: (expense: Expense) => void; onCancel: () => void }) {
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<Expense["category"]>("Milk");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today);
  const valid = Number.isFinite(Number(amount)) && Number(amount) > 0 && validDate(date);
  return <form className="space-y-5 border-y py-5" onSubmit={(event) => {
    event.preventDefault(); if (!valid) return;
    onSave({ id: crypto.randomUUID(), amount: Number(amount), category, note: note.trim(), date });
  }}>
    <label className="block space-y-2"><span className="text-lg font-semibold">Amount (₹)</span><input autoFocus type="number" inputMode="decimal" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} className={field} /></label>
    <label className="block space-y-2"><span className="text-lg font-semibold">Category</span><select aria-label="Category" className={field} value={category} onChange={(event) => {
      const chosen = categories.find((value) => value === event.target.value); if (chosen) setCategory(chosen);
    }}>{categories.map((value) => <option key={value}>{value}</option>)}</select></label>
    <label className="block space-y-2"><span className="text-lg font-semibold">Note (optional)</span><input value={note} onChange={(event) => setNote(event.target.value)} className={field} /></label>
    <label className="block space-y-2"><span className="text-lg font-semibold">Date</span><input type="date" required value={date} onChange={(event) => setDate(event.target.value)} className={field} /></label>
    <Button type="submit" disabled={!valid} className={big}><Check /> Save</Button>
    <Button type="button" variant="outline" onClick={onCancel} className={big}><X /> Cancel</Button>
  </form>;
}