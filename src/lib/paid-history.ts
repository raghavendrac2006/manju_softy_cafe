import { roundMoney } from "@/lib/validation";

export type PaidLine = { name: string; quantity: number; price: number; costPerUnit?: number; hasBuyPrice?: boolean };
export type PaidBill = {
  id: string;
  shopType: string;
  paidAt: string;
  status: "paid" | "cancelled";
  /** Sequential per shop; null until the cloud assigns it (e.g. created offline). */
  number?: number | null;
  paidBy?: "Cash" | "UPI";
  items: PaidLine[];
  total: number;
};

export const historyKey = (shopType: string) => `paid-bills-v1:${shopType}`;

function isPaidBill(value: unknown, shopType: string): value is PaidBill {
  if (!value || typeof value !== "object") return false;
  const bill = value as Partial<PaidBill>;
  return typeof bill.id === "string" && bill.shopType === shopType && bill.status === "paid"
    && typeof bill.paidAt === "string" && Number.isFinite(Date.parse(bill.paidAt))
    && typeof bill.total === "number" && Number.isFinite(bill.total) && bill.total > 0
    && Array.isArray(bill.items) && bill.items.length > 0 && bill.items.every((line) =>
      line && typeof line.name === "string" && Number.isInteger(line.quantity) && line.quantity > 0
      && typeof line.price === "number" && Number.isFinite(line.price) && line.price >= 0
      && (line.costPerUnit === undefined || (typeof line.costPerUnit === "number" && Number.isFinite(line.costPerUnit) && line.costPerUnit >= 0))
      && (line.hasBuyPrice === undefined || typeof line.hasBuyPrice === "boolean"));
}

export function readPaidHistory(shopType: string): PaidBill[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(historyKey(shopType)) ?? "[]");
    if (!Array.isArray(raw)) return [];
    const unique = new Map<string, PaidBill>();
    for (const bill of raw) if (isPaidBill(bill, shopType)) unique.set(bill.id, bill);
    return [...unique.values()];
  } catch { return []; }
}

export function writePaidHistory(shopType: string, bills: PaidBill[]): boolean {
  try {
    localStorage.setItem(historyKey(shopType), JSON.stringify(bills));
    return true;
  } catch { return false; }
}

/** Calendar days follow the shop device's local time, not UTC. */
export function todaySummary(bills: PaidBill[], now: Date) {
  const today = bills.filter((bill) => bill.status === "paid"
    && new Date(bill.paidAt).toDateString() === now.toDateString())
    .sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt));
  return { bills: today, count: today.length, total: roundMoney(today.reduce((sum, bill) => sum + bill.total, 0)) };
}