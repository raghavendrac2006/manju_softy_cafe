import type { PaidBill, PaidLine } from "@/lib/paid-history";
import type { Expense } from "@/lib/owner-data";

export type ShopSettings = { shopName: string; upiId: string };
export type CloudExpense = Expense & { shopType: string; status: "active" | "void" };
export type OpenBill = { id: string; shopType: string; number: number | null; quantities?: Record<string, number>; items?: TicketItem[] };
export type TicketItem = { id: string; name: string; price: number; emoji?: string };
export type ExpenseName = { name: string; lastAmount: number; category: string; count: number; total: number };
export type Snapshot = {
  shops: Record<string, ShopSettings>;
  buyPrices: Record<string, Record<string, number>>;
  hasItems: Record<string, boolean>;
  bills: PaidBill[];
  openBills: OpenBill[];
  expenses: CloudExpense[];
  expenseNames: string[];
  catalog?: Record<string, ItemRow[]>;
  nameStats?: ExpenseName[];
};
export type ItemRow = { key: string; name: string; price: number; buyPrice: number | null; emoji?: string; archived?: boolean; inGrid?: boolean; order?: number; category?: string; imageUrl?: string };
/** Every operation is idempotent so the outbox can retry it safely after a dropped connection. */
export type Op =
  | { kind: "shop"; shopType: string; name: string; upiId: string }
  | { kind: "items"; shopType: string; items: ItemRow[] }
  | { kind: "openBill"; id: string; shopType: string }
  | { kind: "draftBill"; id: string; quantities: Record<string, number>; items: TicketItem[]; total: number }
  | { kind: "payBill"; id: string; shopType: string; paidAt: string; items: PaidLine[]; total: number; paidBy?: "Cash" | "UPI" }
  | { kind: "legacyBill"; bill: PaidBill }
  | { kind: "cancelBill"; id: string }
  | { kind: "addExpense"; expense: CloudExpense }
  | { kind: "voidExpense"; id: string }
  | { kind: "names"; names: string[] };

/** A rejected write (rule broken, bad data) will never succeed, so the outbox drops it. */
export class PermanentError extends Error {}

/** Storage backend. There is intentionally no delete: bills are cancelled and expenses voided. */
export interface Repo {
  load(): Promise<Snapshot>;
  apply(op: Op): Promise<void>;
  findBill(shopType: string, number: number): Promise<PaidBill | null>;
}

export const formatBillNumber = (n: number | null | undefined) => n == null ? "pending" : String(n).padStart(4, "0");
export const parseBillNumber = (text: string) => {
  const digits = text.trim().replace(/^#/, "");
  if (!/^\d{1,9}$/.test(digits)) return null;
  const value = Number(digits);
  return value > 0 ? value : null;
};
