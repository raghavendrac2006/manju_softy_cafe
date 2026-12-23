import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { dueSoonRestockNames } from "@/lib/expense-name-stats";
import { billsToCsv, escapeCsvCell, expensesToCsv } from "@/lib/export-csv";
import { localDate, ownerSummary, type Expense } from "@/lib/owner-data";
import type { PaidBill } from "@/lib/paid-history";
import { buildWhatsAppShareUrl, formatPlainReceipt } from "@/lib/receipt";
import { TAKEAWAY_NAME } from "@/lib/takeaway";
import { TestStore, OwnerWithStore } from "@/test/memory-repo";

afterEach(cleanup);

describe("Step 2: Cash Left vs Estimated Profit", () => {
  const now = new Date(2026, 11, 23, 14, 0);
  const today = localDate(now);
  const bill: PaidBill = {
    id: "b1",
    shopType: "manju",
    number: 1,
    status: "paid",
    paidAt: now.toISOString(),
    total: 1000,
    items: [{ name: "Cone", quantity: 10, price: 100, costPerUnit: 0, hasBuyPrice: true }],
  };

  it("spreads weekly (/7) and monthly (/30) expenses in Estimated Profit while Cash Left uses full spending", () => {
    const expenses: Expense[] = [
      { id: "e1", amount: 100, category: "Milk", note: "", date: today }, // missing frequency -> daily
      { id: "e2", amount: 700, category: "Other", note: "", date: today, name: "Cones", frequency: "weekly" },
      { id: "e3", amount: 3000, category: "Rent", note: "", date: today, frequency: "monthly" },
    ];
    const summary = ownerSummary([bill], expenses, now);
    // Actual spending today = 100 + 700 + 3000 = 3800 -> Cash left = 1000 - 3800 = -2800
    expect(summary.expenses).toBe(3800);
    expect(summary.cashLeft).toBe(-2800);
    // Spread spending = 100 + 700/7 + 3000/30 = 100 + 100 + 100 = 300 -> Estimated profit = 1000 - 300 = 700
    expect(summary.profit).toBe(700);
  });

  it("renders both Cash left today and Estimated profit on OwnerScreen", () => {
    const current = new Date();
    const todayStr = localDate(current);
    const currentBill: PaidBill = { ...bill, shopType: "snacks", paidAt: current.toISOString() };
    const weeklyExp = { id: "e-w", shopType: "snacks", amount: 700, category: "Other", note: "", date: todayStr, name: "Cones", frequency: "weekly" as const, status: "active" as const };
    render(
      <TestStore initial={{ expenses: [weeklyExp] }}>
        <OwnerWithStore bills={[currentBill]} shopName="Manju Softy Café" />
      </TestStore>,
    );
    expect(screen.getByLabelText("Cash left today")).toHaveTextContent(/^₹300$/);
    expect(screen.getByLabelText("Estimated profit")).toHaveTextContent(/^₹900$/);
  });
});

describe("Step 2: Weekly restock reminders", () => {
  it("flags weekly items bought 6+ days ago and skips recent, daily, or voided items", () => {
    const now = new Date(2026, 11, 23, 12, 0);
    const expenses: Expense[] = [
      { id: "1", amount: 500, category: "Other", note: "", date: "2026-12-17", name: "Cones", frequency: "weekly" }, // 6 days ago -> due
      { id: "2", amount: 400, category: "Other", note: "", date: "2026-12-15", name: "Frozen Momos", frequency: "weekly" }, // 8 days ago -> due
      { id: "3", amount: 200, category: "Other", note: "", date: "2026-12-19", name: "Waffle Mix", frequency: "weekly" }, // 4 days ago -> not due
      { id: "4", amount: 100, category: "Milk", note: "", date: "2026-12-10", name: "Milk", frequency: "daily" }, // daily -> not due
      { id: "5", amount: 300, category: "Other", note: "", date: "2026-12-10", name: "Voided Stock", frequency: "weekly", status: "void" },
    ];
    expect(dueSoonRestockNames(expenses, now)).toEqual(["Cones", "Frozen Momos"]);
  });
});

describe("Step 2: Plain receipt & WhatsApp share", () => {
  it("formats dine-in and takeaway receipts in plain language without jargon", () => {
    const dineIn = formatPlainReceipt({
      shopName: "Manju Softy Café",
      billNumber: 7,
      paidAt: "2026-12-23T14:30:00.000Z",
      items: [{ name: "Classic Waffle", quantity: 2, price: 49 }],
      total: 98,
      paidBy: "Cash",
    });
    expect(dineIn).toContain("Manju Softy Café");
    expect(dineIn).toContain("Opposite MFC College, JP Road, Kuppam");
    expect(dineIn).toContain("Bill No: 0007 |");
    expect(dineIn).toContain("2 x Classic Waffle");
    expect(dineIn).not.toContain("Takeaway Bag");
    expect(dineIn).toContain("Paid by: Cash");
    expect(dineIn).toContain("Thank you! Visit again.");
    expect(dineIn).not.toMatch(/subtotal|surcharge|cgst|cogs|amortized/i);

    const takeaway = formatPlainReceipt({
      shopName: "Manju Softy Café",
      billNumber: 8,
      paidAt: "2026-12-23T14:30:00.000Z",
      items: [
        { name: "Veg Momos", quantity: 1, price: 65 },
        { name: TAKEAWAY_NAME, quantity: 1, price: 10 },
      ],
      total: 75,
      paidBy: "UPI",
    });
    expect(takeaway).toContain("Takeaway Bag");
    expect(takeaway).toContain("₹10");
    expect(takeaway).toContain("Paid by: UPI");
    expect(buildWhatsAppShareUrl(takeaway)).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(buildWhatsAppShareUrl(takeaway)).toContain(encodeURIComponent("Manju Softy Café"));
  });
});

describe("Step 2: CSV export & formula injection protection", () => {
  it("neutralizes leading =, +, -, @ and escapes quotes/commas", () => {
    expect(escapeCsvCell("=CMD()")).toBe("\"'=CMD()\"");
    expect(escapeCsvCell("+1+1")).toBe("\"'+1+1\"");
    expect(escapeCsvCell("-100")).toBe("\"'-100\"");
    expect(escapeCsvCell("@SUM(A1)")).toBe("\"'@SUM(A1)\"");
    expect(escapeCsvCell('Milk, "Fresh"')).toBe('"Milk, ""Fresh"""');
  });

  it("formats Bills CSV and Expenses CSV with exact headers", () => {
    const billsCsv = billsToCsv([
      {
        id: "b1",
        shopType: "manju",
        number: 1,
        paidAt: "2026-12-23T10:00:00.000Z",
        status: "paid",
        paidBy: "UPI",
        total: 75,
        items: [
          { name: "Veg Momos", quantity: 1, price: 65 },
          { name: TAKEAWAY_NAME, quantity: 1, price: 10 },
        ],
      },
    ]);
    expect(billsCsv.split("\n")[0]).toBe("Date,Bill No,Items,Takeaway Fee,Paid By,Status,Total");
    expect(billsCsv.split("\n")[1]).toContain(",0001,1 x Veg Momos,10,UPI,paid,75");

    const expensesCsv = expensesToCsv([
      { id: "e1", amount: 500, category: "Other", name: "=Cones", frequency: "weekly", note: "Stock", date: "2026-12-23", status: "active" },
      { id: "e2", amount: 100, category: "Milk", name: "Void", note: "", date: "2026-12-23", status: "void" },
    ]);
    const expLines = expensesCsv.split("\n");
    expect(expLines).toHaveLength(2);
    expect(expLines[0]).toBe("Date,Item Name,Frequency,Note,Amount");
    expect(expLines[1]).toBe('2026-12-23,"\'=Cones",weekly,Stock,500');
  });
});
