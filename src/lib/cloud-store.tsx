import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { shopTemplates, getShopTemplate, defaultShopType, type ShopTemplate } from "@/data/shopTemplates";
import { TAKEAWAY_ID, normalizeTakeaway, takeawayItem } from "@/lib/takeaway";
import { readPaidHistory, type PaidBill } from "@/lib/paid-history";
import { categories, readBuyPrices, readExpenses } from "@/lib/owner-data";
import { PermanentError, type CloudExpense, type Op, type Repo, type ShopSettings, type Snapshot } from "@/lib/cloud-repo";
import { templateCatalog } from "@/lib/item-catalog";
import type { TicketItem } from "@/lib/cloud-repo";
import { updateExpenseNameStats } from "@/lib/expense-name-stats";
import { roundMoney, sanitizeQuantity } from "@/lib/validation";

export type Quantities = Record<string, number>;
export type SyncStatus = "loading" | "saving" | "saved" | "offline";
type Draft = { id: string; quantities: Quantities; paid: boolean; paidBy?: "Cash" | "UPI"; items?: TicketItem[] };

const empty: Snapshot = { shops: {}, buyPrices: {}, hasItems: {}, bills: [], openBills: [], expenses: [], expenseNames: [] };
const outboxKey = (user: string) => `cloud-outbox-v1:${user}`;
const cacheKey = (user: string) => `cloud-cache-v1:${user}`;
export const migratedKey = (user: string) => `cloud-migrated-v1:${user}`;
function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; }
}
function readOutbox(key: string): Op[] {
  const parsed = readJson<unknown>(key, []);
  return Array.isArray(parsed) ? (parsed as Op[]) : [];
}
function readCache(key: string): Snapshot | null {
  const parsed = readJson<unknown>(key, null);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Snapshot) : null;
}
function writeJson(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* memory copy still works */ } }

/** Applies a write to local state right away, so the screen never waits for the network. */
export function applyOp(data: Snapshot, op: Op): Snapshot {
  switch (op.kind) {
    case "shop": return { ...data, shops: { ...data.shops, [op.shopType]: { shopName: op.name, upiId: op.upiId } } };
    case "items": {
      const merged = new Map((data.catalog?.[op.shopType] ?? []).map((item) => [item.key, item]));
      for (const item of op.items) merged.set(item.key, { ...merged.get(item.key), ...item });
      const items = [...merged.values()];
      return { ...data, catalog: { ...data.catalog, [op.shopType]: items }, hasItems: { ...data.hasItems, [op.shopType]: true }, buyPrices: { ...data.buyPrices,
        [op.shopType]: Object.fromEntries(items.filter((item) => item.buyPrice !== null).map((item) => [item.key, item.buyPrice as number])) } };
    }
    case "openBill": return data.openBills.some((bill) => bill.id === op.id) || data.bills.some((bill) => bill.id === op.id) ? data
      : { ...data, openBills: [{ id: op.id, shopType: op.shopType, number: null }, ...data.openBills] };
    case "draftBill": return { ...data, openBills: data.openBills.map((bill) => bill.id === op.id ? { ...bill, quantities: op.quantities, items: op.items } : bill) };
    case "payBill": {
      if (data.bills.some((bill) => bill.id === op.id)) return data;
      const number = data.openBills.find((bill) => bill.id === op.id)?.number ?? null;
      return { ...data, openBills: data.openBills.filter((bill) => bill.id !== op.id),
        bills: [{ id: op.id, shopType: op.shopType, number, paidAt: op.paidAt, status: "paid", ...(op.paidBy ? { paidBy: op.paidBy } : {}), items: op.items, total: op.total }, ...data.bills] };
    }
    case "legacyBill": return data.bills.some((bill) => bill.id === op.bill.id) ? data : { ...data, bills: [{ ...op.bill, number: null }, ...data.bills] };
    case "cancelBill": {
      const open = data.openBills.find((bill) => bill.id === op.id);
      return { ...data, openBills: data.openBills.filter((bill) => bill.id !== op.id), bills: open ? [{ id: open.id, shopType: open.shopType, number: open.number, status: "cancelled", paidAt: new Date().toISOString(), items: (open.items ?? []).map((item) => ({ name: item.name, price: item.price, quantity: open.quantities?.[item.id] ?? 0 })), total: (open.items ?? []).reduce((sum, item) => sum + item.price * (open.quantities?.[item.id] ?? 0), 0) }, ...data.bills] : data.bills.map((bill) => bill.id === op.id ? { ...bill, status: "cancelled" } : bill) };
    }
    case "addExpense": return data.expenses.some((expense) => expense.id === op.expense.id) ? data : { ...data, expenses: [...data.expenses, op.expense], expenseNames: [...new Set([...data.expenseNames, ...(op.expense.name ? [op.expense.name] : [])])], nameStats: updateExpenseNameStats(data.nameStats ?? [], op.expense, 1) };
    case "voidExpense": {
      const expense = data.expenses.find((row) => row.id === op.id);
      return { ...data, expenses: data.expenses.map((row) => row.id === op.id ? { ...row, status: "void" } : row), nameStats: expense && expense.status !== "void" ? updateExpenseNameStats(data.nameStats ?? [], expense, -1) : data.nameStats ?? [] };
    }
    case "names": return { ...data, expenseNames: [...new Set([...data.expenseNames, ...op.names])] };
  }
}

/** Builds the one-time upload of this device's earlier (pre-cloud) records, skipping anything the cloud already has. */
export function legacyOps(data: Snapshot): Op[] {
  const ops: Op[] = [];
  const settings = readJson<Record<string, ShopSettings>>("shop-settings-v1", {});
  for (const shop of shopTemplates) {
    const saved = settings[shop.id];
    if (saved?.shopName && saved.upiId && !data.shops[shop.id]) ops.push({ kind: "shop", shopType: shop.id, name: saved.shopName, upiId: saved.upiId });
    const prices = readBuyPrices(shop.id);
    if (!data.hasItems[shop.id] && (saved || Object.keys(prices).length > 0)) ops.push(itemsOp(shop, prices));
    const known = new Set(data.bills.map((bill) => bill.id));
    for (const bill of readPaidHistory(shop.id).sort((a, b) => Date.parse(a.paidAt) - Date.parse(b.paidAt))) {
      if (!known.has(bill.id) && isUuid(bill.id)) ops.push({ kind: "legacyBill", bill });
    }
    const knownExpenses = new Set(data.expenses.map((expense) => expense.id));
    for (const expense of readExpenses(shop.id)) {
      if (!knownExpenses.has(expense.id) && isUuid(expense.id)) ops.push({ kind: "addExpense", expense: { ...expense, shopType: shop.id, status: "active" } });
    }
  }
  return ops;
}
const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const itemsOp = (shop: ShopTemplate, prices: Record<string, number>): Op => ({ kind: "items", shopType: shop.id, items: templateCatalog(shop, prices) });

type Store = {
  data: Snapshot | null; status: SyncStatus; pendingCount: number; drafts: Record<string, Draft>; loadError: boolean;
  enqueue: (op: Op) => void; setBill: (shopType: string, q: Quantities) => void; markPaid: (template: ShopTemplate, paidBy?: "Cash" | "UPI") => void;
  findBill: (shopType: string, number: number) => Promise<PaidBill | null | "offline">; retry: () => void;
  newBill: (shopType: string) => void; selectBill: (shopType: string, id: string) => void;
  cancelOpen: (shopType: string, id: string) => void;
};
const Ctx = createContext<Store | null>(null);

export function CloudStoreProvider({ userId, repo, initial, children }: { userId: string; repo: Repo; initial?: Snapshot; children: ReactNode }) {
  const [data, setData] = useState<Snapshot | null>(initial ?? null);
  const dataRef = useRef<Snapshot | null>(initial ?? null);
  const [status, setStatus] = useState<SyncStatus>("loading");
  const [pendingCount, setPendingCount] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const draftsRef = useRef(drafts);
  const outbox = useRef<Op[]>([]);
  const running = useRef(false);
  const retryTimer = useRef<number | undefined>(undefined);
  const commit = useCallback((next: Snapshot) => { dataRef.current = next; setData(next); writeJson(cacheKey(userId), next); }, [userId]);
  const overlay = (snapshot: Snapshot) => outbox.current.reduce(applyOp, snapshot);

  const drain = useCallback(async () => {
    if (running.current || !dataRef.current) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setStatus("offline");
      retryTimer.current = window.setTimeout(() => void drain(), 15_000);
      return;
    }
    running.current = true;
    window.clearTimeout(retryTimer.current);
    if (outbox.current.length) setStatus("saving");
    while (outbox.current.length) {
      const op = outbox.current[0] as Op;
      try { await repo.apply(op); }
      catch (error) {
        if (!(error instanceof PermanentError)) {
          setStatus("offline"); running.current = false;
          retryTimer.current = window.setTimeout(() => void drain(), 15_000);
          return;
        }
        console.error("Cloud rejected a change", error);
      }
      outbox.current = outbox.current.slice(1);
      setPendingCount(outbox.current.length);
      writeJson(outboxKey(userId), outbox.current);
    }
    try { commit(overlay(await repo.load())); setStatus(outbox.current.length ? "saving" : "saved"); }
    catch { setStatus("offline"); retryTimer.current = window.setTimeout(() => void drain(), 15_000); }
    running.current = false;
    if (outbox.current.length) void drain();
  }, [commit, repo, userId]);

  const enqueue = useCallback((op: Op) => {
    if (!dataRef.current) return;
    commit(applyOp(dataRef.current, op));
    outbox.current = [...outbox.current, op];
    setPendingCount(outbox.current.length);
    writeJson(outboxKey(userId), outbox.current);
    setStatus(typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "saving");
    void drain();
  }, [commit, drain, userId]);

  const start = useCallback(async () => {
    outbox.current = readOutbox(outboxKey(userId));
    setPendingCount(outbox.current.length);
    let snapshot: Snapshot;
    try { snapshot = await repo.load(); setLoadError(false); }
    catch {
      const cached = readCache(cacheKey(userId));
      if (!cached) { setLoadError(true); setStatus("offline"); return; }
      snapshot = cached; setStatus("offline");
    }
    commit(overlay({ ...empty, ...snapshot }));
    if (!readJson(migratedKey(userId), false)) {
      for (const op of legacyOps(dataRef.current as Snapshot)) { commit(applyOp(dataRef.current as Snapshot, op)); outbox.current.push(op); }
      setPendingCount(outbox.current.length);
      writeJson(outboxKey(userId), outbox.current);
      writeJson(migratedKey(userId), true);
    }
    if (!(dataRef.current as Snapshot).expenseNames.length) enqueue({ kind: "names", names: [...categories] });
    void drain();
  }, [commit, repo, userId, drain, enqueue]);

  useEffect(() => {
    void start();
    const online = () => void drain();
    window.addEventListener("online", online);
    return () => { window.removeEventListener("online", online); window.clearTimeout(retryTimer.current); };
  }, [start, drain]);

  const selectBill = (shopType: string, id: string) => {
    const bill = dataRef.current?.openBills.find((row) => row.id === id && row.shopType === shopType);
    if (!bill) return;
    draftsRef.current = { ...draftsRef.current, [shopType]: { id, quantities: bill.quantities ?? {}, items: bill.items ?? [], paid: false } };
    setDrafts(draftsRef.current);
  };
  const newBill = (shopType: string) => {
    const id = crypto.randomUUID();
    enqueue({ kind: "openBill", id, shopType });
    draftsRef.current = { ...draftsRef.current, [shopType]: { id, quantities: {}, items: [], paid: false } };
    setDrafts(draftsRef.current);
  };
  const cancelOpen = (shopType: string, id: string) => {
    enqueue({ kind: "cancelBill", id });
    const next = { ...draftsRef.current };
    delete next[shopType];
    draftsRef.current = next; setDrafts(next);
  };
  const setBill = (shopType: string, requested: Quantities) => {
    const sanitized = Object.fromEntries(
      Object.entries(requested).flatMap(([key, qty]) => {
        const clean = sanitizeQuantity(qty);
        return clean > 0 ? [[key, clean] as const] : [];
      }),
    );
    const q = normalizeTakeaway(sanitized);
    const previous = draftsRef.current[shopType];
    if (previous?.paid && Object.keys(q).length > 0) return; // paid snapshots cannot change; clearing starts fresh
    const next = { ...draftsRef.current };
    if (Object.keys(q).length === 0 && (!previous || previous.paid)) delete next[shopType];
    else {
      let id = previous && !previous.paid ? previous.id : undefined;
      if (!id) {
        // Reuse an unpaid numbered bill for this shop before creating a new number.
        const reusable = dataRef.current?.openBills.filter((bill) => bill.shopType === shopType).sort((a, b) => (b.number ?? Infinity) - (a.number ?? Infinity))[0];
        id = reusable?.id ?? crypto.randomUUID();
        if (!reusable) enqueue({ kind: "openBill", id, shopType });
      }
      const template = getShopTemplate(shopType);
      const catalog = dataRef.current?.catalog?.[shopType] ?? (template ? templateCatalog(template) : []);
      const oldItems = previous?.items ?? dataRef.current?.openBills.find((bill) => bill.id === id)?.items ?? [];
      const items = Object.keys(q).flatMap((key) => {
        if (key === TAKEAWAY_ID) return [takeawayItem];
        const old = oldItems.find((item) => item.id === key);
        const item = catalog.find((row) => row.key === key);
        return old ? [old] : item ? [{ id: item.key, name: item.name, price: item.price, emoji: item.emoji ?? "🍦" }] : [];
      });
      next[shopType] = { id, quantities: q, paid: false, items };
      enqueue({ kind: "draftBill", id, quantities: q, items, total: roundMoney(items.reduce((sum, item) => sum + item.price * (q[item.id] ?? 0), 0)) });
    }
    draftsRef.current = next; setDrafts(next);
  };
  const markPaid = (template: ShopTemplate, paidBy?: "Cash" | "UPI") => {
    const selected = draftsRef.current[template.id];
    const open = dataRef.current?.openBills.find((bill) => bill.shopType === template.id);
    const draft = selected ?? (open ? { id: open.id, quantities: open.quantities ?? {}, items: open.items ?? [], paid: false } : undefined);
    if (!draft || draft.paid || !dataRef.current) return;
    if (dataRef.current.bills.some((bill) => bill.id === draft.id)) return;
    const buyPrices = dataRef.current.buyPrices[template.id] ?? {};
    const items = (draft.items ?? template.items).filter((item) => (draft.quantities[item.id] ?? 0) > 0)
      .map((item) => ({ name: item.name, quantity: draft.quantities[item.id] ?? 0, price: item.price,
        costPerUnit: buyPrices[item.id] ?? 0, hasBuyPrice: item.id === TAKEAWAY_ID || buyPrices[item.id] !== undefined }));
    const total = roundMoney(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
    if (total <= 0) return;
    const resolvedPaidBy = paidBy ?? "UPI";
    draftsRef.current = { ...draftsRef.current, [template.id]: { ...draft, paid: true, paidBy: resolvedPaidBy } };
    setDrafts(draftsRef.current);
    enqueue({ kind: "payBill", id: draft.id, shopType: template.id, paidAt: new Date().toISOString(), items, total, paidBy: resolvedPaidBy });
  };
  const findBill = async (shopType: string, number: number) => {
    const local = dataRef.current?.bills.find((bill) => bill.shopType === shopType && bill.number === number);
    if (local) return local;
    try { return await repo.findBill(shopType, number); } catch { return "offline" as const; }
  };
  return <Ctx.Provider value={{ data, status, pendingCount, drafts, loadError, enqueue, setBill, markPaid, findBill, newBill, selectBill, cancelOpen, retry: () => void start() }}>{children}</Ctx.Provider>;
}

export function useCloud() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCloud must be inside CloudStoreProvider");
  return v;
}

export function useShopStore() {
  const { data, enqueue } = useCloud();
  // The café reuses the UPI ID saved during the earlier trial shop, so the owner need not type it again.
  const shops = data?.shops ?? {};
  const earlier = shops["snacks"];
  const settings = !shops[defaultShopType] && earlier?.upiId
    ? { ...shops, [defaultShopType]: { shopName: getShopTemplate(defaultShopType)?.name ?? earlier.shopName, upiId: earlier.upiId } } : shops;
  return {
    ready: data !== null,
    settings,
    buyPrices: (shopType: string) => data?.buyPrices[shopType] ?? {},
    saveSettings: (shopType: string, s: ShopSettings) => {
      enqueue({ kind: "shop", shopType, name: s.shopName, upiId: s.upiId });
      const template = getShopTemplate(shopType);
      if (template && !data?.hasItems[shopType]) enqueue(itemsOp(template, {}));
    },
    saveBuyPrices: (shopType: string, prices: Record<string, number>) => {
      const template = getShopTemplate(shopType);
      if (template) enqueue({ kind: "items", shopType, items: (data?.catalog?.[shopType] ?? templateCatalog(template)).map((item) => ({ ...item, buyPrice: prices[item.key] ?? null })) });
    },
  };
}

export function useBill(shopType: string) {
  const { drafts, data, setBill, markPaid, newBill, selectBill, cancelOpen } = useCloud();
  const openBills = (data?.openBills ?? []).filter((bill) => bill.shopType === shopType);
  const selected = drafts[shopType];
  const open = openBills[0];
  const draft = selected ?? (open ? { id: open.id, quantities: open.quantities ?? {}, items: open.items ?? [], paid: false } : undefined);
  const number = draft ? (data?.openBills.find((bill) => bill.id === draft.id)?.number ?? data?.bills.find((bill) => bill.id === draft.id)?.number ?? null) : null;
  const quantities = draft?.quantities ?? {};
  const setQuantities = (q: Quantities) => { if (!selected && open) selectBill(shopType, open.id); setBill(shopType, q); };
  const takeaway = (quantities[TAKEAWAY_ID] ?? 0) > 0;
  return { quantities, paid: draft?.paid ?? false, paidBy: draft?.paidBy, number, hasDraft: Boolean(draft), items: draft?.items ?? [], activeId: draft?.id, openBills,
    setQuantities, markPaid, takeaway,
    /** Dine in removes the charge line; takeaway adds it as the last line of the bill. */
    setTakeaway: (on: boolean) => { if (on !== takeaway) setQuantities(on ? { ...quantities, [TAKEAWAY_ID]: 1 } : Object.fromEntries(Object.entries(quantities).filter(([key]) => key !== TAKEAWAY_ID))); },
    newBill: () => newBill(shopType), selectBill: (id: string) => selectBill(shopType, id), cancelOpen: () => { if (draft && !draft.paid) cancelOpen(shopType, draft.id); } };
}

export function useCatalog(template: ShopTemplate) {
  const { data, enqueue } = useCloud();
  const items = data?.catalog?.[template.id] ?? templateCatalog(template, data?.buyPrices[template.id]);
  return { items, saveItems: (next: typeof items) => enqueue({ kind: "items", shopType: template.id, items: next }) };
}

export function usePaidHistory(shopType: string) {
  const { data, enqueue, findBill } = useCloud();
  return { ready: data !== null, bills: (data?.bills ?? []).filter((bill) => bill.shopType === shopType),
    cancelBill: (id: string) => enqueue({ kind: "cancelBill", id }), findBill: (number: number) => findBill(shopType, number) };
}

export function useExpenses(shopType: string) {
  const { data, enqueue } = useCloud();
  return { expenses: (data?.expenses ?? []).filter((expense) => expense.shopType === shopType),
    names: data?.expenseNames.length ? data.expenseNames : [...categories],
    nameStats: data?.nameStats ?? [],
    addExpense: (expense: Omit<CloudExpense, "shopType" | "status">) => enqueue({ kind: "addExpense", expense: { ...expense, shopType, status: "active" } }),
    voidExpense: (id: string) => enqueue({ kind: "voidExpense", id }) };
}
