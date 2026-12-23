import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { PaidBill, PaidLine } from "@/lib/paid-history";
import { localDate, validDate, type ExpenseFrequency } from "@/lib/owner-data";
import { PermanentError, type CloudExpense, type Op, type Repo, type Snapshot } from "@/lib/cloud-repo";
import { isSafeImageUrl, isUuid, isValidMoney, isValidUpiId, roundMoney } from "@/lib/validation";

type BillRow = { id: string; shop_type: string; bill_number: number; status: string; paid_at: string | null; created_at: string; items: Json; total: number };

const toBill = (row: BillRow): PaidBill => ({
  id: row.id, shopType: row.shop_type, number: row.bill_number, status: row.status === "cancelled" ? "cancelled" : "paid",
  paidAt: row.paid_at ?? row.created_at, items: (Array.isArray(row.items) ? row.items : []) as unknown as PaidLine[], total: Number(row.total),
});

/** Network failures retry; errors returned by the database are rule violations and are permanent. */
function check(error: { message: string; code?: string } | null) {
  if (!error) return;
  const network = !error.code || /fetch|network|timeout/i.test(error.message);
  throw network ? new Error(error.message) : new PermanentError(`${error.code}: ${error.message}`);
}

function validateOp(op: Op) {
  switch (op.kind) {
    case "shop":
      if (!op.name.trim() || op.name.trim().length > 120) throw new PermanentError("Invalid shop name");
      if (!isValidUpiId(op.upiId)) throw new PermanentError("Invalid UPI ID");
      return;
    case "items":
      for (const item of op.items) {
        if (!item.key.trim() || !item.name.trim() || item.name.trim().length > 120) throw new PermanentError("Invalid item name");
        if (!isValidMoney(item.price)) throw new PermanentError("Invalid item price");
        if (item.buyPrice !== null && !isValidMoney(item.buyPrice)) throw new PermanentError("Invalid buy price");
        if (item.imageUrl && !isSafeImageUrl(item.imageUrl)) throw new PermanentError("Unsafe image URL");
      }
      return;
    case "openBill":
    case "cancelBill":
      if (!isUuid(op.id)) throw new PermanentError("Invalid bill ID");
      return;
    case "draftBill":
      if (!isUuid(op.id) || !isValidMoney(op.total)) throw new PermanentError("Invalid draft bill");
      return;
    case "payBill":
      if (!isUuid(op.id) || !isValidMoney(op.total, { min: 0.01 }) || op.items.length === 0) throw new PermanentError("Invalid paid bill");
      return;
    case "legacyBill":
      if (!isUuid(op.bill.id) || !isValidMoney(op.bill.total, { min: 0.01 }) || op.bill.items.length === 0) throw new PermanentError("Invalid legacy bill");
      return;
    case "addExpense": {
      const e = op.expense;
      if (!isUuid(e.id) || !isValidMoney(e.amount, { min: 0.01 }) || !validDate(e.date) || !e.category.trim()) {
        throw new PermanentError("Invalid expense");
      }
      if (e.note.length > 300 || (e.name && e.name.length > 60)) throw new PermanentError("Expense text too long");
      return;
    }
    case "voidExpense":
      if (!isUuid(op.id)) throw new PermanentError("Invalid expense ID");
      return;
    case "names":
      if (op.names.some((name) => !name.trim() || name.trim().length > 60)) throw new PermanentError("Invalid expense name");
      return;
  }
}

function toFrequency(value: unknown): ExpenseFrequency | undefined {
  return value === "daily" || value === "weekly" || value === "monthly" ? value : undefined;
}

function isMissingFrequencyColumnError(error: { message: string; code?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42703" || error.code === "PGRST204" || /frequency/i.test(error.message);
}
export const supabaseRepo: Repo = {
  async load() {
    const since = new Date(); since.setDate(since.getDate() - 40);
    const [shops, items, bills, opens, expenses, names] = await Promise.all([
      supabase.from("shops").select("shop_type, name, upi_id"),
      supabase.from("items").select("*"),
      supabase.from("bills").select("id, shop_type, bill_number, status, paid_at, created_at, items, total")
        .in("status", ["paid", "cancelled"]).or(`paid_at.gte.${since.toISOString()},cancelled_at.gte.${since.toISOString()}`).order("paid_at", { ascending: false }).limit(1000),
      supabase.from("bills").select("id, shop_type, bill_number, draft_quantities, items").eq("status", "open").order("bill_number", { ascending: false }),
      supabase.from("expenses").select("*")
        .gte("expense_date", localDate(since)).limit(1000),
      supabase.rpc("expense_name_suggestions"),
    ]);
    for (const result of [shops, items, bills, opens, expenses, names]) check(result.error);
    const snapshot: Snapshot = { shops: {}, buyPrices: {}, hasItems: {}, bills: (bills.data ?? []).map(toBill),
      catalog: {}, nameStats: (names.data ?? []).map((row) => ({ name: row.name, lastAmount: Number(row.last_amount), category: row.category, count: Number(row.usage_count), total: Number(row.total_spent) })),
      openBills: (opens.data ?? []).map((row) => ({ id: row.id, shopType: row.shop_type, number: row.bill_number, quantities: row.draft_quantities as Record<string, number>, items: row.items as unknown as import("@/lib/cloud-repo").TicketItem[] })),
      expenses: (expenses.data ?? []).map((row): CloudExpense => {
        const frequency = toFrequency((row as Record<string, unknown>)["frequency"]);
        return { id: row.id, shopType: row.shop_type, date: row.expense_date,
          amount: Number(row.amount), category: row.category, note: row.note, name: row.name,
          ...(frequency ? { frequency } : {}),
          status: row.status === "void" ? "void" : "active" };
      }),
      expenseNames: (names.data ?? []).map((row) => row.name) };
    for (const row of shops.data ?? []) snapshot.shops[row.shop_type] = { shopName: row.name, upiId: row.upi_id };
    for (const row of items.data ?? []) {
      const catalog = snapshot.catalog;
      if (catalog) (catalog[row.shop_type] ??= []).push({ key: row.item_key, name: row.name, price: Number(row.price), buyPrice: row.buy_price === null ? null : Number(row.buy_price), emoji: row.emoji, archived: row.archived, inGrid: row.in_grid, order: row.grid_order,
        ...(row.category ? { category: row.category } : {}), ...(row.image_url ? { imageUrl: row.image_url } : {}) });
      snapshot.hasItems[row.shop_type] = true;
      const prices = (snapshot.buyPrices[row.shop_type] ??= {});
      if (row.buy_price !== null) prices[row.item_key] = Number(row.buy_price);
    }
    return snapshot;
  },
  async apply(op: Op) {
    validateOp(op);
    switch (op.kind) {
      case "shop":
        return check((await supabase.from("shops").upsert({ shop_type: op.shopType, name: op.name.trim(), upi_id: op.upiId.trim() }, { onConflict: "user_id,shop_type" })).error);
      case "items":
        return check((await supabase.from("items").upsert(op.items.map((item) => ({ shop_type: op.shopType, item_key: item.key,
          name: item.name.trim(), price: roundMoney(item.price), buy_price: item.buyPrice === null ? null : roundMoney(item.buyPrice), emoji: item.emoji ?? "🍦", archived: item.archived ?? false, in_grid: item.inGrid ?? true, grid_order: item.order ?? 0, category: (item.category ?? "").trim(), image_url: (item.imageUrl ?? "").trim() })), { onConflict: "user_id,shop_type,item_key" })).error);
      case "openBill":
        return check((await supabase.from("bills").upsert({ id: op.id, shop_type: op.shopType }, { onConflict: "id", ignoreDuplicates: true })).error);
      case "draftBill":
        return check((await supabase.from("bills").update({ draft_quantities: op.quantities, items: op.items as unknown as NonNullable<Json>, total: roundMoney(op.total) }).eq("id", op.id).eq("status", "open")).error);
      case "payBill":
        return check((await supabase.from("bills").upsert({ id: op.id, shop_type: op.shopType, status: "paid", paid_at: op.paidAt,
          items: op.items as unknown as NonNullable<Json>, total: roundMoney(op.total) }, { onConflict: "id" })).error);
      case "legacyBill":
        return check((await supabase.from("bills").upsert({ id: op.bill.id, shop_type: op.bill.shopType, status: "paid", paid_at: op.bill.paidAt,
          created_at: op.bill.paidAt, items: op.bill.items as unknown as NonNullable<Json>, total: op.bill.total }, { onConflict: "id", ignoreDuplicates: true })).error);
      case "cancelBill":
        return check((await supabase.from("bills").update({ status: "cancelled" }).eq("id", op.id)).error);
      case "addExpense": {
        const e = op.expense;
        const base = { id: e.id, shop_type: e.shopType, expense_date: e.date, amount: roundMoney(e.amount),
          category: e.category, note: e.note, name: e.name ?? "", status: e.status };
        const withFreq = e.frequency ? { ...base, frequency: e.frequency } : base;
        const res = await supabase.from("expenses").upsert(withFreq as typeof base, { onConflict: "id", ignoreDuplicates: true });
        if (e.frequency && isMissingFrequencyColumnError(res.error)) {
          return check((await supabase.from("expenses").upsert(base, { onConflict: "id", ignoreDuplicates: true })).error);
        }
        return check(res.error);
      }
      case "voidExpense":
        return check((await supabase.from("expenses").update({ status: "void" }).eq("id", op.id)).error);
      case "names":
        return check((await supabase.from("expense_names").upsert(op.names.map((name) => ({ name })), { onConflict: "user_id,name", ignoreDuplicates: true })).error);
    }
  },
  async findBill(shopType, number) {
    const { data, error } = await supabase.from("bills").select("id, shop_type, bill_number, status, paid_at, created_at, items, total")
      .eq("shop_type", shopType).eq("bill_number", number).in("status", ["paid", "cancelled"]).maybeSingle();
    check(error);
    return data ? toBill(data) : null;
  },
};
