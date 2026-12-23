import { roundMoney } from "@/lib/validation";

/** Builds the UPI payment link encoded in the bill QR. */
export function buildUpiLink({ upiId, shopName, amount }: { upiId: string; shopName: string; amount: number }) {
  const cleanUpi = upiId.trim();
  const cleanName = shopName.trim() || "Shop";
  const rounded = roundMoney(amount);
  if (!cleanUpi) throw new Error("UPI ID is required");
  if (!Number.isFinite(rounded) || rounded <= 0) throw new Error("Payment amount must be positive");
  const pairs: [string, string][] = [
    ["pa", cleanUpi], ["pn", cleanName], ["am", rounded.toFixed(2)], ["cu", "INR"], ["tn", "Bill"],
  ];
  const params = pairs.map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  return `upi://pay?${params.join("&")}`;
}

export function billTotal(items: { id: string; price: number }[], quantities: Record<string, number>) {
  return roundMoney(
    items.reduce((sum, item) => {
      const price = Number.isFinite(item.price) && item.price >= 0 ? item.price : 0;
      const qty = quantities[item.id] ?? 0;
      return sum + price * (Number.isFinite(qty) && qty > 0 ? qty : 0);
    }, 0),
  );
}
