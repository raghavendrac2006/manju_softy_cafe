import { useEffect, useRef, useState } from "react";
import { Ban, Check, Copy, Download, Pencil, Plus, ReceiptText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { rupees } from "@/components/bill-screen";
import type { PaidBill } from "@/lib/paid-history";
import { categories, dailySummaryText, localDate, ownerSummary, topItemsToday, validDate, weeklySummary, type Expense, type ExpenseFrequency } from "@/lib/owner-data";
import { dueSoonRestockNames } from "@/lib/expense-name-stats";
import { matchingExpenseNames } from "@/lib/item-catalog";
import { billsToCsv, downloadCsv, expensesToCsv } from "@/lib/export-csv";
import type { ExpenseName } from "@/lib/cloud-repo";
import { isValidMoney, roundMoney } from "@/lib/validation";

const big = "h-16 w-full rounded-2xl text-xl font-bold [&_svg]:size-6!";
const field = "h-16 w-full min-w-0 rounded-2xl border-2 border-input bg-card px-4 text-xl outline-none focus:border-primary";

type OwnerProps = {
  shopType: string; shopName: string; bills: PaidBill[]; onEdit: () => void;
  expenses: Expense[]; expenseNames: string[];
  nameStats?: ExpenseName[];
  onAddExpense: (expense: Omit<Expense, "status">) => void; onVoidExpense: (id: string) => void;
};

export function OwnerScreen({ shopType, shopName, bills, onEdit, expenses, expenseNames, nameStats = [], onAddExpense, onVoidExpense }: OwnerProps) {
  const [now, setNow] = useState<Date | null>(null);
  const [adding, setAdding] = useState(false);
  const [period, setPeriod] = useState<"today" | "week">("today");
  const [copied, setCopied] = useState(false);
  const [copying, setCopying] = useState(false);
  const [fallbackText, setFallbackText] = useState("");
  const [restockDismissed, setRestockDismissed] = useState(false);
  const copyField = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2_000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    if (!fallbackText || !copyField.current) return;
    copyField.current.focus();
    copyField.current.select();
    copyField.current.setSelectionRange(0, fallbackText.length);
  }, [fallbackText]);
  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, [shopType]);
  if (!now) return null;
  const today = ownerSummary(bills, expenses, now);
  const week = weeklySummary(bills, expenses, now);
  const summary = period === "today" ? today : week;
  const top = topItemsToday(bills, now);
  const dueSoon = restockDismissed ? [] : dueSoonRestockNames(expenses, now);
  const monthPrefix = localDate(now).slice(0, 7);
  const exportCsv = () => {
    const monthBills = bills.filter((bill) => localDate(new Date(bill.paidAt)).startsWith(monthPrefix));
    const monthExpenses = expenses.filter((expense) => expense.date.startsWith(monthPrefix));
    downloadCsv(`manju-bills-${monthPrefix}.csv`, billsToCsv(monthBills));
    downloadCsv(`manju-expenses-${monthPrefix}.csv`, expensesToCsv(monthExpenses));
  };
  const copySummary = async () => {
    setCopying(true); setCopied(false); setFallbackText("");
    const text = dailySummaryText(shopName, bills, expenses, now);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setFallbackText(text);
    } finally { setCopying(false); }
  };
  return <div className="space-y-8">
    <header className="space-y-2">
      <p className="break-words text-lg font-semibold text-primary">{shopName}</p>
      <h1 className="font-display text-3xl font-bold">Profit &amp; Expenses</h1>
      <p className="text-lg text-muted-foreground">{now.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</p>
    </header>
    <div role="group" aria-label="Summary period" className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-2">
      <Button aria-pressed={period === "today"} variant={period === "today" ? "default" : "ghost"} className={big} onClick={() => setPeriod("today")}>Today</Button>
      <Button aria-pressed={period === "week"} variant={period === "week" ? "default" : "ghost"} className={big} onClick={() => setPeriod("week")}>Last 7 days</Button>
    </div>
    <dl className="grid grid-cols-2 gap-x-5 gap-y-7 border-y py-6">
      {[["Sales", summary.sales], ["Cost of items sold", summary.cost], ["Expenses", summary.expenses]].map(([label, value]) =>
        <div key={label} className="min-w-0 space-y-2"><dt className="text-lg font-semibold">{label}</dt><dd aria-label={String(label)} className="break-all font-display text-3xl font-bold tabular-nums">{rupees(Number(value))}</dd></div>)}
      {period === "today" && (
        <div className="min-w-0 space-y-2">
          <dt className="text-lg font-semibold">Cash left today</dt>
          <dd aria-label="Cash left today" className={`break-all font-display text-3xl font-bold tabular-nums ${today.cashLeft > 0 ? "text-profit-positive" : today.cashLeft < 0 ? "text-destructive" : "text-foreground"}`}>{rupees(today.cashLeft)}</dd>
        </div>
      )}
      <div className="col-span-2 space-y-2 border-t pt-6"><dt className="text-xl font-semibold">Estimated profit</dt>
        <dd aria-label="Estimated profit" className={`break-all font-display text-5xl font-bold tabular-nums ${summary.profit > 0 ? "text-profit-positive" : summary.profit < 0 ? "text-destructive" : "text-foreground"}`}>{rupees(summary.profit)}</dd>
        {period === "today" && (
          <p className="text-base text-muted-foreground">Cash left counts today&apos;s full spending; Estimated profit spreads weekly (÷7) and monthly (÷30) buys.</p>
        )}
      </div>
    </dl>
    <Button variant="outline" className={big} onClick={exportCsv}><Download /> Download Excel / CSV</Button>
    {period === "week" ? <section className="space-y-5" aria-label="Daily breakdown">
      <h2 className="text-2xl font-bold">Last 7 days</h2>
      <ul className="divide-y">{week.days.map((day) => <li key={localDate(day.date)} className="space-y-3 py-5">
        <h3 className="text-xl font-bold">{day.date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</h3>
        <dl className="grid grid-cols-2 gap-5 text-lg">
          <div className="min-w-0"><dt className="text-muted-foreground">Sales</dt><dd className="break-all text-2xl font-bold tabular-nums">{rupees(day.sales)}</dd></div>
          <div className="min-w-0"><dt className="text-muted-foreground">Estimated profit</dt><dd className={`break-all text-2xl font-bold tabular-nums ${day.profit > 0 ? "text-profit-positive" : day.profit < 0 ? "text-destructive" : "text-foreground"}`}>{rupees(day.profit)}</dd></div>
        </dl>
      </li>)}</ul>
    </section> : <>
    {today.missingBuyPrice && <section role="note" className="space-y-4 border-l-4 border-input pl-4">
      <p className="text-lg font-medium">Some items have no buy price, so profit may be higher than it really is.</p>
      <Button onClick={onEdit} variant="outline" className={big}><Pencil /> Add buy prices</Button>
    </section>}
    <section className="space-y-5">
      <h2 className="text-2xl font-bold">Top items today</h2>
      {top.length === 0 ? <p className="py-4 text-xl font-semibold">No items sold yet today.</p> : <ol className="divide-y">{top.map((item) =>
        <li key={item.name} className="flex items-center justify-between gap-4 py-4">
          <div className="min-w-0"><p className="break-words text-xl font-semibold">{item.name}</p><p className="text-lg text-muted-foreground">{item.quantity} sold</p></div>
          <p className="min-w-0 break-all text-2xl font-bold tabular-nums">{rupees(item.sales)}</p>
        </li>)}</ol>}
      <Button className={big} onClick={copySummary} disabled={copying}>{copied ? <Check /> : <Copy />}{copied ? "Copied ✓" : "Copy daily summary"}</Button>
      <span role="status" className="sr-only">{copied ? "Copied ✓" : ""}</span>
      {fallbackText && <div className="space-y-3">
        <p className="text-lg">Select and copy this daily summary.</p>
        <textarea ref={copyField} aria-label="Daily summary to copy" readOnly value={fallbackText} onFocus={(event) => event.currentTarget.select()} className="min-h-80 w-full rounded-2xl border-2 border-input bg-card p-4 text-lg" />
        <Button variant="outline" className={big} onClick={() => {
          if (!copyField.current) return;
          copyField.current.focus(); copyField.current.select();
          try { if (document.execCommand("copy")) { setFallbackText(""); setCopied(true); } } catch { /* Keep selected text available for manual copying. */ }
        }}><Copy /> Copy selected text</Button>
      </div>}
    </section>
    <section className="space-y-5">
      <h2 className="text-2xl font-bold">Expenses</h2>
      {dueSoon.length > 0 && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-brand-yellow bg-card px-4 py-3">
          <p className="text-lg font-semibold">Time to check: {dueSoon.join(", ")}</p>
          <Button type="button" variant="ghost" size="icon" aria-label="Dismiss restock reminder" onClick={() => setRestockDismissed(true)} className="size-10 shrink-0"><X className="size-5!" /></Button>
        </div>
      )}
      {adding ? <ExpenseForm today={localDate(now)} names={expenseNames} stats={nameStats} onCancel={() => setAdding(false)} onSave={(expense) => {
        onAddExpense(expense); setAdding(false);
      }} /> : <Button className={big} onClick={() => setAdding(true)}><Plus /> Add expense</Button>}
      {today.todaysExpenses.length === 0 ? <div className="space-y-3 py-6 text-center"><ReceiptText className="mx-auto size-12 text-muted-foreground" /><p className="text-xl font-semibold">No expenses added today.</p></div>
        : <ul className="space-y-4">{today.todaysExpenses.map((expense) => {
          const isVoid = expense.status === "void";
          const freq = expense.frequency && expense.frequency !== "daily" ? expense.frequency[0]!.toUpperCase() + expense.frequency.slice(1) : "";
          return <li key={expense.id} className={`flex items-center gap-3 rounded-2xl bg-card p-4 shadow-soft ${isVoid ? "opacity-70" : ""}`}>
          <div className="min-w-0 flex-1"><p className="break-words text-xl font-semibold">{expense.name || expense.category}</p>{(expense.name || freq) && <p className="text-lg text-muted-foreground">{[expense.name ? expense.category : "", freq].filter(Boolean).join(" · ")}</p>}{expense.note && <p className="break-words text-lg text-muted-foreground">{expense.note}</p>}
            <p className={`break-all text-xl font-bold tabular-nums ${isVoid ? "line-through" : ""}`}>{rupees(expense.amount)}</p>
            {isVoid && <p className="text-lg font-semibold text-muted-foreground">Void</p>}</div>
          {!isVoid && <Button variant="outline" aria-label={`Void ${expense.category} expense`} title="Void expense" className="h-14 shrink-0 px-4 text-lg text-destructive [&_svg]:size-6!" onClick={() => {
            if (!window.confirm(`Void this ${expense.category} expense of ${rupees(expense.amount)}? It stays listed but won't count in totals.`)) return;
            onVoidExpense(expense.id);
          }}><Ban /> Void</Button>}
        </li>; })}</ul>}
    </section>
    </>}
  </div>;
}

function ExpenseForm({ today, names, stats, onSave, onCancel }: { today: string; names: string[]; stats: ExpenseName[]; onSave: (expense: Expense) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState(false);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>("Milk");
  const [frequency, setFrequency] = useState<ExpenseFrequency>("daily");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today);
  const valid = isValidMoney(Number(amount), { min: 0.01 }) && validDate(date);
  const candidates = [...stats, ...names.filter((value) => !stats.some((entry) => entry.name === value)).map((value) => ({ name: value, lastAmount: 0, category: categories.includes(value as "Milk") ? value : "Other", count: 0, total: 0 }))];
  const suggestions = chosen ? [] : matchingExpenseNames(candidates, name);
  return <form className="space-y-5 border-y py-5" onSubmit={(event) => {
    event.preventDefault(); if (!valid) return;
    const canonical = candidates.find((entry) => entry.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase())?.name;
    onSave({ id: crypto.randomUUID(), amount: roundMoney(Number(amount)), category, frequency, note: note.trim(), date, name: canonical ?? (name.trim() || category) });
  }}>
    <label className="block space-y-2"><span className="text-lg font-semibold">Expense name</span><input autoFocus maxLength={60} value={name} autoComplete="off" onChange={(event) => { setName(event.target.value); setChosen(false); }} aria-controls="expense-suggestions" className={field} /></label>
    {suggestions.length > 0 && <ul id="expense-suggestions" aria-label="Expense name suggestions" className="divide-y border-y">{suggestions.map((entry) => <li key={entry.name}><Button variant="ghost" type="button" className="h-auto min-h-20 w-full min-w-0 flex-col items-start whitespace-normal rounded-none py-3 text-left text-lg" onClick={() => { setName(entry.name); setCategory(entry.category); if (entry.lastAmount > 0) setAmount(String(entry.lastAmount)); setChosen(true); }}><span className="break-words font-bold">{entry.name}</span><span className="text-muted-foreground">Last {rupees(entry.lastAmount)} · {entry.category}</span><span className="text-muted-foreground">{entry.count} times · Total {rupees(entry.total)}</span></Button></li>)}</ul>}
    <label className="block space-y-2"><span className="text-lg font-semibold">Amount (₹)</span><input type="number" inputMode="decimal" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} className={field} /></label>
    <label className="block space-y-2"><span className="text-lg font-semibold">Category</span><select aria-label="Category" className={field} value={category} onChange={(event) => {
      setCategory(event.target.value);
    }}>{categories.map((value) => <option key={value}>{value}</option>)}</select></label>
    <fieldset className="space-y-2">
      <legend className="text-lg font-semibold">How often</legend>
      <div role="group" aria-label="Expense frequency" className="grid grid-cols-3 gap-2">
        {(["daily", "weekly", "monthly"] as const).map((option) => (
          <Button key={option} type="button" aria-pressed={frequency === option} variant={frequency === option ? "default" : "outline"} onClick={() => setFrequency(option)} className="h-14 rounded-2xl text-lg font-bold capitalize">
            {option}
          </Button>
        ))}
      </div>
    </fieldset>
    <label className="block space-y-2"><span className="text-lg font-semibold">Note (optional)</span><input maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} className={field} /></label>
    <label className="block space-y-2"><span className="text-lg font-semibold">Date</span><input type="date" required value={date} onChange={(event) => setDate(event.target.value)} className={field} /></label>
    <Button type="submit" disabled={!valid} className={big}><Check /> Save</Button>
    <Button type="button" variant="outline" onClick={onCancel} className={big}><X /> Cancel</Button>
  </form>;
}