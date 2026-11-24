import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OwnerScreen } from "@/components/owner-screen";
import { useBill } from "@/lib/bill-store";
import { useShopStore } from "@/lib/cloud-store";
import { createMemoryRepo, OwnerWithStore, TestStore } from "@/test/memory-repo";
import { getShopTemplate } from "@/data/shopTemplates";
import type { PaidBill } from "@/lib/paid-history";
import { dailySummaryText, localDate, ownerSummary, topItemsToday, weeklySummary, type Expense } from "@/lib/owner-data";
import { waitFor } from "@testing-library/react";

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
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const repo = createMemoryRepo();
    repo.db.expenses.push({ ...expense, shopType: "snacks", status: "active", userId: "owner-a" });
    render(<TestStore repo={repo} initial={{ expenses: [{ ...expense, shopType: "snacks", status: "active" }] }}><OwnerWithStore bills={[bill(8)]} /></TestStore>);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copy daily summary" })); });
    expect(writeText).toHaveBeenCalledWith(dailySummaryText("Raghu Snacks", [bill(8)], [{ ...expense, status: "active" }], now));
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
    render(<TestStore><OwnerWithStore bills={[bill(8)]} /></TestStore>);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copy daily summary" })); });
    const text = screen.getByLabelText("Daily summary to copy") as HTMLTextAreaElement;
    expect(text.value).toBe(dailySummaryText("Raghu Snacks", [bill(8)], [], now));
    expect(text.selectionStart).toBe(0);
    expect(text.selectionEnd).toBe(text.value.length);
    expect(screen.queryByRole("button", { name: "Copied ✓" })).not.toBeInTheDocument();
  });
  it("profit equals sales minus cost minus expenses, excluding other local days, unpaid bills and void expenses", () => {
    const old = { ...bill(10), id: "old", paidAt: new Date(2026, 10, 19, 23, 59).toISOString() };
    const unpaid = { ...bill(10), status: "unpaid" } as unknown as PaidBill;
    const cancelled: PaidBill = { ...bill(10), id: "cancelled", status: "cancelled" };
    const summary = ownerSummary([bill(8), old, unpaid, cancelled], [expense, { ...expense, id: "void", status: "void", amount: 70 },
      { ...expense, id: "old", date: "2026-11-19", amount: 900 }], now);
    expect(summary).toMatchObject({ sales: 100, cost: 40, expenses: 15, profit: 45, missingBuyPrice: false });
  });
  it("an old bill without buy prices has zero cost and shows the warning", () => {
    expect(ownerSummary([bill()], [], now)).toMatchObject({ cost: 0, profit: 100, missingBuyPrice: true });
    const currentBill = { ...bill(), paidAt: new Date().toISOString() };
    render(<TestStore><OwnerWithStore bills={[currentBill]} /></TestStore>);
    expect(screen.getByRole("note")).toHaveTextContent("Some items have no buy price, so profit may be higher than it really is.");
  });
  it("snapshots buy price at payment and later edits cannot change past cost", async () => {
    const repo = createMemoryRepo();
    function EditPrice() { const { saveBuyPrices } = useShopStore(); return <button onClick={() => saveBuyPrices("snacks", { samosa: 14 })}>Edit</button>; }
    render(<TestStore repo={repo} initial={{ buyPrices: { snacks: { samosa: 8 } }, hasItems: { snacks: true } }}><Payment /><EditPrice /></TestStore>);
    fireEvent.click(screen.getByText("Pay"));
    fireEvent.click(screen.getByText("Edit"));
    await waitFor(() => expect(repo.db.prices["owner-a"]?.["snacks"]?.["samosa"]).toBe(14));
    await waitFor(() => expect(repo.db.bills.find((row) => row.status === "paid")?.items[0]).toMatchObject({ quantity: 2, costPerUnit: 8, hasBuyPrice: true }));
    const saved = repo.db.bills.filter((row) => row.status === "paid") as PaidBill[];
    expect(ownerSummary(saved, [], new Date()).cost).toBe(16);
  });
  it("blank prices default to zero but remain marked missing in the paid snapshot", async () => {
    const repo = createMemoryRepo();
    render(<TestStore repo={repo}><Payment /></TestStore>);
    fireEvent.click(screen.getByText("Pay"));
    await waitFor(() => expect(repo.db.bills.find((row) => row.status === "paid")?.items[0]).toMatchObject({ costPerUnit: 0, hasBuyPrice: false }));
    expect(ownerSummary(repo.db.bills.filter((row) => row.status === "paid") as PaidBill[], [], new Date()).missingBuyPrice).toBe(true);
  });
  it("an explicit zero buy price is not missing", () => {
    expect(ownerSummary([bill(0)], [], now)).toMatchObject({ cost: 0, missingBuyPrice: false });
  });
  it("shows the empty state, saves an expense, and voids it only after confirmation without deleting it", async () => {
    const repo = createMemoryRepo();
    render(<TestStore repo={repo}><OwnerWithStore bills={[]} shopName="Snacks" /></TestStore>);
    expect(screen.getByText("No expenses added today.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add expense" }));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Amount (₹)"), { target: { value: "25" } });
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "Sugar" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByLabelText("Estimated profit")).toHaveTextContent(/^₹-25$/);
    await waitFor(() => expect(repo.db.expenses[0]).toMatchObject({ amount: 25, category: "Sugar", date: localDate(new Date()), status: "active" }));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Void Sugar expense" }));
    expect(screen.getByLabelText("Estimated profit")).toHaveTextContent(/^₹-25$/);
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Void Sugar expense" }));
    expect(screen.getByLabelText("Estimated profit")).toHaveTextContent(/^₹0$/);
    expect(screen.getByText("Void")).toBeInTheDocument();
    await waitFor(() => expect(repo.db.expenses).toEqual([expect.objectContaining({ category: "Sugar", status: "void" })]));
  });
});
