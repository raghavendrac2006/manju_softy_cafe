import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { rupees } from "@/components/bill-screen";
import { todaySummary, type PaidBill } from "@/lib/paid-history";

export function HistoryScreen({ shopName, bills }: { shopName: string; bills: PaidBill[] }) {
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
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="break-words text-lg font-semibold text-primary">{shopName}</p>
        <h1 className="font-display text-3xl font-bold">History</h1>
        <p className="text-lg text-muted-foreground">{now.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</p>
      </header>
      <section className="space-y-4 border-y py-6" aria-label="Today's paid summary">
        <p className="text-xl font-semibold">Today's total</p>
        <p aria-label="Today's total" className="break-all font-display text-5xl font-bold tabular-nums text-primary">{rupees(today.total)}</p>
        <p aria-label="Paid bills today" className="text-2xl font-bold">{today.count} paid {today.count === 1 ? "bill" : "bills"}</p>
      </section>
      {today.count === 0 ? (
        <div className="space-y-4 py-8 text-center">
          <ReceiptText className="mx-auto size-12 text-muted-foreground" />
          <p className="text-xl font-semibold">No paid bills yet today.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {today.bills.map((bill) => {
            const open = expanded === bill.id;
            const itemCount = bill.items.reduce((sum, line) => sum + line.quantity, 0);
            const time = new Date(bill.paidAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
            return (
              <li key={bill.id} className="overflow-hidden rounded-2xl bg-card shadow-soft">
                <Button variant="ghost" aria-expanded={open} aria-controls={`items-${bill.id}`}
                  onClick={() => setExpanded(open ? null : bill.id)}
                  className="h-auto min-h-24 w-full justify-between gap-3 whitespace-normal rounded-none p-4 text-left">
                  <span className="min-w-0 space-y-1">
                    <span className="block text-xl font-semibold">{time}</span>
                    <span className="block text-lg text-muted-foreground">{itemCount} {itemCount === 1 ? "item" : "items"}</span>
                  </span>
                  <span className="min-w-0 text-right">
                    <span className="block break-all text-xl font-bold tabular-nums">{rupees(bill.total)}</span>
                    <span className="block text-lg font-semibold text-primary">Paid</span>
                  </span>
                  {open ? <ChevronUp className="size-6! shrink-0" /> : <ChevronDown className="size-6! shrink-0" />}
                </Button>
                {open && <ul id={`items-${bill.id}`} className="space-y-4 border-t px-4 py-5">
                  {bill.items.map((line, index) => <li key={index} className="flex justify-between gap-4 text-lg">
                    <span className="min-w-0 break-words"><span className="block font-semibold">{line.name}</span><span className="text-muted-foreground">{line.quantity} × {rupees(line.price)}</span></span>
                    <span className="break-all text-right font-semibold tabular-nums">{rupees(line.quantity * line.price)}</span>
                  </li>)}
                </ul>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}