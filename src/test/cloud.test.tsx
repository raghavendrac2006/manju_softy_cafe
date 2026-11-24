import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBill, usePaidHistory } from "@/lib/bill-store";
import { useCloud, useExpenses } from "@/lib/cloud-store";
import { HistoryScreen } from "@/components/history-screen";
import { getShopTemplate } from "@/data/shopTemplates";
import { formatBillNumber, parseBillNumber } from "@/lib/cloud-repo";
import { historyKey, todaySummary, type PaidBill } from "@/lib/paid-history";
import { createMemoryRepo, TestStore } from "@/test/memory-repo";

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const template = getShopTemplate("snacks")!;
const today = () => new Date().toISOString();
const bill = (id: string, number: number, total: number, status: PaidBill["status"] = "paid"): PaidBill =>
  ({ id, shopType: "snacks", number, status, paidAt: today(), total, items: [{ name: "Samosa", quantity: total / 20, price: 20 }] });

function Till() {
  const { setQuantities, markPaid, number, paid } = useBill("snacks");
  return <div>
    <p aria-label="Bill number">{formatBillNumber(number)}</p>
    <button onClick={() => setQuantities({ samosa: 1 })}>Add</button>
    <button onClick={() => markPaid(template)}>Pay</button>
    <button disabled={!paid} onClick={() => setQuantities({})}>Next</button>
  </div>;
}
function History() {
  const { bills, cancelBill, findBill } = usePaidHistory("snacks");
  return <HistoryScreen shopName="Shop" bills={bills} onCancel={cancelBill} onFind={findBill} />;
}

describe("Day 7 cloud rules", () => {
  it("bill numbers start at 0001 and increase by one", async () => {
    const repo = createMemoryRepo();
    render(<TestStore repo={repo}><Till /></TestStore>);
    fireEvent.click(screen.getByText("Add"));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent("0001"));
    fireEvent.click(screen.getByText("Pay"));
    fireEvent.click(screen.getByText("Next"));
    fireEvent.click(screen.getByText("Add"));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent("0002"));
    expect(repo.db.bills.map((row) => row.number)).toEqual([1, 2]);
  });

  it("reuses an unpaid numbered bill instead of skipping a number", async () => {
    const repo = createMemoryRepo();
    const view = render(<TestStore repo={repo}><Till /></TestStore>);
    fireEvent.click(screen.getByText("Add"));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent("0001"));
    view.unmount();
    render(<TestStore repo={repo}><Till /></TestStore>);
    await waitFor(() => expect(repo.db.bills).toHaveLength(1));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    fireEvent.click(screen.getByText("Add"));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent("0001"));
    expect(repo.db.bills).toHaveLength(1);
  });

  it("a cancelled bill is excluded from totals but still shown and searchable", async () => {
    const bills = [bill("a", 1, 80), bill("b", 2, 40, "cancelled")];
    expect(todaySummary(bills, new Date())).toMatchObject({ total: 80, count: 1 });
    const repo = createMemoryRepo();
    await repo.apply({ kind: "legacyBill", bill: { ...bill("66666666-6666-4666-8666-666666666661", 0, 80) } });
    await repo.apply({ kind: "legacyBill", bill: { ...bill("66666666-6666-4666-8666-666666666662", 0, 40) } });
    await repo.apply({ kind: "cancelBill", id: "66666666-6666-4666-8666-666666666662" });
    render(<TestStore repo={repo}><History /></TestStore>);
    await waitFor(() => expect(screen.getByLabelText("Today's total")).toHaveTextContent(/^₹80$/));
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    for (const query of ["2", "0002"]) {
      fireEvent.change(screen.getByPlaceholderText("Bill number, e.g. 42"), { target: { value: query } });
      const found = await screen.findByRole("article", { name: "Bill No. 0002" });
      expect(found).toHaveTextContent("Cancelled");
      expect(found).toHaveTextContent("₹40");
    }
    expect(parseBillNumber("0042")).toBe(42);
    expect(parseBillNumber("abc")).toBeNull();
  });

  it("finds an older bill in the cloud that is not on this phone", async () => {
    const repo = createMemoryRepo();
    await repo.apply({ kind: "legacyBill", bill: bill("11111111-1111-4111-8111-111111111111", 0, 60) });
    render(<TestStore repo={repo}><History /></TestStore>);
    fireEvent.change(screen.getByPlaceholderText("Bill number, e.g. 42"), { target: { value: "1" } });
    expect(await screen.findByRole("article", { name: "Bill No. 0001" })).toHaveTextContent("₹60");
  });

  it("cancelling asks first and marks the bill cancelled instead of deleting it", async () => {
    const repo = createMemoryRepo();
    await repo.apply({ kind: "legacyBill", bill: bill("22222222-2222-4222-8222-222222222222", 0, 80) });
    render(<TestStore repo={repo}><History /></TestStore>);
    await waitFor(() => expect(screen.getByLabelText("Today's total")).toHaveTextContent(/^₹80$/));
    fireEvent.click(screen.getByRole("button", { expanded: false }));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Cancel bill" }));
    expect(screen.getByLabelText("Today's total")).toHaveTextContent(/^₹80$/);
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Cancel bill" }));
    expect(screen.getByLabelText("Today's total")).toHaveTextContent(/^₹0$/);
    await waitFor(() => expect(repo.db.bills).toEqual([expect.objectContaining({ status: "cancelled", total: 80 })]));
  });

  it("bills and expenses offer no way to hard-delete, only cancel and void", () => {
    let api: Record<string, unknown> = {};
    function Probe() { api = { ...useCloud(), ...usePaidHistory("snacks"), ...useExpenses("snacks") }; return null; }
    render(<TestStore><Probe /></TestStore>);
    expect(Object.keys(api).filter((key) => /delete|remove/i.test(key))).toEqual([]);
    expect(api).toHaveProperty("cancelBill");
    expect(api).toHaveProperty("voidExpense");
    expect(Object.keys(createMemoryRepo()).filter((key) => /delete|remove/i.test(key))).toEqual([]);
  });

  it("another owner cannot read this owner's bills or expenses", async () => {
    const mine = createMemoryRepo("owner-a");
    await mine.apply({ kind: "legacyBill", bill: bill("33333333-3333-4333-8333-333333333333", 0, 80) });
    await mine.apply({ kind: "addExpense", expense: { id: "44444444-4444-4444-8444-444444444444", shopType: "snacks", amount: 10, category: "Milk", note: "", date: "2026-11-24", status: "active" } });
    const theirs = await mine.asUser("owner-b").load();
    expect(theirs.bills).toEqual([]);
    expect(theirs.expenses).toEqual([]);
    expect(await mine.asUser("owner-b").findBill("snacks", 1)).toBeNull();
  });

  it("uploads earlier phone records once after sign-in without duplicates", async () => {
    const old = { ...bill("55555555-5555-4555-8555-555555555555", 0, 40), number: undefined };
    localStorage.setItem(historyKey("snacks"), JSON.stringify([old]));
    localStorage.setItem("shop-settings-v1", JSON.stringify({ snacks: { shopName: "Raghu Ice Cream", upiId: "raghu@bank" } }));
    const repo = createMemoryRepo();
    const first = render(<TestStore repo={repo}><History /></TestStore>);
    await waitFor(() => expect(repo.db.bills).toHaveLength(1));
    expect(repo.db.shops["owner-a"]?.["snacks"]).toEqual({ shopName: "Raghu Ice Cream", upiId: "raghu@bank" });
    first.unmount();
    localStorage.removeItem("cloud-migrated-v1:owner-a"); // even a repeated upload must not duplicate
    render(<TestStore repo={repo}><History /></TestStore>);
    await waitFor(() => expect(screen.getByLabelText("Today's total")).toHaveTextContent(/^₹40$/));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
    expect(repo.db.bills).toHaveLength(1);
    expect(localStorage.getItem(historyKey("snacks"))).not.toBeNull();
  });
});
