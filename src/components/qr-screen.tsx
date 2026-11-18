import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, QrCode, ReceiptText, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ShopTemplate } from "@/data/shopTemplates";
import { useBill } from "@/lib/bill-store";
import { billTotal, buildUpiLink } from "@/lib/upi";
import { rupees } from "@/components/bill-screen";

type Props = {
  template: ShopTemplate;
  shopName: string;
  upiId: string | undefined;
  onBack: () => void;
  onNewBill: () => void;
  onOpenSettings: () => void;
};

export function QrScreen({ template, shopName, upiId, onBack, onNewBill, onOpenSettings }: Props) {
  const { quantities, setQuantities } = useBill(template.id);
  const total = billTotal(template.items, quantities);
  const big = "h-16 w-full rounded-2xl text-xl font-bold [&_svg]:size-6!";

  return (
    <div className="space-y-8 pb-8">
      <header className="space-y-2 text-center">
        <p className="break-words text-xl font-semibold text-primary">{shopName}</p>
        <p className="text-lg text-muted-foreground">Amount to pay</p>
        <p aria-label="Amount to pay" className="break-all font-display text-5xl font-bold tabular-nums">{rupees(total)}</p>
      </header>

      {!upiId ? (
        <section role="alert" className="space-y-4 rounded-3xl bg-card p-6 text-center shadow-soft">
          <QrCode className="mx-auto size-12 text-muted-foreground" />
          <h1 className="text-2xl font-bold">UPI ID missing</h1>
          <p className="text-lg text-muted-foreground">Add your shop's UPI ID to show a payment QR.</p>
          <Button onClick={onOpenSettings} className={big}><Settings /> Open shop settings</Button>
        </section>
      ) : total <= 0 ? (
        <section className="rounded-3xl bg-card p-6 text-center shadow-soft">
          <p className="text-lg text-muted-foreground">This bill is empty. Add items before showing a QR.</p>
        </section>
      ) : (
        <section aria-label="Payment QR" className="flex flex-col items-center gap-4">
          <div className="rounded-3xl bg-card p-5 shadow-soft">
            <QRCodeSVG value={buildUpiLink({ upiId, shopName, amount: total })} size={280}
              aria-label="UPI payment QR code" role="img" level="M" />
          </div>
          <p className="text-center text-lg font-medium">Ask the customer to scan with any UPI app.</p>
        </section>
      )}

      <div className="space-y-3">
        <Button variant="outline" onClick={onBack} className={big}><ArrowLeft /> Back to bill</Button>
        <Button variant="secondary" className={big}
          onClick={() => { if (window.confirm("Start a new bill? The current bill will be cleared.")) { setQuantities({}); onNewBill(); } }}>
          <ReceiptText /> New bill
        </Button>
      </div>
    </div>
  );
}
