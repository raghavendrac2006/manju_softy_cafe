import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OwnerScreen } from "@/components/owner-screen";
import { BillStoreProvider, useBill } from "@/lib/bill-store";
import { getShopTemplate } from "@/data/shopTemplates";
import { readPaidHistory, type PaidBill } from "@/lib/paid-history";
import { addExpense, deleteExpense, localDate, ownerSummary, readBuyPrices, readExpenses, writeBuyPrices, type Expense } from "@/lib/owner-data";

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const now = new Date(2026, 10, 20, 10);
const bill = (cost?: number): PaidBill => ({ id: "bill", shopType: "snacks", paidAt: now.toISOString(), status: "paid", total: 100,
  items: [{ name: "Samosa", price: 20, quantity: 5, ...(cost === undefined ? {} : { costPerUnit: cost, hasBuyPrice: true }) }] });
const expense: Expense = { id: "expense", amount: 15, category: "Milk", note: "Morning", date: localDate(now) };

function Payment() {
  const { setQuantities, markPaid } = useBill("snacks");
  useEffect(() => { setQuantities({ samosa: 2 }); }, []);
  return <button onClick={() => { const template = getShopTemplate("snacks"); if (template) markPaid(template); }}>Pay</button>;
}

describe("Owner profit and expenses", () => {
  it("profit equals sales minus cost minus expenses, excluding other local days and unpaid bills", () => {
    const old = { ...bill(10), id: "old", paidAt: new Date(2026, 10, 19, 23, 59).toISOString() };
    const unpaid = { ...bill(10), status: "unpaid" } as unknown as PaidBill;
    const summary = ownerSummary([bill(8), old, unpaid], [expense, { ...expense, id: "old", date: "2026-11-19", amount: 900 }], now);
    expect(summary).toMatchObject({ sales: 100, cost: 40, expenses: 15, profit: 45, missingBuyPrice: false });
  });
  it("an old bill without buy prices has zero cost and shows the warning", () => {
    expect(ownerSummary([bill()], [], now)).toMatchObject({ cost: 0, profit: 100, missingBuyPrice: true });
    const currentBill = { ...bill(), paidAt: new Date().toISOString() };
    render(<OwnerScreen shopType="snacks" shopName="Snacks" bills={[currentBill]} onEdit={() => {}} />);
    expect(screen.getByRole("note")).toHaveTextContent("Some items have no buy price, so profit may be higher than it really is.");
  });
  it("snapshots buy price at payment and later edits cannot change past cost", () => {
    writeBuyPrices("snacks", { samosa: 8 });
    render(<BillStoreProvider><Payment /></BillStoreProvider>);
    fireEvent.click(screen.getByText("Pay"));
    writeBuyPrices("snacks", { samosa: 14 });
    const saved = readPaidHistory("snacks");
    expect(saved[0]?.items[0]).toMatchObject({ quantity: 2, costPerUnit: 8, hasBuyPrice: true });
    expect(ownerSummary(saved, [], new Date()).cost).toBe(16);
    expect(readBuyPrices("snacks")["samosa"]).toBe(14);
  });
  it("blank prices default to zero but remain marked missing in the paid snapshot", () => {
    expect(readBuyPrices("snacks")).toEqual({});
    render(<BillStoreProvider><Payment /></BillStoreProvider>);
    fireEvent.click(screen.getByText("Pay"));
    expect(readPaidHistory("snacks")[0]?.items[0]).toMatchObject({ costPerUnit: 0, hasBuyPrice: false });
    expect(ownerSummary(readPaidHistory("snacks"), [], new Date()).missingBuyPrice).toBe(true);
  });
  it("an explicit zero buy price is not missing", () => {
    expect(ownerSummary([bill(0)], [], now)).toMatchObject({ cost: 0, missingBuyPrice: false });
  });
  it("expenses save, reload and delete only in their own shop", () => {
    expect(addExpense("snacks", expense).stored).toBe(true);
    expect(readExpenses("snacks")).toEqual([expense]);
    expect(readExpenses("barber")).toEqual([]);
    expect(deleteExpense("snacks", expense.id).expenses).toEqual([]);
    expect(readExpenses("snacks")).toEqual([]);
  });
  it("keeps the latest buy prices and deleted expenses when storage writes fail", () => {
    writeBuyPrices("fallback-shop", { item: 8 });
    addExpense("fallback-shop", expense);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(writeBuyPrices("fallback-shop", { item: 12 })).toBe(false);
    expect(readBuyPrices("fallback-shop")["item"]).toBe(12);
    expect(deleteExpense("fallback-shop", expense.id).stored).toBe(false);
    expect(readExpenses("fallback-shop")).toEqual([]);
  });
  it("shows the empty state and saves and confirms expense deletion through the form", () => {
    render(<OwnerScreen shopType="snacks" shopName="Snacks" bills={[]} onEdit={() => {}} />);
    expect(screen.getByText("No expenses added today.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add expense" }));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Amount (₹)"), { target: { value: "25" } });
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "Sugar" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(readExpenses("snacks")[0]).toMatchObject({ amount: 25, category: "Sugar", date: localDate(new Date()) });
    expect(screen.getByLabelText("Estimated profit")).toHaveTextContent(/^₹-25$/);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Delete Sugar expense" }));
    expect(readExpenses("snacks")).toHaveLength(1);
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Delete Sugar expense" }));
    expect(readExpenses("snacks")).toHaveLength(0);
    expect(screen.getByText("No expenses added today.")).toBeInTheDocument();
  });
});