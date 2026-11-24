import { Scissors, UtensilsCrossed, IceCreamCone, type LucideIcon } from "lucide-react";

/** Edit this file to change shop types, their icons, or default items/prices (in ₹). */
export type ShopItem = { id: string; name: string; price: number };
export type ShopTemplate = {
  id: string;
  name: string;
  tagline: string;
  icon: LucideIcon;
  items: ShopItem[];
};

export const shopTemplates: ShopTemplate[] = [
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

/** Shop types shown in the app. The others stay as data so they can come back later. */
export const visibleShopTypes = ["snacks"];
export const defaultShopType = "snacks";
export const getVisibleShopTemplate = (id: string) => visibleShopTypes.includes(id) ? getShopTemplate(id) : undefined;
