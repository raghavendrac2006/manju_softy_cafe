import { formatBillNumber } from "@/lib/cloud-repo";
import type { PaidLine } from "@/lib/paid-history";
import { TAKEAWAY_NAME } from "@/lib/takeaway";
import { roundMoney } from "@/lib/validation";

export const CAFE_ADDRESS = "Opposite MFC College, JP Road, Kuppam";

export type PlainReceiptInput = {
  shopName: string;
  address?: string;
  billNumber?: number | null | undefined;
  paidAt: string;
  items: PaidLine[];
  total: number;
  paidBy?: "Cash" | "UPI";
};

function formatLine(label: string, amount: number): string {
  const rupee = `₹${roundMoney(amount).toLocaleString("en-IN")}`;
  const pad = Math.max(2, 30 - label.length);
  return `${label}${" ".repeat(pad)}${rupee}`;
}

/** Formats a plain, jargon-free bill receipt suitable for WhatsApp or clipboard sharing. */
export function formatPlainReceipt({
  shopName,
  address = CAFE_ADDRESS,
  billNumber,
  paidAt,
  items,
  total,
  paidBy = "UPI",
}: PlainReceiptInput): string {
  const when = new Date(paidAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const itemLines = items
    .filter((line) => line.name !== TAKEAWAY_NAME && line.quantity > 0)
    .map((line) => formatLine(`${line.quantity} x ${line.name}`, line.price * line.quantity));
  const takeawayLine = items.find((line) => line.name === TAKEAWAY_NAME && line.quantity > 0);
  const lines = [
    shopName.trim() || "Manju Softy Café",
    address,
    `Bill No: ${formatBillNumber(billNumber)} | ${when}`,
    "",
    ...itemLines,
    ...(takeawayLine ? [formatLine("Takeaway Bag", takeawayLine.price * takeawayLine.quantity)] : []),
    "-------------------------",
    formatLine("Total", total),
    `Paid by: ${paidBy}`,
    "-------------------------",
    "Thank you! Visit again.",
  ];
  return lines.join("\n");
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
