import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BillScreen } from "@/components/bill-screen";
import { QrScreen } from "@/components/qr-screen";
import { ItemsScreen } from "@/components/items-screen";
import { OwnerScreen } from "@/components/owner-screen";
import { getShopTemplate } from "@/data/shopTemplates";
import { applyOp, useBill, useCatalog } from "@/lib/cloud-store";
import { gridItems, matchingExpenseNames, templateCatalog } from "@/lib/item-catalog";
import { closeCart, createMemoryRepo, emptySnapshot, openCart, TestStore } from "@/test/memory-repo";

const template = getShopTemplate("snacks");
if (!template) throw new Error("Missing ice cream template");
const shop = template;
beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function Flow() {
  const [qr, setQr] = useState(false);
  return qr ? <QrScreen template={shop} shopName="Ice Cream" upiId="test@bank" onBack={() => setQr(false)} onNewBill={() => setQr(false)} onOpenSettings={() => {}} /> : <BillScreen template={shop} shopName="Ice Cream" onNext={() => setQr(true)} />;
}
function CatalogProbe() {
  const { items, saveItems } = useCatalog(shop);
  const { markPaid } = useBill(shop.id);
  return <><button onClick={() => markPaid(shop)}>Pay snapshot</button><button onClick={() => saveItems(items.map((item) => item.key === "samosa" ? { ...item, archived: true } : item))}>Archive samosa</button></>;
}

describe("Day 8 billing rules", () => {
  it("archiving hides a tile but keeps the paid bill's original name and ₹20 price", async () => {
    const repo = createMemoryRepo();
    await repo.apply({ kind: "items", shopType: "snacks", items: templateCatalog(shop) });
    render(<TestStore repo={repo}><Flow /><CatalogProbe /></TestStore>);
    fireEvent.click(await screen.findByRole("button", { name: "Add Samosa, ₹20" }));
    fireEvent.click(screen.getByText("Pay snapshot"));
    await waitFor(() => expect(repo.db.bills[0]?.status).toBe("paid"));
    fireEvent.click(screen.getByText("Archive samosa"));
    expect(screen.queryByRole("button", { name: "Add Samosa, ₹20" })).not.toBeInTheDocument();
    expect(repo.db.bills[0]?.items).toEqual([expect.objectContaining({ name: "Samosa", price: 20, quantity: 1 })]);
    await waitFor(() => expect(repo.db.catalog?.["owner-a"]?.["snacks"]?.find((item) => item.key === "samosa")?.archived).toBe(true));
  });

  it("switching open bills preserves sequential numbers 0001/0002 and each quantity", async () => {
    const repo = createMemoryRepo();
    render(<TestStore repo={repo}><Flow /></TestStore>);
    fireEvent.click(screen.getByRole("button", { name: "Add Samosa, ₹20" }));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent("0001"));
    fireEvent.click(screen.getByRole("button", { name: /^New bill$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add Vanilla Cone, ₹40" }));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent("0002"));
    fireEvent.click(screen.getByRole("tab", { name: "#0001 ₹20" }));
    expect(screen.getByLabelText("Bill number")).toHaveTextContent("0001");
    expect(screen.getByLabelText("Bill total")).toHaveTextContent(/^₹20$/);
    openCart();
    expect(screen.getByLabelText("Samosa quantity")).toHaveTextContent("1");
    closeCart();
    fireEvent.click(screen.getByRole("tab", { name: "#0002 ₹40" }));
    expect(screen.getByLabelText("Bill number")).toHaveTextContent("0002");
    openCart();
    expect(screen.getByLabelText("Vanilla Cone quantity")).toHaveTextContent("1");
    expect(repo.db.bills.map((bill) => bill.number)).toEqual([1, 2]);
  });

  it("returning from QR to the same bill and adding one cone changes the QR amount from ₹20 to ₹60", async () => {
    render(<TestStore><Flow /></TestStore>);
    fireEvent.click(screen.getByRole("button", { name: "Add Samosa, ₹20" }));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent("0001"));
    fireEvent.click(screen.getByRole("button", { name: "Checkout" }));
    fireEvent.click(screen.getByRole("button", { name: "Dine in" }));
    expect(screen.getByLabelText("Amount to pay")).toHaveTextContent(/^₹20$/);
    fireEvent.click(screen.getByRole("button", { name: "Back to items" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Vanilla Cone, ₹40" }));
    fireEvent.click(screen.getByRole("button", { name: "Checkout" }));
    fireEvent.click(screen.getByRole("button", { name: "Dine in" }));
    expect(screen.getByLabelText("Amount to pay")).toHaveTextContent(/^₹60$/);
    expect(screen.getByLabelText("Bill number")).toHaveTextContent("0001");
  });

  it("a restarted store reads the same open bill number and quantities from the cloud", async () => {
    const repo = createMemoryRepo();
    const first = render(<TestStore repo={repo}><Flow /></TestStore>);
    fireEvent.click(screen.getByRole("button", { name: "Add Samosa, ₹20" }));
    openCart();
    fireEvent.click(screen.getByRole("button", { name: "Add one Samosa" }));
    await waitFor(() => expect(repo.db.tickets?.[repo.db.bills[0]?.id ?? ""]?.quantities).toEqual({ samosa: 2 }));
    first.unmount();
    render(<TestStore repo={repo}><Flow /></TestStore>);
    await waitFor(() => expect(screen.getByLabelText("Bill total")).toHaveTextContent(/^₹40$/));
    expect(screen.getByLabelText("Bill number")).toHaveTextContent("0001");
    expect(repo.db.bills).toHaveLength(1);
  });

  it("grid visibility is separate from archiving and tile order follows saved positions", () => {
    const catalog = templateCatalog(shop).map((item, index) => ({ ...item, order: 5 - index, inGrid: item.key !== "chips", archived: item.key === "samosa" }));
    expect(gridItems(catalog).map((item) => item.key)).toEqual(["cold-drink", "chocolate-cone", "vanilla-cone"]);
    expect(catalog.find((item) => item.key === "chips")?.archived).toBe(false);
  });

  it("restoring an archived item makes its original ₹20 tile available again", async () => {
    const repo = createMemoryRepo();
    await repo.apply({ kind: "items", shopType: "snacks", items: templateCatalog(shop).map((item) => ({ ...item, archived: item.key === "samosa" })) });
    render(<TestStore repo={repo}><ItemsScreen template={shop} /></TestStore>);
    fireEvent.click(await screen.findByRole("button", { name: "Restore Samosa" }));
    await waitFor(() => expect(repo.db.catalog?.["owner-a"]?.["snacks"]?.find((item) => item.key === "samosa")?.archived).toBe(false));
  });

  it("cancelling an open bill retains its number and total in history without reopening it", async () => {
    const repo = createMemoryRepo();
    render(<TestStore repo={repo}><Flow /></TestStore>);
    fireEvent.click(screen.getByRole("button", { name: "Add Samosa, ₹20" }));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent("0001"));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    openCart();
    fireEvent.click(screen.getByRole("button", { name: "Cancel bill" }));
    expect(screen.getByLabelText("Bill total")).toHaveTextContent(/^₹0$/);
    await waitFor(() => expect(repo.db.bills[0]).toMatchObject({ status: "cancelled", number: 1, total: 20 }));
    fireEvent.click(screen.getByRole("button", { name: "Add Samosa, ₹20" }));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent("0002"));
  });
});

describe("Expense name matching", () => {
  const stats = [{ name: "Milk delivery", lastAmount: 120, category: "Milk", count: 3, total: 360 }, { name: "Electricity", lastAmount: 500, category: "Electricity", count: 1, total: 500 }];
  it("matches typed letters case-insensitively and excludes unrelated names", () => {
    expect(matchingExpenseNames(stats, " MIL ")).toEqual([stats[0]]);
    expect(matchingExpenseNames(stats, "zzz")).toEqual([]);
    expect(matchingExpenseNames(stats, "")).toEqual([]);
  });
  it("selecting a matching name fills its last ₹120 amount and Milk category", async () => {
    render(<OwnerScreen shopType="snacks" shopName="Ice Cream" bills={[]} expenses={[]} expenseNames={stats.map((entry) => entry.name)} nameStats={stats} onEdit={() => {}} onAddExpense={() => {}} onVoidExpense={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: "Add expense" }));
    fireEvent.change(screen.getByLabelText("Expense name"), { target: { value: "mil" } });
    fireEvent.click(screen.getByRole("button", { name: /Milk delivery Last ₹120 · Milk 3 times · Total ₹360/ }));
    expect(screen.getByLabelText("Amount (₹)")).toHaveValue(120);
    expect(screen.getByLabelText("Category")).toHaveValue("Milk");
  });

  it("named expense retries count once and voiding subtracts its ₹120 spending once", () => {
    const expense = { id: "expense-1", shopType: "snacks", name: "Milk delivery", amount: 120, category: "Milk", note: "", date: "2026-11-25", status: "active" as const };
    const op = { kind: "addExpense" as const, expense };
    const added = applyOp(applyOp(emptySnapshot(), op), op);
    expect(added.nameStats).toEqual([{ name: "Milk delivery", lastAmount: 120, category: "Milk", count: 1, total: 120 }]);
    const voided = applyOp(applyOp(added, { kind: "voidExpense", id: expense.id }), { kind: "voidExpense", id: expense.id });
    expect(voided.nameStats?.[0]?.count).toBe(0);
    expect(voided.nameStats?.[0]?.total).toBe(0);
    expect(voided.expenseNames).toContain("Milk delivery");
  });
});