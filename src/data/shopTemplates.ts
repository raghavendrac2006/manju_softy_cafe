import { Scissors, UtensilsCrossed, IceCreamCone, type LucideIcon } from "lucide-react";

/** Edit this file to change shop types, their icons, or default items/prices (in ₹). */
export type ShopItem = { id: string; name: string; price: number; category?: string; emoji?: string; imageUrl?: string };
export type ShopTemplate = {
  id: string;
  name: string;
  tagline: string;
  icon: LucideIcon;
  items: ShopItem[];
};

/** Free stock photo (Pexels) sized for a menu tile. The owner can replace any item's photo link in Manage items. */
export const stockPhoto = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=400&h=300&fit=crop`;
const group = (category: string, rows: [id: string, name: string, price: number, emoji: string, photo: number][]): ShopItem[] =>
  rows.map(([id, name, price, emoji, photo]) => ({ id, name, price, category, emoji, imageUrl: stockPhoto(photo) }));

/** Manju Softy Café menu board. All prices are GST-inclusive rupees. */
export const manjuMenu: ShopItem[] = [
  ...group("Softy Ice Cream", [
    ["softy-starting", "Softy Ice Cream (Starting)", 25, "🍦", 37280764],
    ["sunday-cup", "Sunday Cup", 39, "🍨", 28960266],
    ["cone", "Cone (Vanilla / Chocolate)", 25, "🍦", 16962446],
    ["toppings", "Toppings", 25, "🍬", 8137536],
    ["cotton-candy", "Cotton Candy", 25, "🍬", 4198570],
  ]),
  ...group("Waffles", [
    ["waffle-classic", "Classic Waffle", 49, "🧇", 4963792],
    ["waffle-chocolate", "Chocolate Waffle", 59, "🧇", 5848195],
    ["waffle-triple-chocolate", "Triple Chocolate Waffle", 65, "🧇", 34964956],
    ["waffle-munch-kitkat", "Munch and KitKat Waffle", 65, "🧇", 20377562],
  ]),
  ...group("French Fries", [
    ["fries-salted", "Salted Fries", 60, "🍟", 17321087],
    ["fries-peri-peri", "Peri Peri Fries", 65, "🍟", 18467142],
    ["fries-veg-loaded", "Veg Loaded French Fries", 99, "🍟", 29285460],
    ["fries-chicken-loaded", "Chicken Loaded French Fries", 129, "🍟", 38108418],
  ]),
  ...group("Coffee & Tea", [
    ["coffee", "Coffee", 20, "☕", 29359730],
    ["tea", "Tea", 15, "☕", 29650995],
    ["green-tea", "Green Tea", 20, "☕", 12338992],
    ["black-coffee", "Black Coffee", 20, "☕", 14081711],
  ]),
  ...group("Momos", [
    ["momos-veg", "Veg Momos", 65, "🥟", 36173262],
    ["momos-chicken", "Chicken Momos", 75, "🥟", 39231322],
    ["momos-paneer", "Paneer Momos", 75, "🥟", 5409319],
  ]),
  ...group("Popcorn", [
    ["popcorn", "Popcorn", 25, "🍿", 8610548],
    ["popcorn-peri-peri", "Peri Peri Popcorn", 30, "🍿", 7234301],
  ]),
  ...group("Brownies", [
    ["brownie", "Brownie", 49, "🍫", 16824042],
    ["brownie-double-chocolate", "Double Chocolate Brownie", 59, "🍫", 17488694],
    ["brownie-cubes", "Brownie Cubes", 99, "🍫", 6095744],
  ]),
  ...group("Special Treats", [
    ["waffle-ice-cream", "Waffle + Ice Cream", 79, "🧇", 6672558],
    ["brownie-ice-cream", "Brownie + Ice Cream", 79, "🍫", 29177177],
    ["sundae-ice-cream", "Sundae Ice Cream", 45, "🍨", 6025810],
  ]),
];

export const shopTagline = "Eat… Enjoy… Repeat…";
export const shopPhoto = stockPhoto(5570881);

export const shopTemplates: ShopTemplate[] = [
  { id: "manju", name: "Manju Softy Café", tagline: shopTagline, icon: IceCreamCone, items: manjuMenu },
  {
    id: "barber",
    name: "Barber Shop",
    tagline: "Haircuts, trims & more",
    icon: Scissors,
    items: [
      { id: "haircut", name: "Haircut", price: 150 },
      { id: "beard-trim", name: "Beard Trim", price: 80 },
      { id: "shave", name: "Shave", price: 60 },
      { id: "hair-wash", name: "Hair Wash", price: 50 },
    ],
  },
  {
    id: "restaurant",
    name: "Restaurant",
    tagline: "Meals, snacks & drinks",
    icon: UtensilsCrossed,
    items: [
      { id: "veg-thali", name: "Veg Thali", price: 120 },
      { id: "chicken-biryani", name: "Chicken Biryani", price: 180 },
      { id: "masala-dosa", name: "Masala Dosa", price: 70 },
      { id: "tea", name: "Tea", price: 15 },
      { id: "cold-drink", name: "Cold Drink", price: 40 },
    ],
  },
  {
    id: "snacks",
    name: "Ice Cream Shop",
    tagline: "Cones, snacks & cool treats",
    icon: IceCreamCone,
    items: [
      { id: "samosa", name: "Samosa", price: 20 },
      { id: "chips", name: "Chips Packet", price: 20 },
      { id: "vanilla-cone", name: "Vanilla Cone", price: 40 },
      { id: "chocolate-cone", name: "Chocolate Cone", price: 50 },
      { id: "cold-drink", name: "Cold Drink", price: 40 },
    ],
  },
];

export const getShopTemplate = (id: string) => shopTemplates.find((t) => t.id === id);

/** This app is for Manju Softy Café only. The other templates stay as data (and for tests). */
export const visibleShopTypes = ["manju"];
export const defaultShopType = "manju";
export const getVisibleShopTemplate = (id: string) => visibleShopTypes.includes(id) ? getShopTemplate(id) : undefined;
