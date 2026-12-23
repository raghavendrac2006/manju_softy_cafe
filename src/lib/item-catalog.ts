import type { ShopTemplate } from "@/data/shopTemplates";
import type { ExpenseName, ItemRow } from "@/lib/cloud-repo";

export const snackEmojis = ["🍦", "🍨", "🍧", "🍫", "🍪", "🍩", "🍰", "🧁", "🎂", "🥧", "🍮", "🍭", "🍬", "🍡", "🧇", "🥞", "🥐", "🥨", "🍿", "🥔", "🍟", "🍔", "🌭", "🍕", "🥪", "🌮", "🥟", "🥯", "🍞", "🧀", "🥜", "🍓", "🍌", "🥭", "🍍", "🥥", "🥤", "🧃", "🥛", "☕"];
export const defaultEmoji = (key: string) => ({ samosa: "🥟", chips: "🍟", "vanilla-cone": "🍦", "chocolate-cone": "🍫", "cold-drink": "🥤" })[key as "samosa"] ?? "🍦";
export const templateCatalog = (template: ShopTemplate, prices: Record<string, number> = {}): ItemRow[] => template.items.map((item, order) => ({ key: item.id, name: item.name, price: item.price, buyPrice: prices[item.id] ?? null, emoji: item.emoji ?? defaultEmoji(item.id), archived: false, inGrid: true, order,
  ...(item.category ? { category: item.category } : {}), ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}) }));
export const gridItems = (items: ItemRow[]) => items.filter((item) => !item.archived && item.inGrid !== false).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const otherCategory = "More";
export const itemCategory = (item: ItemRow) => item.category?.trim() || otherCategory;
/** Category tabs, in menu order. */
export const menuCategories = (items: ItemRow[]) => [...new Set(items.map(itemCategory))];
export const matchingExpenseNames = (names: ExpenseName[], query: string) => {
  const needle = query.trim().toLocaleLowerCase();
  return needle ? names.filter((entry) => entry.name.toLocaleLowerCase().includes(needle)).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)) : [];
};