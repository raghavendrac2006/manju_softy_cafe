import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type ShopSettings = { shopName: string; upiId: string };
type Store = {
  settings: Record<string, ShopSettings>;
  saveSettings: (shopType: string, s: ShopSettings) => void;
  ready: boolean;
};

const KEY = "shop-settings-v1";
const Ctx = createContext<Store | null>(null);

export function ShopStoreProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Record<string, ShopSettings>>({});
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setSettings(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);
  const saveSettings = (shopType: string, s: ShopSettings) =>
    setSettings((prev) => {
      const next = { ...prev, [shopType]: s };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  return <Ctx.Provider value={{ settings, saveSettings, ready }}>{children}</Ctx.Provider>;
}

export function useShopStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useShopStore must be inside ShopStoreProvider");
  return v;
}
