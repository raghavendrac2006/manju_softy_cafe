/** Builds the UPI payment link encoded in the bill QR. */
export function buildUpiLink({ upiId, shopName, amount }: { upiId: string; shopName: string; amount: number }) {
  const pairs: [string, string][] = [
    ["pa", upiId], ["pn", shopName], ["am", amount.toFixed(2)], ["cu", "INR"], ["tn", "Bill"],
  ];
  const params = pairs.map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  return `upi://pay?${params.join("&")}`;
}

export function billTotal(items: { id: string; price: number }[], quantities: Record<string, number>) {
  return items.reduce((sum, item) => sum + item.price * (quantities[item.id] ?? 0), 0);
}
