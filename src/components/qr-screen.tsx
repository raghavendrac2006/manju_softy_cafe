import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Check, QrCode, ReceiptText, Settings } from "lucide-react";
import { TAKEAWAY_CHARGE, TAKEAWAY_NAME } from "@/lib/takeaway";
import { Button } from "@/components/ui/button";
import type { ShopTemplate } from "@/data/shopTemplates";
import { useBill } from "@/lib/bill-store";
import { formatBillNumber } from "@/lib/cloud-repo";
import { billTotal, buildUpiLink } from "@/lib/upi";
import { rupees } from "@/components/bill-screen";
import { useCatalog } from "@/lib/cloud-store";

type Props = {
  template: ShopTemplate;
  shopName: string;
  upiId: string | undefined;
  onBack: () => void;
  onNewBill: () => void;
  onOpenSettings: () => void;
};

export function QrScreen({ template, shopName, upiId, onBack, onNewBill, onOpenSettings }: Props) {
  const { quantities, paid, number, hasDraft, markPaid, newBill, items: ticketItems, takeaway } = useBill(template.id);
  const { items: catalog } = useCatalog(template);
  const items = ticketItems.length ? ticketItems : catalog.map((item) => ({ id: item.key, name: item.name, price: item.price }));
  const total = billTotal(items, quantities);
  const big = "h-16 w-full rounded-2xl text-xl font-bold [&_svg]:size-6!";

  return (
    <div className="space-y-8 pb-8">
      {!paid && <Button onClick={onBack} variant="outline" aria-label="Back to items" className="h-14 rounded-xl text-lg [&_svg]:size-6"><ArrowLeft /> Back to items</Button>}
      <header className="space-y-2 text-center">
        <p className="break-words text-xl font-semibold text-brand-pink">{shopName}</p>
        {hasDraft && <p aria-label="Bill number" className="font-display text-3xl font-bold tabular-nums">Bill No. {formatBillNumber(number)}</p>}
        <p className="text-lg text-muted-foreground">Amount to pay</p>
        <p aria-label="Amount to pay" className="break-all font-display text-6xl tabular-nums text-brand-yellow">{rupees(total)}</p>
        {total > 0 && <p aria-label="Order type" className="text-lg font-semibold">{takeaway ? `Takeaway · includes ${TAKEAWAY_NAME} ${rupees(TAKEAWAY_CHARGE)}` : "Dine in"}</p>}
      </header>

      {!upiId ? (
        <section role="alert" className="space-y-4 rounded-3xl bg-card p-6 text-center shadow-soft">
          <QrCode className="mx-auto size-12 text-muted-foreground" />
          <h1 className="text-3xl">Add UPI ID</h1>
          <p className="text-lg text-muted-foreground">Add your shop's UPI ID once, and every bill will show a QR for the exact amount.</p>
          <Button onClick={onOpenSettings} className={big}><Settings /> Add UPI ID</Button>
        </section>
      ) : total <= 0 ? (
        <section className="rounded-3xl bg-card p-6 text-center shadow-soft">
          <p className="text-lg text-muted-foreground">This bill is empty. Add items before showing a QR.</p>
        </section>
      ) : (
        <section aria-label="Payment QR" className="flex flex-col items-center gap-4">
          <div className="rounded-3xl bg-paper p-5 shadow-soft">
            <QRCodeSVG value={buildUpiLink({ upiId, shopName, amount: total })} size={280}
              aria-label="UPI payment QR code" role="img" level="M" />
          </div>
          <p className="text-center text-lg font-medium">Ask the customer to scan with any UPI app.</p>
        </section>
      )}

      <div className="space-y-3">
        {paid ? (
          <>
            <p role="status" className="flex items-center justify-center gap-2 font-display text-4xl text-brand-green">Paid <Check className="size-8" /></p>
            <Button className={big} onClick={() => { newBill(); onNewBill(); }}><ReceiptText /> Start new bill</Button>
          </>
        ) : (
          <>
        <Button disabled={total <= 0} onClick={() => markPaid(template)} className={big}><Check /> Mark as paid</Button>
        <Button variant="outline" onClick={onBack} className={big}><ArrowLeft /> Back to bill</Button>
        <Button variant="secondary" className={big}
          onClick={() => { if (window.confirm("Start a new bill? The current bill will stay open.")) { newBill(); onNewBill(); } }}>
          <ReceiptText /> New bill
        </Button>
          </>
        )}
      </div>
    </div>
  );
}
