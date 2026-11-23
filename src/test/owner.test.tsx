import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OwnerScreen } from "@/components/owner-screen";
import { BillStoreProvider, useBill } from "@/lib/bill-store";
import { getShopTemplate } from "@/data/shopTemplates";
import { readPaidHistory, type PaidBill } from "@/lib/paid-history";
import { addExpense, dailySummaryText, deleteExpense, localDate, ownerSummary, readBuyPrices, readExpenses, topItemsToday, weeklySummary, writeBuyPrices, type Expense } from "@/lib/owner-data";

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals(); });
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
  it("seven-day totals equal their rows and retain the Day 5 Today results", () => {
    const oldest = { ...bill(10), id: "oldest", paidAt: new Date(2026, 10, 14, 0, 1).toISOString(), total: 60,
      items: [{ name: "Samosa", quantity: 2, price: 30, costPerUnit: 10, hasBuyPrice: true }] };
    const bills = [bill(8), oldest];
    const expenses = [expense, { ...expense, id: "oldest", date: "2026-11-14", amount: 5 }];
    const week = weeklySummary(bills, expenses, now);
    expect(week).toMatchObject({ sales: 160, cost: 60, expenses: 20, profit: 80 });
    for (const key of ["sales", "cost", "expenses", "profit"] as const) {
      expect(week[key]).toBe(week.days.reduce((sum, day) => sum + day[key], 0));
    }
    expect(week.days.map((day) => localDate(day.date))).toEqual(["2026-11-20", "2026-11-19", "2026-11-18", "2026-11-17", "2026-11-16", "2026-11-15", "2026-11-14"]);
    expect(week.days[0]).toMatchObject({ sales: 100, cost: 40, expenses: 15, profit: 45 });
    expect(week.days[1]).toMatchObject({ sales: 0, cost: 0, expenses: 0, profit: 0 });
    expect(ownerSummary(bills, expenses, now)).toMatchObject({ sales: 100, cost: 40, expenses: 15, profit: 45 });
  });
  it("excludes bills and expenses before the seven local days and after today, plus unpaid bills", () => {
    const before = { ...bill(8), id: "before", paidAt: new Date(2026, 10, 13, 23, 59).toISOString() };
    const future = { ...bill(8), id: "future", paidAt: new Date(2026, 10, 21, 0, 1).toISOString() };
    const unpaid = { ...bill(8), status: "unpaid" } as unknown as PaidBill;
    expect(weeklySummary([bill(8), before, future, unpaid], [expense,
      { ...expense, date: "2026-11-13", amount: 900 }, { ...expense, date: "2026-11-21", amount: 800 }], now))
      .toMatchObject({ sales: 100, cost: 40, expenses: 15, profit: 45 });
  });
  it("retains seven consecutive local dates across a daylight-saving transition", () => {
    expect(weeklySummary([], [], new Date(2026, 2, 10, 1)).days.map((day) => localDate(day.date)))
      .toEqual(["2026-03-10", "2026-03-09", "2026-03-08", "2026-03-07", "2026-03-06", "2026-03-05", "2026-03-04"]);
  });
  it("ranks the top three items by combined paid quantity, using snapshot sales", () => {
    const ranked: PaidBill = { ...bill(8), items: [
      { name: "Cone", quantity: 3, price: 40 }, { name: "Samosa", quantity: 2, price: 20 },
      { name: "Chips", quantity: 4, price: 10 }, { name: "Drink", quantity: 1, price: 30 }] };
    const second: PaidBill = { ...bill(8), id: "second", items: [{ name: "Samosa", quantity: 5, price: 25 }] };
    const old = { ...ranked, id: "old", paidAt: new Date(2026, 10, 19).toISOString() };
    const unpaid = { ...ranked, status: "unpaid" } as unknown as PaidBill;
    expect(topItemsToday([ranked, second, old, unpaid], now)).toEqual([
      { name: "Samosa", quantity: 7, sales: 165 }, { name: "Chips", quantity: 4, sales: 40 }, { name: "Cone", quantity: 3, sales: 120 }]);
    expect(topItemsToday([old, unpaid], now)).toEqual([]);
  });
  it("daily WhatsApp text contains the correct date, figures and top items without markdown", () => {
    expect(dailySummaryText("Raghu Snacks", [bill(8)], [expense], now)).toBe(
      "Raghu Snacks\n20 November 2026\n\nSales: ₹100\nCost: ₹40\nExpenses: ₹15\nEstimated profit: ₹45\n\nTop items today\nSamosa: 5 sold, ₹100");
  });
  it("copies today's figures and clears the confirmation after two seconds", async () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    addExpense("snacks", expense);
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<OwnerScreen shopType="snacks" shopName="Raghu Snacks" bills={[bill(8)]} onEdit={() => {}} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copy daily summary" })); });
    expect(writeText).toHaveBeenCalledWith(dailySummaryText("Raghu Snacks", [bill(8)], [expense], now));
    expect(screen.getByRole("button", { name: "Copied ✓" })).toBeEnabled();
    act(() => { vi.advanceTimersByTime(1999); });
    expect(screen.getByRole("button", { name: "Copied ✓" })).toBeEnabled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.getByRole("button", { name: "Copy daily summary" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: /^Last 7 days$/ }));
    expect(screen.getByLabelText("Estimated profit")).toHaveTextContent(/^₹45$/);
    expect(screen.getByRole("region", { name: "Daily breakdown" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Today$/ }));
    expect(screen.getByLabelText("Estimated profit")).toHaveTextContent(/^₹45$/);
  });
  it.each(["unavailable", "denied"])("selects summary text when clipboard is %s", async (mode) => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    vi.stubGlobal("navigator", mode === "denied" ? { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } } : {});
    render(<OwnerScreen shopType="snacks" shopName="Raghu Snacks" bills={[bill(8)]} onEdit={() => {}} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copy daily summary" })); });
    const text = screen.getByLabelText("Daily summary to copy") as HTMLTextAreaElement;
    expect(text.value).toBe(dailySummaryText("Raghu Snacks", [bill(8)], [], now));
    expect(text.selectionStart).toBe(0);
    expect(text.selectionEnd).toBe(text.value.length);
    expect(screen.queryByRole("button", { name: "Copied ✓" })).not.toBeInTheDocument();
  });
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