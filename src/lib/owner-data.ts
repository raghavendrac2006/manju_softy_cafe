import { todaySummary, type PaidBill } from "@/lib/paid-history";

export type BuyPrices = Record<string, number>;
export const categories = ["Milk", "Sugar", "Electricity", "Rent", "Salary", "Other"] as const;
export type Expense = { id: string; amount: number; category: typeof categories[number]; note: string; date: string };
export const buyPricesKey = (shop: string) => `buy-prices-v1:${shop}`;
export const expensesKey = (shop: string) => `expenses-v1:${shop}`;
const fallback = new Map<string, unknown>();
function read(key: string): unknown {
  if (fallback.has(key)) return fallback.get(key);
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback.get(key); }
  catch { return fallback.get(key); }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); fallback.delete(key); return true; }
  catch { fallback.set(key, value); return false; }
}
export function readBuyPrices(shop: string): BuyPrices {
  const raw = read(buyPricesKey(shop));
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([, value]) => typeof value === "number" && Number.isFinite(value) && value >= 0));
}
export const writeBuyPrices = (shop: string, prices: BuyPrices) => write(buyPricesKey(shop), prices);
export function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isFinite(parsed.getTime()) && localDate(parsed) === value;
}
export function readExpenses(shop: string): Expense[] {
  const raw = read(expensesKey(shop));
  if (!Array.isArray(raw)) return [];
  return raw.filter((entry): entry is Expense => entry && typeof entry.id === "string"
    && typeof entry.amount === "number" && Number.isFinite(entry.amount) && entry.amount > 0
    && categories.includes(entry.category) && typeof entry.note === "string"
    && typeof entry.date === "string" && validDate(entry.date));
}
export const writeExpenses = (shop: string, expenses: Expense[]) => write(expensesKey(shop), expenses);
export function addExpense(shop: string, expense: Expense) {
  const expenses = [...readExpenses(shop), expense];
  return { expenses, stored: writeExpenses(shop, expenses) };
}
export function deleteExpense(shop: string, id: string) {
  const expenses = readExpenses(shop).filter((expense) => expense.id !== id);
  return { expenses, stored: writeExpenses(shop, expenses) };
}
export function ownerSummary(bills: PaidBill[], expenses: Expense[], now: Date) {
  const today = todaySummary(bills, now);
  const cost = today.bills.reduce((sum, bill) => sum + bill.items.reduce((s, line) => s + (line.costPerUnit ?? 0) * line.quantity, 0), 0);
  const todaysExpenses = expenses.filter((expense) => expense.date === localDate(now));
  const expenseTotal = todaysExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const round = (value: number) => Math.round(value * 100) / 100;
  return { sales: today.total, cost: round(cost), expenses: round(expenseTotal),
    profit: round(today.total - cost - expenseTotal), todaysExpenses,
    missingBuyPrice: today.bills.some((bill) => bill.items.some((line) => line.hasBuyPrice === false || line.costPerUnit === undefined)) };
}

/** Use calendar arithmetic, not 24-hour offsets, across daylight-saving changes. */
export function weeklySummary(bills: PaidBill[], expenses: Expense[], now: Date) {
  const days = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 12);
    return { date, ...ownerSummary(bills, expenses, date) };
  });
  const sum = (key: "sales" | "cost" | "expenses" | "profit") =>
    Math.round(days.reduce((total, day) => total + day[key], 0) * 100) / 100;
  return { days, sales: sum("sales"), cost: sum("cost"), expenses: sum("expenses"), profit: sum("profit") };
}

export function topItemsToday(bills: PaidBill[], now: Date) {
  const items = new Map<string, { name: string; quantity: number; sales: number }>();
  for (const bill of todaySummary(bills, now).bills) {
    for (const line of bill.items) {
      const item = items.get(line.name) ?? { name: line.name, quantity: 0, sales: 0 };
      item.quantity += line.quantity;
      item.sales += line.quantity * line.price;
      items.set(line.name, item);
    }
  }
  return [...items.values()].sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
    .slice(0, 3).map((item) => ({ ...item, sales: Math.round(item.sales * 100) / 100 }));
}

export function dailySummaryText(shopName: string, bills: PaidBill[], expenses: Expense[], now: Date) {
  const summary = ownerSummary(bills, expenses, now);
  const top = topItemsToday(bills, now);
  const money = (value: number) => `₹${value.toLocaleString("en-IN")}`;
  return [shopName, now.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }), "",
    `Sales: ${money(summary.sales)}`, `Cost: ${money(summary.cost)}`, `Expenses: ${money(summary.expenses)}`,
    `Estimated profit: ${money(summary.profit)}`, "", "Top items today",
    ...(top.length ? top.map((item) => `${item.name}: ${item.quantity} sold, ${money(item.sales)}`) : ["No items sold yet today."]),
    ...(summary.missingBuyPrice ? ["", "Some items have no buy price, so profit may be higher than it really is."] : []),
  ].join("\n");
}