import { useEffect, useRef, useState } from "react";
import { Ban, Check, ChevronDown, ChevronUp, Copy, ReceiptText, Search, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { rupees } from "@/components/bill-screen";
import { todaySummary, type PaidBill } from "@/lib/paid-history";
import { formatBillNumber, parseBillNumber } from "@/lib/cloud-repo";
import { buildWhatsAppShareUrl, formatPlainReceipt } from "@/lib/receipt";

type Props = {
  shopName: string;
  bills: PaidBill[];
  onCancel: (id: string) => void;
  onFind: (number: number) => Promise<PaidBill | null | "offline">;
};

const confirmCancel = (bill: PaidBill) =>
  window.confirm(`Cancel bill No. ${formatBillNumber(bill.number)} for ${rupees(bill.total)}? It will stay in history but won't count in totals.`);

export function HistoryScreen({ shopName, bills, onCancel, onFind }: Props) {
  const [now, setNow] = useState<Date | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);
  if (!now) return null;
  const today = todaySummary(bills, now);
  const todaysBills = bills.filter((bill) => new Date(bill.paidAt).toDateString() === now.toDateString())
    .sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt));
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="break-words text-lg font-semibold text-primary">{shopName}</p>
        <h1 className="font-display text-3xl font-bold">History</h1>
        <p className="text-lg text-muted-foreground">{now.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</p>
      </header>
      <FindBill shopName={shopName} bills={bills} onFind={onFind} onCancel={onCancel} />
      <section className="space-y-4 border-y py-6" aria-label="Today's paid summary">
        <p className="text-xl font-semibold">Today's total</p>
        <p aria-label="Today's total" className="break-all font-display text-5xl font-bold tabular-nums text-primary">{rupees(today.total)}</p>
        <p aria-label="Paid bills today" className="text-2xl font-bold">{today.count} paid {today.count === 1 ? "bill" : "bills"}</p>
      </section>
      {todaysBills.length === 0 ? (
        <div className="space-y-4 py-8 text-center">
          <ReceiptText className="mx-auto size-12 text-muted-foreground" />
          <div className="space-y-2">
            <p className="text-2xl font-semibold">No bills yet today.</p>
            <p className="text-lg text-muted-foreground">Your paid bills will appear here after your first sale.</p>
          </div>
        </div>
      ) : (
        <ul className="space-y-4">
          {todaysBills.map((bill) => {
            const open = expanded === bill.id;
            const itemCount = bill.items.reduce((sum, line) => sum + line.quantity, 0);
            const time = new Date(bill.paidAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
            const cancelled = bill.status === "cancelled";
            return (
              <li key={bill.id} className={`overflow-hidden rounded-2xl bg-card shadow-soft ${cancelled ? "opacity-70" : ""}`}>
                <Button variant="ghost" aria-expanded={open} aria-controls={`items-${bill.id}`}
                  onClick={() => setExpanded(open ? null : bill.id)}
                  className="h-auto min-h-24 w-full justify-between gap-3 whitespace-normal rounded-none p-4 text-left">
                  <span className="min-w-0 space-y-1">
                    <span className="block text-xl font-bold tabular-nums">No. {formatBillNumber(bill.number)}</span>
                    <span className="block text-lg text-muted-foreground">{time} · {itemCount} {itemCount === 1 ? "item" : "items"}</span>
                  </span>
                  <span className="min-w-0 text-right">
                    <span className={`block break-all text-xl font-bold tabular-nums ${cancelled ? "line-through" : ""}`}>{rupees(bill.total)}</span>
                    <StatusLabel bill={bill} />
                  </span>
                  {open ? <ChevronUp className="size-6! shrink-0" /> : <ChevronDown className="size-6! shrink-0" />}
                </Button>
                {open && <div id={`items-${bill.id}`} className="border-t px-4 py-5"><BillDetails shopName={shopName} bill={bill} onCancel={onCancel} /></div>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function StatusLabel({ bill }: { bill: PaidBill }) {
  return bill.status === "cancelled"
    ? <span className="block text-lg font-semibold text-muted-foreground">Cancelled</span>
    : <span className="block text-lg font-semibold text-primary">Paid</span>;
}

function BillDetails({ shopName, bill, onCancel }: { shopName: string; bill: PaidBill; onCancel: (id: string) => void }) {
  const [copied, setCopied] = useState(false);
  const receiptText = formatPlainReceipt({
    shopName,
    billNumber: bill.number,
    paidAt: bill.paidAt,
    items: bill.items,
    total: bill.total,
    paidBy: bill.paidBy ?? "UPI",
  });
  const copyReceipt = async () => {
    try {
      await navigator.clipboard?.writeText(receiptText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch { /* Clipboard unavailable */ }
  };
  return <div className="space-y-5">
    <ul className="space-y-4">
      {bill.items.map((line, index) => <li key={index} className="flex justify-between gap-4 text-lg">
        <span className="min-w-0 break-words"><span className="block font-semibold">{line.name}</span><span className="text-muted-foreground">{line.quantity} × {rupees(line.price)}</span></span>
        <span className="break-all text-right font-semibold tabular-nums">{rupees(line.quantity * line.price)}</span>
      </li>)}
    </ul>
    {bill.status === "paid" && <p className="text-base font-medium text-muted-foreground">Paid by: {bill.paidBy ?? "UPI"}</p>}
    {bill.status === "paid" && (
      <div className="grid grid-cols-2 gap-3">
        <Button asChild variant="outline" className="h-14 rounded-2xl text-lg font-semibold [&_svg]:size-5!">
          <a href={buildWhatsAppShareUrl(receiptText)} target="_blank" rel="noopener noreferrer"><Share2 /> Share on WhatsApp</a>
        </Button>
        <Button type="button" variant="outline" className="h-14 rounded-2xl text-lg font-semibold [&_svg]:size-5!" onClick={() => void copyReceipt()}>
          {copied ? <Check /> : <Copy />} {copied ? "Copied ✓" : "Copy bill"}
        </Button>
      </div>
    )}
    {bill.status === "paid" && <Button variant="outline" className="h-14 w-full rounded-2xl text-lg font-semibold text-destructive [&_svg]:size-6!"
      onClick={() => { if (confirmCancel(bill)) onCancel(bill.id); }}><Ban /> Cancel bill</Button>}
  </div>;
}

function FindBill({ shopName, bills, onFind, onCancel }: { shopName: string; bills: PaidBill[]; onFind: Props["onFind"]; onCancel: Props["onCancel"] }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<PaidBill | null | "offline" | "missing">(null);
  const [searching, setSearching] = useState(false);
  const number = parseBillNumber(query);
  const onFindRef = useRef(onFind);
  onFindRef.current = onFind;
  useEffect(() => {
    setResult(null);
    if (number === null) return;
    let live = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      void onFindRef.current(number).then((found) => { if (live) { setResult(found ?? "missing"); setSearching(false); } });
    }, 250);
    return () => { live = false; window.clearTimeout(timer); setSearching(false); };
  }, [number]);
  // Keep a found bill in step with local changes such as cancelling it.
  const shown = result && typeof result === "object" ? bills.find((bill) => bill.id === result.id) ?? result : result;
  return <section className="space-y-4" aria-label="Find bill">
    <label className="block space-y-2">
      <span className="text-lg font-semibold">Find bill</span>
      <span className="relative block">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-6 -translate-y-1/2 text-muted-foreground" />
        <input inputMode="numeric" placeholder="Bill number, e.g. 42" value={query} onChange={(e) => setQuery(e.target.value)}
          className="h-16 w-full rounded-2xl border-2 border-input bg-card pl-14 pr-4 text-xl outline-none focus:border-primary" />
      </span>
    </label>
    {query.trim() !== "" && number === null && <p className="text-lg text-muted-foreground">Type the bill number using digits only.</p>}
    {searching && <p className="text-lg text-muted-foreground">Searching…</p>}
    {shown === "missing" && <p role="status" className="text-lg font-semibold">No bill No. {formatBillNumber(number)} found.</p>}
    {shown === "offline" && <p role="status" className="text-lg text-destructive">Can't search older bills while offline.</p>}
    {shown && typeof shown === "object" && <article aria-label={`Bill No. ${formatBillNumber(shown.number)}`} className={`space-y-4 rounded-2xl bg-card p-4 shadow-soft ${shown.status === "cancelled" ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold tabular-nums">Bill No. {formatBillNumber(shown.number)}</p>
          <p className="text-lg text-muted-foreground">{new Date(shown.paidAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
        </div>
        <div className="text-right"><p className="text-xl font-bold tabular-nums">{rupees(shown.total)}</p><StatusLabel bill={shown} /></div>
      </div>
      <BillDetails shopName={shopName} bill={shown} onCancel={onCancel} />
    </article>}
  </section>;
}
