import { createContext, useContext, useState, type ReactNode } from "react";

/** In-memory bills per shop type (quantity by item id). Cleared on reload by design. */
export type Quantities = Record<string, number>;
type BillStore = { bills: Record<string, Quantities>; setBill: (shopType: string, q: Quantities) => void };

const Ctx = createContext<BillStore | null>(null);

export function BillStoreProvider({ children }: { children: ReactNode }) {
  const [bills, setBills] = useState<Record<string, Quantities>>({});
  const setBill = (shopType: string, q: Quantities) => setBills((prev) => ({ ...prev, [shopType]: q }));
  return <Ctx.Provider value={{ bills, setBill }}>{children}</Ctx.Provider>;
}

export function useBill(shopType: string) {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBill must be inside BillStoreProvider");
  const quantities = v.bills[shopType] ?? {};
  return { quantities, setQuantities: (q: Quantities) => v.setBill(shopType, q) };
}
