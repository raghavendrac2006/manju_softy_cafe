import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { shopTemplates, getShopTemplate, type ShopTemplate } from "@/data/shopTemplates";
import { readPaidHistory, type PaidBill } from "@/lib/paid-history";
import { categories, readBuyPrices, readExpenses } from "@/lib/owner-data";
import { PermanentError, type CloudExpense, type Op, type Repo, type ShopSettings, type Snapshot } from "@/lib/cloud-repo";

export type Quantities = Record<string, number>;
export type SyncStatus = "loading" | "saving" | "saved" | "offline";
type Draft = { id: string; quantities: Quantities; paid: boolean };

const empty: Snapshot = { shops: {}, buyPrices: {}, hasItems: {}, bills: [], openBills: [], expenses: [], expenseNames: [] };
const outboxKey = (user: string) => `cloud-outbox-v1:${user}`;
const cacheKey = (user: string) => `cloud-cache-v1:${user}`;
export const migratedKey = (user: string) => `cloud-migrated-v1:${user}`;
function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; }
}
function writeJson(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* memory copy still works */ } }

/** Applies a write to local state right away, so the screen never waits for the network. */
export function applyOp(data: Snapshot, op: Op): Snapshot {
  switch (op.kind) {
    case "shop": return { ...data, shops: { ...data.shops, [op.shopType]: { shopName: op.name, upiId: op.upiId } } };
    case "items": return { ...data, hasItems: { ...data.hasItems, [op.shopType]: true }, buyPrices: { ...data.buyPrices,
      [op.shopType]: Object.fromEntries(op.items.filter((item) => item.buyPrice !== null).map((item) => [item.key, item.buyPrice as number])) } };
    case "openBill": return data.openBills.some((bill) => bill.id === op.id) || data.bills.some((bill) => bill.id === op.id) ? data
      : { ...data, openBills: [{ id: op.id, shopType: op.shopType, number: null }, ...data.openBills] };
    case "payBill": {
      if (data.bills.some((bill) => bill.id === op.id)) return data;
      const number = data.openBills.find((bill) => bill.id === op.id)?.number ?? null;
      return { ...data, openBills: data.openBills.filter((bill) => bill.id !== op.id),
        bills: [{ id: op.id, shopType: op.shopType, number, paidAt: op.paidAt, status: "paid", items: op.items, total: op.total }, ...data.bills] };
    }
    case "legacyBill": return data.bills.some((bill) => bill.id === op.bill.id) ? data : { ...data, bills: [{ ...op.bill, number: null }, ...data.bills] };
    case "cancelBill": return { ...data, bills: data.bills.map((bill) => bill.id === op.id ? { ...bill, status: "cancelled" } : bill) };
    case "addExpense": return data.expenses.some((expense) => expense.id === op.expense.id) ? data : { ...data, expenses: [...data.expenses, op.expense] };
    case "voidExpense": return { ...data, expenses: data.expenses.map((expense) => expense.id === op.id ? { ...expense, status: "void" } : expense) };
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
const itemsOp = (shop: ShopTemplate, prices: Record<string, number>): Op => ({ kind: "items", shopType: shop.id,
  items: shop.items.map((item) => ({ key: item.id, name: item.name, price: item.price, buyPrice: prices[item.id] ?? null })) });

type Store = {
  data: Snapshot | null; status: SyncStatus; drafts: Record<string, Draft>; loadError: boolean;
  enqueue: (op: Op) => void; setBill: (shopType: string, q: Quantities) => void; markPaid: (template: ShopTemplate) => void;
  findBill: (shopType: string, number: number) => Promise<PaidBill | null | "offline">; retry: () => void;
};
const Ctx = createContext<Store | null>(null);

export function CloudStoreProvider({ userId, repo, initial, children }: { userId: string; repo: Repo; initial?: Snapshot; children: ReactNode }) {
  const [data, setData] = useState<Snapshot | null>(initial ?? null);
  const dataRef = useRef<Snapshot | null>(initial ?? null);
  const [status, setStatus] = useState<SyncStatus>("loading");
  const [loadError, setLoadError] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const draftsRef = useRef(drafts);
  const outbox = useRef<Op[]>([]);
  const running = useRef(false);
  const retryTimer = useRef<number | undefined>(undefined);
  const commit = (next: Snapshot) => { dataRef.current = next; setData(next); writeJson(cacheKey(userId), next); };
  const overlay = (snapshot: Snapshot) => outbox.current.reduce(applyOp, snapshot);

  const drain = useCallback(async () => {
    if (running.current || !dataRef.current) return;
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
      writeJson(outboxKey(userId), outbox.current);
    }
    try { commit(overlay(await repo.load())); setStatus(outbox.current.length ? "saving" : "saved"); }
    catch { setStatus("offline"); retryTimer.current = window.setTimeout(() => void drain(), 15_000); }
    running.current = false;
    if (outbox.current.length) void drain();
  }, [repo, userId]);

  const enqueue = useCallback((op: Op) => {
    if (!dataRef.current) return;
    commit(applyOp(dataRef.current, op));
    outbox.current = [...outbox.current, op];
    writeJson(outboxKey(userId), outbox.current);
    setStatus("saving");
    void drain();
  }, [drain, userId]);

  const start = useCallback(async () => {
    outbox.current = readJson<Op[]>(outboxKey(userId), []);
    let snapshot: Snapshot;
    try { snapshot = await repo.load(); setLoadError(false); }
    catch {
      const cached = readJson<Snapshot | null>(cacheKey(userId), null);
      if (!cached) { setLoadError(true); setStatus("offline"); return; }
      snapshot = cached; setStatus("offline");
    }
    commit(overlay({ ...empty, ...snapshot }));
    if (!readJson(migratedKey(userId), false)) {
      for (const op of legacyOps(dataRef.current as Snapshot)) { commit(applyOp(dataRef.current as Snapshot, op)); outbox.current.push(op); }
      writeJson(outboxKey(userId), outbox.current);
      writeJson(migratedKey(userId), true);
    }
    if (!(dataRef.current as Snapshot).expenseNames.length) enqueue({ kind: "names", names: [...categories] });
    void drain();
  }, [repo, userId, drain, enqueue]);

  useEffect(() => {
    void start();
    const online = () => void drain();
    window.addEventListener("online", online);
    return () => { window.removeEventListener("online", online); window.clearTimeout(retryTimer.current); };
  }, [start, drain]);

  const setBill = (shopType: string, q: Quantities) => {
    const previous = draftsRef.current[shopType];
    if (previous?.paid && Object.keys(q).length > 0) return; // paid snapshots cannot change; clearing starts fresh
    const next = { ...draftsRef.current };
    if (Object.keys(q).length === 0) delete next[shopType];
    else {
      let id = previous && !previous.paid ? previous.id : undefined;
      if (!id) {
        // Reuse an unpaid numbered bill for this shop before creating a new number.
        const reusable = dataRef.current?.openBills.filter((bill) => bill.shopType === shopType).sort((a, b) => (b.number ?? Infinity) - (a.number ?? Infinity))[0];
        id = reusable?.id ?? crypto.randomUUID();
        if (!reusable) enqueue({ kind: "openBill", id, shopType });
      }
      next[shopType] = { id, quantities: q, paid: false };
    }
    draftsRef.current = next; setDrafts(next);
  };
  const markPaid = (template: ShopTemplate) => {
    const draft = draftsRef.current[template.id];
    if (!draft || draft.paid || !dataRef.current) return;
    const buyPrices = dataRef.current.buyPrices[template.id] ?? {};
    const items = template.items.filter((item) => (draft.quantities[item.id] ?? 0) > 0)
      .map((item) => ({ name: item.name, quantity: draft.quantities[item.id] ?? 0, price: item.price,
        costPerUnit: buyPrices[item.id] ?? 0, hasBuyPrice: buyPrices[item.id] !== undefined }));
    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    if (total <= 0) return;
    draftsRef.current = { ...draftsRef.current, [template.id]: { ...draft, paid: true } };
    setDrafts(draftsRef.current);
    enqueue({ kind: "payBill", id: draft.id, shopType: template.id, paidAt: new Date().toISOString(), items, total });
  };
  const findBill = async (shopType: string, number: number) => {
    const local = dataRef.current?.bills.find((bill) => bill.shopType === shopType && bill.number === number);
    if (local) return local;
    try { return await repo.findBill(shopType, number); } catch { return "offline" as const; }
  };
  return <Ctx.Provider value={{ data, status, drafts, loadError, enqueue, setBill, markPaid, findBill, retry: () => void start() }}>{children}</Ctx.Provider>;
}

export function useCloud() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCloud must be inside CloudStoreProvider");
  return v;
}

export function useShopStore() {
  const { data, enqueue } = useCloud();
  return {
    ready: data !== null,
    settings: data?.shops ?? {},
    buyPrices: (shopType: string) => data?.buyPrices[shopType] ?? {},
    saveSettings: (shopType: string, s: ShopSettings) => {
      enqueue({ kind: "shop", shopType, name: s.shopName, upiId: s.upiId });
      const template = getShopTemplate(shopType);
      if (template && !data?.hasItems[shopType]) enqueue(itemsOp(template, {}));
    },
    saveBuyPrices: (shopType: string, prices: Record<string, number>) => {
      const template = getShopTemplate(shopType);
      if (template) enqueue(itemsOp(template, prices));
    },
  };
}

export function useBill(shopType: string) {
  const { drafts, data, setBill, markPaid } = useCloud();
  const draft = drafts[shopType];
  const number = draft ? (data?.openBills.find((bill) => bill.id === draft.id)?.number ?? data?.bills.find((bill) => bill.id === draft.id)?.number ?? null) : null;
  return { quantities: draft?.quantities ?? {}, paid: draft?.paid ?? false, number, hasDraft: Boolean(draft),
    setQuantities: (q: Quantities) => setBill(shopType, q), markPaid };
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
    addExpense: (expense: Omit<CloudExpense, "shopType" | "status">) => enqueue({ kind: "addExpense", expense: { ...expense, shopType, status: "active" } }),
    voidExpense: (id: string) => enqueue({ kind: "voidExpense", id }) };
}
