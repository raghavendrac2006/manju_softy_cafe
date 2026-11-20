import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { shopTemplates, type ShopTemplate } from "@/data/shopTemplates";
import { readPaidHistory, writePaidHistory, type PaidBill } from "@/lib/paid-history";
import { readBuyPrices } from "@/lib/owner-data";

/** In-memory bills per shop type (quantity by item id). Cleared on reload by design. */
export type Quantities = Record<string, number>;
type Draft = { id: string; quantities: Quantities; paid: boolean; stored: boolean };
type BillStore = {
  bills: Record<string, Draft>;
  histories: Record<string, PaidBill[]>;
  ready: boolean;
  setBill: (shopType: string, q: Quantities) => void;
  markPaid: (template: ShopTemplate) => void;
};

const Ctx = createContext<BillStore | null>(null);

export function BillStoreProvider({ children }: { children: ReactNode }) {
  const [bills, setBills] = useState<Record<string, Draft>>({});
  const drafts = useRef(bills);
  const [histories, setHistories] = useState<Record<string, PaidBill[]>>({});
  const historyRef = useRef(histories);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const loaded = Object.fromEntries(shopTemplates.map((shop) => [shop.id, readPaidHistory(shop.id)]));
    historyRef.current = loaded;
    setHistories(loaded);
    setReady(true);
  }, []);
  const setBill = (shopType: string, q: Quantities) => {
    const previous = drafts.current[shopType];
    // Paid snapshots cannot be edited; clearing explicitly starts a fresh draft.
    if (previous?.paid && Object.keys(q).length > 0) return;
    const draft = Object.keys(q).length === 0 ? undefined : {
      id: previous?.id ?? crypto.randomUUID(), quantities: q, paid: false, stored: true,
    };
    const next = { ...drafts.current };
    if (draft) next[shopType] = draft;
    else delete next[shopType];
    drafts.current = next;
    setBills(next);
  };
  const markPaid = (template: ShopTemplate) => {
    const draft = drafts.current[template.id];
    if (!draft || draft.paid) return;
    const buyPrices = readBuyPrices(template.id);
    const items = template.items.filter((item) => (draft.quantities[item.id] ?? 0) > 0)
      .map((item) => ({ name: item.name, quantity: draft.quantities[item.id] ?? 0, price: item.price,
        costPerUnit: buyPrices[item.id] ?? 0, hasBuyPrice: buyPrices[item.id] !== undefined }));
    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    if (total <= 0) return;
    const bill: PaidBill = { id: draft.id, shopType: template.id, paidAt: new Date().toISOString(), status: "paid", items, total };
    const merged = new Map([...readPaidHistory(template.id), ...(historyRef.current[template.id] ?? [])].map((entry) => [entry.id, entry]));
    if (!merged.has(bill.id)) merged.set(bill.id, bill);
    const history = [...merged.values()];
    const stored = writePaidHistory(template.id, history);
    historyRef.current = { ...historyRef.current, [template.id]: history };
    setHistories(historyRef.current);
    drafts.current = { ...drafts.current, [template.id]: { ...draft, paid: true, stored } };
    setBills(drafts.current);
  };
  return <Ctx.Provider value={{ bills, histories, ready, setBill, markPaid }}>{children}</Ctx.Provider>;
}

export function useBill(shopType: string) {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBill must be inside BillStoreProvider");
  const draft = v.bills[shopType];
  return { quantities: draft?.quantities ?? {}, paid: draft?.paid ?? false, stored: draft?.stored ?? true,
    setQuantities: (q: Quantities) => v.setBill(shopType, q), markPaid: v.markPaid };
}

export function usePaidHistory(shopType: string) {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePaidHistory must be inside BillStoreProvider");
  return { bills: v.histories[shopType] ?? [], ready: v.ready };
}
