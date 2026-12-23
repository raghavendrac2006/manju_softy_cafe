import { fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { CloudStoreProvider, useExpenses } from "@/lib/cloud-store";
import { PermanentError, type CloudExpense, type Op, type Repo, type Snapshot } from "@/lib/cloud-repo";
import type { PaidBill } from "@/lib/paid-history";
import type { ItemRow } from "@/lib/cloud-repo";
import { updateExpenseNameStats } from "@/lib/expense-name-stats";
import { OwnerScreen } from "@/components/owner-screen";

type BillRow = Omit<PaidBill, "status"> & { status: "open" | "paid" | "cancelled"; userId: string };
type Db = {
  bills: BillRow[]; expenses: (CloudExpense & { userId: string })[];
  shops: Record<string, Record<string, { shopName: string; upiId: string }>>;
  prices: Record<string, Record<string, Record<string, number>>>; names: Record<string, string[]>;
  catalog?: Record<string, Record<string, ItemRow[]>>;
  tickets?: Record<string, { quantities: Record<string, number>; items: import("@/lib/cloud-repo").TicketItem[] }>;
};
export type MemoryRepo = Repo & { setOnline: (value: boolean) => void; db: Db; asUser: (id: string) => MemoryRepo };

/** In-memory stand-in for the cloud tables that mirrors their rules: per-owner rows, numbering, no deletes. */
export function createMemoryRepo(userId = "owner-a", db: Db = { bills: [], expenses: [], shops: {}, prices: {}, names: {} }): MemoryRepo {
  let online = true;
  const toBill = ({ userId: _owner, ...row }: BillRow): PaidBill => ({ ...row, status: row.status === "cancelled" ? "cancelled" : "paid" });
  const own = (id: string) => db.bills.find((row) => row.id === id && row.userId === userId);
  const insertBill = (bill: Omit<BillRow, "number" | "userId">) => {
    if (db.bills.some((row) => row.id === bill.id)) return;
    const number = Math.max(0, ...db.bills.filter((row) => row.userId === userId && row.shopType === bill.shopType).map((row) => row.number ?? 0)) + 1;
    db.bills.push({ ...bill, number, userId });
  };
  return {
    db,
    setOnline: (value) => { online = value; },
    asUser: (id) => createMemoryRepo(id, db),
    async load(): Promise<Snapshot> {
      if (!online) throw new Error("offline");
      const mine = db.bills.filter((bill) => bill.userId === userId);
      return {
        shops: db.shops[userId] ?? {}, buyPrices: db.prices[userId] ?? {},
        catalog: db.catalog?.[userId] ?? {},
        hasItems: Object.fromEntries(Object.keys(db.prices[userId] ?? {}).map((key) => [key, true])),
        bills: mine.filter((bill) => bill.status !== "open").map(toBill),
        openBills: mine.filter((bill) => bill.status === "open").map((bill) => ({ id: bill.id, shopType: bill.shopType, number: bill.number ?? null, ...db.tickets?.[bill.id] })),
        expenses: db.expenses.filter((expense) => expense.userId === userId).map(({ userId: _owner, ...expense }) => expense),
        expenseNames: db.names[userId] ?? [],
        nameStats: db.expenses.filter((expense) => expense.userId === userId && expense.status !== "void").reduce((stats, expense) => updateExpenseNameStats(stats, expense, 1), [] as import("@/lib/cloud-repo").ExpenseName[]),
      };
    },
    async apply(op: Op) {
      if (!online) throw new Error("offline");
      switch (op.kind) {
        case "shop": (db.shops[userId] ??= {})[op.shopType] = { shopName: op.name, upiId: op.upiId }; return;
        case "items": {
          const catalog = ((db.catalog ??= {})[userId] ??= {});
          const merged = new Map((catalog[op.shopType] ?? []).map((item) => [item.key, item]));
          for (const item of op.items) merged.set(item.key, { ...merged.get(item.key), ...item });
          const rows = [...merged.values()];
          catalog[op.shopType] = rows;
          (db.prices[userId] ??= {})[op.shopType] = Object.fromEntries(rows.filter((i) => i.buyPrice !== null).map((i) => [i.key, i.buyPrice as number])); return;
        }
        case "draftBill": { const row = own(op.id); if (row?.status === "open") { (db.tickets ??= {})[op.id] = { quantities: op.quantities, items: op.items }; row.total = op.total; } return; }
        case "openBill": insertBill({ id: op.id, shopType: op.shopType, status: "open", paidAt: new Date().toISOString(), items: [], total: 0 }); return;
        case "legacyBill": insertBill({ ...op.bill, status: "paid" }); return;
        case "payBill": {
          insertBill({ id: op.id, shopType: op.shopType, status: "open", paidAt: op.paidAt, items: [], total: 0 });
          const row = own(op.id);
          if (!row) throw new PermanentError("not yours");
          if (row.status !== "open") { if (row.total !== op.total) throw new PermanentError("Paid bills cannot be edited"); return; }
          Object.assign(row, { status: "paid", paidAt: op.paidAt, items: op.items, total: op.total, ...(op.paidBy ? { paidBy: op.paidBy } : {}) }); return;
        }
        case "cancelBill": { const row = own(op.id); if (row) row.status = "cancelled"; return; }
        case "addExpense": if (!db.expenses.some((e) => e.id === op.expense.id)) { db.expenses.push({ ...op.expense, userId }); if (op.expense.name) db.names[userId] = [...new Set([...(db.names[userId] ?? []), op.expense.name])]; } return;
        case "voidExpense": { const row = db.expenses.find((e) => e.id === op.id && e.userId === userId); if (row) row.status = "void"; return; }
        case "names": db.names[userId] = [...new Set([...(db.names[userId] ?? []), ...op.names])]; return;
      }
    },
    async findBill(shopType, number) {
      if (!online) throw new Error("offline");
      const row = db.bills.find((bill) => bill.userId === userId && bill.shopType === shopType && bill.number === number && bill.status !== "open");
      return row ? toBill(row) : null;
    },
  };
}

export const emptySnapshot = (): Snapshot => ({ shops: {}, buyPrices: {}, hasItems: {}, bills: [], openBills: [], expenses: [],
  expenseNames: ["Milk", "Sugar", "Electricity", "Rent", "Salary", "Other"] });

export function TestStore({ repo, initial, children }: { repo?: Repo; initial?: Partial<Snapshot>; children: ReactNode }) {
  return <CloudStoreProvider userId="owner-a" repo={repo ?? createMemoryRepo()} initial={{ ...emptySnapshot(), ...initial }}>{children}</CloudStoreProvider>;
}

export function OwnerWithStore({ bills, shopName = "Raghu Snacks" }: { bills: PaidBill[]; shopName?: string }) {
  const { expenses, names, addExpense, voidExpense } = useExpenses("snacks");
  return <OwnerScreen shopType="snacks" shopName={shopName} bills={bills} onEdit={() => {}}
    expenses={expenses} expenseNames={names} onAddExpense={addExpense} onVoidExpense={voidExpense} />;
}

/** The bill lines live in the cart sheet, opened from the cart button in the bottom bar. */
export const openCart = () => fireEvent.click(screen.getByRole("button", { name: /^View cart/ }));
export const closeCart = () => fireEvent.click(screen.getByRole("button", { name: "Close" }));
