import { cleanup, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { QrScreen } from "@/components/qr-screen";
import { shopTemplates } from "@/data/shopTemplates";
import { useBill } from "@/lib/bill-store";
import { TestStore as BillStoreProvider } from "@/test/memory-repo";
import { buildUpiLink } from "@/lib/upi";

afterEach(cleanup);
const barber = shopTemplates.find((s) => s.id === "barber")!;

function Seed() {
  const { setQuantities } = useBill("barber");
  useEffect(() => setQuantities({ haircut: 2 }), []);
  return null;
}

function renderQr(upiId?: string) {
  render(<BillStoreProvider><Seed />
    <QrScreen template={barber} shopName="Raju & Sons" upiId={upiId} onBack={() => {}} onNewBill={() => {}} onOpenSettings={() => {}} />
  </BillStoreProvider>);
}

describe("UPI QR", () => {
  it("builds the UPI link with the amount and encoded shop name", () => {
    expect(buildUpiLink({ upiId: "raju@okaxis", shopName: "Raju & Sons", amount: 300 }))
      .toBe("upi://pay?pa=raju%40okaxis&pn=Raju%20%26%20Sons&am=300.00&cu=INR&tn=Bill");
  });

  it("shows the QR and ₹300 amount when the UPI ID is set", () => {
    renderQr("raju@okaxis");
    expect(screen.getByLabelText("Amount to pay")).toHaveTextContent(/^₹300$/);
    expect(screen.getByRole("img", { name: "UPI payment QR code" })).toBeInTheDocument();
  });

  it("hides the QR and offers settings when the UPI ID is missing", () => {
    renderQr(undefined);
    expect(screen.queryByRole("img", { name: "UPI payment QR code" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open shop settings" })).toBeInTheDocument();
  });
});
