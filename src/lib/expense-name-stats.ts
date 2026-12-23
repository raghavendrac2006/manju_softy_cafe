import type { ExpenseName } from "@/lib/cloud-repo";
import { validDate, type Expense } from "@/lib/owner-data";

/** Apply the same increment/void effect locally while the cloud trigger catches up. */
export function updateExpenseNameStats(stats: ExpenseName[], expense: Expense, delta: 1 | -1): ExpenseName[] {
  const name = expense.name?.trim();
  if (!name) return stats;
  const old = stats.find((entry) => entry.name === name);
  const next = { name, lastAmount: delta === 1 ? expense.amount : old?.lastAmount ?? 0, category: expense.category,
    count: Math.max(0, (old?.count ?? 0) + delta), total: Math.max(0, Math.round(((old?.total ?? 0) + expense.amount * delta) * 100) / 100) };
  return [...stats.filter((entry) => entry.name !== name), next];
}

function dayNumber(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Math.floor(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1) / 86_400_000);
}

/** Weekly items whose latest active purchase was 6 or more local calendar days ago. */
export function dueSoonRestockNames(expenses: Expense[], now: Date): string[] {
  const todayDay = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  const latestByItem = new Map<string, { label: string; date: string; frequency: string }>();
  for (const expense of expenses) {
    if (expense.status === "void" || !validDate(expense.date)) continue;
    const label = expense.name?.trim() || expense.category;
    if (!label) continue;
    const key = label.toLocaleLowerCase();
    const prev = latestByItem.get(key);
    if (!prev || expense.date >= prev.date) {
      latestByItem.set(key, { label, date: expense.date, frequency: expense.frequency ?? "daily" });
    }
  }
  const due: string[] = [];
  for (const entry of latestByItem.values()) {
    if (entry.frequency === "weekly" && todayDay - dayNumber(entry.date) >= 6) {
      due.push(entry.label);
    }
  }
  return due.sort((a, b) => a.localeCompare(b));
}