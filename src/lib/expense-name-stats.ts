import type { ExpenseName } from "@/lib/cloud-repo";
import type { Expense } from "@/lib/owner-data";

/** Apply the same increment/void effect locally while the cloud trigger catches up. */
export function updateExpenseNameStats(stats: ExpenseName[], expense: Expense, delta: 1 | -1): ExpenseName[] {
  const name = expense.name?.trim();
  if (!name) return stats;
  const old = stats.find((entry) => entry.name === name);
  const next = { name, lastAmount: delta === 1 ? expense.amount : old?.lastAmount ?? 0, category: expense.category,
    count: Math.max(0, (old?.count ?? 0) + delta), total: Math.max(0, Math.round(((old?.total ?? 0) + expense.amount * delta) * 100) / 100) };
  return [...stats.filter((entry) => entry.name !== name), next];
}