import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBill, usePaidHistory } from "@/lib/bill-store";
import { HistoryScreen } from "@/components/history-screen";
import { QrScreen } from "@/components/qr-screen";
import { SyncBadge } from "@/components/sync-badge";
import { getShopTemplate } from "@/data/shopTemplates";
import { todaySummary, type PaidBill } from "@/lib/paid-history";
import { createMemoryRepo, TestStore, type MemoryRepo } from "@/test/memory-repo";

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
  const { bills, ready, cancelBill, findBill } = usePaidHistory("snacks");
  return ready ? <HistoryScreen shopName="Test Snacks" bills={bills} onCancel={cancelBill} onFind={findBill} /> : null;
}
const qr = <QrScreen template={template} shopName="Test Snacks" upiId="snacks@bank" onBack={() => {}} onNewBill={() => {}} onOpenSettings={() => {}} />;
function openPayment(repo: MemoryRepo) {
  return render(<TestStore repo={repo}><SyncBadge /><Seed />{qr}<History /></TestStore>);
}
function saved(id: string, total: number, date: Date): PaidBill {
  return { id, shopType: "snacks", status: "paid", paidAt: date.toISOString(), total, items: [{ name: "Samosa", quantity: 2, price: 20 }] };
}
const paidRows = (repo: MemoryRepo) => repo.db.bills.filter((row) => row.status === "paid");

describe("Paid bills", () => {
  it("marks the current bill once and snapshots its items in the cloud", async () => {
    const repo = createMemoryRepo();
    openPayment(repo);
    const mark = screen.getByRole("button", { name: "Mark as paid" });
    const start = new Date();
    fireEvent.click(mark);
    fireEvent.click(mark);
    await waitFor(() => expect(screen.getByLabelText("Save status")).toHaveTextContent("Saved ✓"));
    expect(paidRows(repo)).toHaveLength(1);
    const bill = paidRows(repo)[0];
    expect(bill).toMatchObject({ shopType: "snacks", status: "paid", total: 80, number: 1,
      items: [{ name: "Samosa", quantity: 2, price: 20 }, { name: "Vanilla Cone", quantity: 1, price: 40 }] });
    expect(Date.parse(bill?.paidAt ?? "")).toBeGreaterThanOrEqual(start.getTime());
    expect(screen.queryByRole("button", { name: "Mark as paid" })).not.toBeInTheDocument();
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
    render(<HistoryScreen shopName="Test Snacks" bills={[]} onCancel={() => {}} onFind={async () => null} />);
    expect(screen.getByText("No bills yet today.")).toBeInTheDocument();
    expect(screen.getByLabelText("Today's total")).toHaveTextContent(/^₹0$/);
  });

  it("history comes back from the cloud after a reload, while the draft clears", async () => {
    const repo = createMemoryRepo();
    const view = openPayment(repo);
    fireEvent.click(screen.getByRole("button", { name: "Mark as paid" }));
    await waitFor(() => expect(paidRows(repo)).toHaveLength(1));
    view.unmount();
    render(<TestStore repo={repo}>{qr}<History /></TestStore>);
    await waitFor(() => expect(screen.getByLabelText("Today's total")).toHaveTextContent(/^₹80$/));
    expect(screen.getByLabelText("Paid bills today")).toHaveTextContent("1 paid bill");
    expect(screen.getByLabelText("Amount to pay")).toHaveTextContent(/^₹0$/);
    fireEvent.click(screen.getByRole("button", { expanded: false }));
    expect(screen.getByText("Samosa")).toBeInTheDocument();
  });

  it("keeps a paid bill on screen when offline and uploads it once on reconnect", async () => {
    const repo = createMemoryRepo();
    repo.setOnline(false);
    openPayment(repo);
    fireEvent.click(screen.getByRole("button", { name: "Mark as paid" }));
    await waitFor(() => expect(screen.getByLabelText("Save status")).toHaveTextContent(/Offline — .*saved on phone/));
    expect(screen.getByLabelText("Today's total")).toHaveTextContent(/^₹80$/);
    expect(screen.getByRole("button", { name: "Start new bill" })).toBeEnabled();
    expect(paidRows(repo)).toHaveLength(0);
    repo.setOnline(true);
    await act(async () => { window.dispatchEvent(new Event("online")); });
    await waitFor(() => expect(screen.getByLabelText("Save status")).toHaveTextContent("Saved ✓"));
    expect(paidRows(repo)).toHaveLength(1);
  });
});
