import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ItemPhoto } from "@/components/item-photo";
import { getShopTemplate } from "@/data/shopTemplates";
import { useBill } from "@/lib/bill-store";
import { billTotal, buildUpiLink } from "@/lib/upi";
import { isSafeImageUrl, isValidMoney, isValidUpiId, roundMoney, sanitizeQuantity } from "@/lib/validation";
import { createMemoryRepo, TestStore } from "@/test/memory-repo";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("Validation & money helpers", () => {
  it("rounds floating-point money cleanly without binary drift", () => {
    expect(roundMoney(19.99 * 3)).toBe(59.97);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(Number.NaN)).toBe(0);
    expect(billTotal([{ id: "a", price: 19.99 }], { a: 3 })).toBe(59.97);
    expect(billTotal([{ id: "a", price: -10 }], { a: 2 })).toBe(0);
  });

  it("validates money bounds, quantities, UPI IDs, and safe https image URLs", () => {
    expect(isValidMoney(0)).toBe(true);
    expect(isValidMoney(-1)).toBe(false);
    expect(isValidMoney(Number.NaN)).toBe(false);
    expect(isValidMoney(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isValidMoney(0, { min: 0.01 })).toBe(false);

    expect(sanitizeQuantity(-3)).toBe(0);
    expect(sanitizeQuantity(Number.NaN)).toBe(0);
    expect(sanitizeQuantity(2.9)).toBe(2);

    expect(isValidUpiId("manju@okbank")).toBe(true);
    expect(isValidUpiId("manju.cafe-1@ybl")).toBe(true);
    expect(isValidUpiId("invalid-upi")).toBe(false);
    expect(isValidUpiId("a@b@c")).toBe(false);

    expect(isSafeImageUrl("")).toBe(true);
    expect(isSafeImageUrl("https://images.pexels.com/photos/1/test.jpeg")).toBe(true);
    expect(isSafeImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeImageUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeImageUrl("http://example.com/photo.jpg")).toBe(false);
  });

  it("rejects invalid UPI link inputs", () => {
    expect(() => buildUpiLink({ upiId: "", shopName: "Café", amount: 50 })).toThrow();
    expect(() => buildUpiLink({ upiId: "manju@okbank", shopName: "Café", amount: 0 })).toThrow();
    expect(() => buildUpiLink({ upiId: "manju@okbank", shopName: "Café", amount: Number.NaN })).toThrow();
  });
});

describe("UI & Store hardening", () => {
  it("ItemPhoto falls back to emoji for unsafe image URL schemes", () => {
    render(<ItemPhoto src="javascript:alert(1)" emoji="🍦" />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("🍦")).toBeInTheDocument();
  });

  it("prevents duplicate payBill on rapid double-tap of markPaid", async () => {
    const repo = createMemoryRepo();
    const template = getShopTemplate("snacks")!;
    function DoublePay() {
      const { setQuantities, markPaid } = useBill("snacks");
      return (
        <div>
          <button onClick={() => setQuantities({ samosa: 1 })}>Add</button>
          <button
            onClick={() => {
              markPaid(template);
              markPaid(template);
            }}
          >
            DoublePay
          </button>
        </div>
      );
    }
    render(
      <TestStore repo={repo}>
        <DoublePay />
      </TestStore>,
    );
    fireEvent.click(screen.getByText("Add"));
    fireEvent.click(screen.getByText("DoublePay"));
    await waitFor(() => expect(repo.db.bills).toHaveLength(1));
    expect(repo.db.bills[0]?.status).toBe("paid");
    expect(repo.db.bills[0]?.total).toBe(20);
  });

  it("survives corrupted outbox/cache JSON in localStorage", async () => {
    localStorage.setItem("cloud-outbox-v1:owner-a", "{not-an-array");
    localStorage.setItem("cloud-cache-v1:owner-a", "[]");
    const repo = createMemoryRepo();
    function Probe() {
      const { quantities } = useBill("snacks");
      return <span data-testid="count">{Object.keys(quantities).length}</span>;
    }
    render(
      <TestStore repo={repo}>
        <Probe />
      </TestStore>,
    );
    await waitFor(() => expect(screen.getByTestId("count")).toHaveTextContent("0"));
  });
});
