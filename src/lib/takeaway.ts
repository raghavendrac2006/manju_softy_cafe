import type { TicketItem } from "@/lib/cloud-repo";

/** Takeaway is a fixed extra line on the bill, so the total, the QR and the saved bill all include it. */
export const TAKEAWAY_ID = "takeaway-charge";
export const TAKEAWAY_NAME = "Takeaway charge";
export const TAKEAWAY_CHARGE = 10;
export const takeawayItem: TicketItem = { id: TAKEAWAY_ID, name: TAKEAWAY_NAME, price: TAKEAWAY_CHARGE, emoji: "🛍️" };

/** Keeps the charge as the last line, and drops it when nothing else is on the bill. */
export function normalizeTakeaway(quantities: Record<string, number>): Record<string, number> {
  if (!(TAKEAWAY_ID in quantities)) return quantities;
  const { [TAKEAWAY_ID]: _charge, ...rest } = quantities;
  return Object.keys(rest).length ? { ...rest, [TAKEAWAY_ID]: 1 } : {};
}
