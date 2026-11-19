import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BillStoreProvider, useBill, usePaidHistory } from "@/lib/bill-store";
import { HistoryScreen } from "@/components/history-screen";
import { QrScreen } from "@/components/qr-screen";
import { getShopTemplate } from "@/data/shopTemplates";
import { historyKey, readPaidHistory, todaySummary, writePaidHistory, type PaidBill } from "@/lib/paid-history";

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const snacks = getShopTemplate("snacks");
if (!snacks) throw new Error("Snacks template missing");
const template = snacks;

function Seed() {
  const { setQuantities } = useBill("snacks");
  useEffect(() => setQuantities({ samosa: 2, "vanilla-cone": 1 }), []);
  return null;
}
function History() {
  const { bills, ready } = usePaidHistory("snacks");
  return ready ? <HistoryScreen shopName="Test Snacks" bills={bills} /> : null;
}
function openPayment() {
  return render(<BillStoreProvider><Seed /><QrScreen template={template} shopName="Test Snacks" upiId="snacks@bank"
    onBack={() => {}} onNewBill={() => {}} onOpenSettings={() => {}} /><History /></BillStoreProvider>);
}
function saved(id: string, total: number, date: Date): PaidBill {
  return { id, shopType: "snacks", status: "paid", paidAt: date.toISOString(), total,
    items: [{ name: "Samosa", quantity: 2, price: 20 }] };
}

describe("Paid bills", () => {
  it("marks the current bill once, snapshots items, and cannot save it again after QR navigation", () => {
    const view = openPayment();
    const mark = screen.getByRole("button", { name: "Mark as paid" });
    const start = new Date();
    fireEvent.click(mark);
    fireEvent.click(mark);
    const history = readPaidHistory("snacks");
    expect(history).toHaveLength(1);
    const bill = history[0];
    if (!bill) throw new Error("Paid bill was not saved");
    expect(bill).toMatchObject({ shopType: "snacks", status: "paid", total: 80,
      items: [{ name: "Samosa", quantity: 2, price: 20 }, { name: "Vanilla Cone", quantity: 1, price: 40 }] });
    expect(Date.parse(bill.paidAt)).toBeGreaterThanOrEqual(start.getTime());
    expect(screen.getByRole("button", { name: "Start new bill" })).toBeEnabled();
    view.rerender(<BillStoreProvider><History /></BillStoreProvider>);
    view.rerender(<BillStoreProvider><QrScreen template={template} shopName="Test Snacks" upiId="snacks@bank"
      onBack={() => {}} onNewBill={() => {}} onOpenSettings={() => {}} /></BillStoreProvider>);
    expect(screen.queryByRole("button", { name: "Mark as paid" })).not.toBeInTheDocument();
    expect(readPaidHistory("snacks")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Start new bill" }));
    expect(screen.getByLabelText("Amount to pay")).toHaveTextContent(/^₹0$/);
    expect(screen.getByRole("button", { name: "Mark as paid" })).toBeDisabled();
  });

  it("counts only today's paid bills and sums their totals newest first", () => {
    const morning = new Date(2026, 10, 19, 9, 30);
    const later = new Date(2026, 10, 19, 13, 0);
    const yesterday = new Date(2026, 10, 18, 23, 59);
    const unpaid = { ...saved("unpaid", 500, morning), status: "unpaid" } as unknown as PaidBill;
    const result = todaySummary([saved("a", 80, morning), saved("old", 900, yesterday), unpaid, saved("b", 50, later)], later);
    expect(result.total).toBe(130);
    expect(result.count).toBe(2);
    expect(result.bills.map((bill) => bill.id)).toEqual(["b", "a"]);
  });

  it("shows the requested empty state when no bills exist today", () => {
    render(<HistoryScreen shopName="Test Snacks" bills={[]} />);
    expect(screen.getByText("No paid bills yet today.")).toBeInTheDocument();
    expect(screen.getByLabelText("Today's total")).toHaveTextContent(/^₹0$/);
  });

  it("history survives a new provider reading storage, while the draft clears", () => {
    const view = openPayment();
    fireEvent.click(screen.getByRole("button", { name: "Mark as paid" }));
    view.unmount();
    render(<BillStoreProvider><History /><QrScreen template={template} shopName="Test Snacks" upiId="snacks@bank"
      onBack={() => {}} onNewBill={() => {}} onOpenSettings={() => {}} /></BillStoreProvider>);
    expect(screen.getByLabelText("Today's total")).toHaveTextContent(/^₹80$/);
    expect(screen.getByLabelText("Paid bills today")).toHaveTextContent("1 paid bill");
    expect(screen.getByLabelText("Amount to pay")).toHaveTextContent(/^₹0$/);
    fireEvent.click(screen.getByRole("button", { expanded: false }));
    expect(screen.getByText("Samosa")).toBeInTheDocument();
    expect(readPaidHistory("barber")).toEqual([]);
  });

  it("handles corrupted or unavailable storage and retains a paid bill in memory", () => {
    localStorage.setItem(historyKey("snacks"), "broken json");
    expect(readPaidHistory("snacks")).toEqual([]);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(readPaidHistory("snacks")).toEqual([]);
    expect(writePaidHistory("snacks", [])).toBe(false);
    openPayment();
    fireEvent.click(screen.getByRole("button", { name: "Mark as paid" }));
    expect(screen.getByLabelText("Today's total")).toHaveTextContent(/^₹80$/);
    expect(screen.getByRole("button", { name: "Start new bill" })).toBeEnabled();
  });
});