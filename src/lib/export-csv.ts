import { formatBillNumber } from "@/lib/cloud-repo";
import { localDate, type Expense } from "@/lib/owner-data";
import type { PaidBill } from "@/lib/paid-history";
import { TAKEAWAY_NAME } from "@/lib/takeaway";
import { roundMoney } from "@/lib/validation";

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/** Escapes a CSV cell and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR). */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value == null ? "" : String(value);
  const safe = FORMULA_PREFIX_RE.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe) || safe !== raw) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n");
}

export function billsToCsv(bills: PaidBill[]): string {
  const headers = ["Date", "Bill No", "Items", "Takeaway Fee", "Paid By", "Status", "Total"];
  const rows = bills.map((bill) => {
    const takeawayFee = bill.items
      .filter((line) => line.name === TAKEAWAY_NAME)
      .reduce((sum, line) => sum + line.price * line.quantity, 0);
    const itemsText = bill.items
      .filter((line) => line.name !== TAKEAWAY_NAME)
      .map((line) => `${line.quantity} x ${line.name}`)
      .join("; ");
    return [
      localDate(new Date(bill.paidAt)),
      formatBillNumber(bill.number),
      itemsText,
      roundMoney(takeawayFee),
      bill.paidBy ?? "UPI",
      bill.status,
      roundMoney(bill.total),
    ];
  });
  return toCsv(headers, rows);
}

export function expensesToCsv(expenses: Expense[]): string {
  const headers = ["Date", "Item Name", "Frequency", "Note", "Amount"];
  const rows = expenses
    .filter((expense) => expense.status !== "void")
    .map((expense) => [
      expense.date,
      expense.name?.trim() || expense.category,
      expense.frequency ?? "daily",
      expense.note,
      roundMoney(expense.amount),
    ]);
  return toCsv(headers, rows);
}

export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
