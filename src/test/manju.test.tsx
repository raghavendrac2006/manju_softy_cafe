import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BillScreen } from "@/components/bill-screen";
import { QrScreen } from "@/components/qr-screen";
import { defaultShopType, getVisibleShopTemplate, visibleShopTypes } from "@/data/shopTemplates";
import { todaySummary } from "@/lib/paid-history";
import { closeCart, createMemoryRepo, openCart, TestStore } from "@/test/memory-repo";

// Expose the link the QR encodes, so the tests can read the exact amount in it.
vi.mock("qrcode.react", () => ({ QRCodeSVG: ({ value }: { value: string }) => <svg role="img" aria-label="UPI payment QR code" data-value={value} /> }));

const found = getVisibleShopTemplate(defaultShopType);
if (!found) throw new Error("Manju Softy Café menu missing");
const cafe = found;

/** The menu board, exactly as the owner gave it. */
const menu: Record<string, [name: string, price: number][]> = {
  "Softy Ice Cream": [["Softy Ice Cream (Starting)", 25], ["Sunday Cup", 39], ["Cone (Vanilla / Chocolate)", 25], ["Toppings", 25], ["Cotton Candy", 25]],
  "Waffles": [["Classic Waffle", 49], ["Chocolate Waffle", 59], ["Triple Chocolate Waffle", 65], ["Munch and KitKat Waffle", 65]],
  "French Fries": [["Salted Fries", 60], ["Peri Peri Fries", 65], ["Veg Loaded French Fries", 99], ["Chicken Loaded French Fries", 129]],
  "Coffee & Tea": [["Coffee", 20], ["Tea", 15], ["Green Tea", 20], ["Black Coffee", 20]],
  "Momos": [["Veg Momos", 65], ["Chicken Momos", 75], ["Paneer Momos", 75]],
  "Popcorn": [["Popcorn", 25], ["Peri Peri Popcorn", 30]],
  "Brownies": [["Brownie", 49], ["Double Chocolate Brownie", 59], ["Brownie Cubes", 99]],
  "Special Treats": [["Waffle + Ice Cream", 79], ["Brownie + Ice Cream", 79], ["Sundae Ice Cream", 45]],
};

function Counter() {
  const [qr, setQr] = useState(false);
  return qr ? <QrScreen template={cafe} shopName={cafe.name} upiId="manju@okbank" onBack={() => setQr(false)} onNewBill={() => setQr(false)} onOpenSettings={() => {}} />
    : <BillScreen template={cafe} shopName={cafe.name} onNext={() => setQr(true)} />;
}
const add = (name: string, price: number) => fireEvent.click(screen.getByRole("button", { name: `Add ${name}, ₹${price}` }));
const qrLink = () => screen.getByRole("img", { name: "UPI payment QR code" }).getAttribute("data-value") ?? "";

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Manju Softy Café menu", () => {
  it("is the only shop in the app", () => {
    expect(visibleShopTypes).toEqual(["manju"]);
    expect(cafe.name).toBe("Manju Softy Café");
  });

  it("has every menu item at its listed price, and nothing else", () => {
    const listed = Object.entries(menu).flatMap(([category, rows]) => rows.map(([name, price]) => ({ category, name, price })));
    expect(cafe.items.map(({ category, name, price }) => ({ category, name, price }))).toEqual(listed);
    expect(cafe.items.every((item) => item.imageUrl?.startsWith("https://") && item.emoji)).toBe(true);
  });

  it("shows every item on the first screen, grouped under its section, without choosing a section first", () => {
    render(<TestStore><Counter /></TestStore>);
    for (const [category, rows] of Object.entries(menu)) {
      const section = screen.getByRole("region", { name: category });
      expect(within(section).getByRole("heading", { name: category })).toBeInTheDocument();
      expect(within(section).getAllByRole("button").map((tile) => tile.getAttribute("aria-label"))).toEqual(rows.map(([name, price]) => `Add ${name}, ₹${price}`));
    }
  });

  it("tapping a section button takes you to that section", () => {
    const scrolled: string[] = [];
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) { scrolled.push(this.getAttribute("aria-label") ?? ""); };
    render(<TestStore><Counter /></TestStore>);
    const jumps = within(screen.getByRole("navigation", { name: "Menu categories" })).getAllByRole("button");
    expect(jumps.map((button) => button.textContent)).toEqual(Object.keys(menu));
    fireEvent.click(screen.getByRole("button", { name: "Momos" }));
    fireEvent.click(screen.getByRole("button", { name: "Special Treats" }));
    expect(scrolled).toEqual(["Momos", "Special Treats"]);
  });

  it("lists the Special Treats with their prices", () => {
    render(<TestStore><Counter /></TestStore>);
    expect(screen.getByRole("button", { name: "Add Waffle + Ice Cream, ₹79" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Brownie + Ice Cream, ₹79" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Sundae Ice Cream, ₹45" })).toBeInTheDocument();
  });
});

describe("Dine in or Takeaway", () => {
  it("dine in adds no charge to the total or the QR", () => {
    render(<TestStore><Counter /></TestStore>);
    add("Tea", 15); add("Tea", 15);
    expect(screen.getByLabelText("Bill total")).toHaveTextContent(/^₹30$/);
    fireEvent.click(screen.getByRole("button", { name: "Checkout" }));
    expect(screen.getByRole("heading", { name: "Dine in or Takeaway?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dine in" }));
    expect(screen.getByLabelText("Amount to pay")).toHaveTextContent(/^₹30$/);
    expect(screen.getByLabelText("Order type")).toHaveTextContent(/^Dine in$/);
    expect(qrLink()).toContain("am=30.00");
  });

  it("takeaway adds ₹10 as the last bill line, to the total and to the QR", async () => {
    const repo = createMemoryRepo();
    render(<TestStore repo={repo}><Counter /></TestStore>);
    add("Veg Momos", 65);
    fireEvent.click(screen.getByRole("button", { name: "Checkout" }));
    fireEvent.click(screen.getByRole("button", { name: "Takeaway +₹10" }));
    expect(screen.getByLabelText("Amount to pay")).toHaveTextContent(/^₹75$/);
    expect(qrLink()).toContain("am=75.00");

    // Back to the same bill: the charge stays the last line when more items are added.
    fireEvent.click(screen.getByRole("button", { name: "Back to items" }));
    openCart();
    expect(screen.getByLabelText("Takeaway charge line total")).toHaveTextContent(/^₹10$/);
    closeCart();
    add("Paneer Momos", 75);
    expect(screen.getByLabelText("Bill total")).toHaveTextContent(/^₹150$/);
    fireEvent.click(screen.getByRole("button", { name: "Checkout" }));
    fireEvent.click(screen.getByRole("button", { name: "Takeaway +₹10" }));
    expect(qrLink()).toContain("am=150.00");
    fireEvent.click(screen.getByRole("button", { name: "Mark as paid" }));
    await waitFor(() => expect(repo.db.bills[0]?.status).toBe("paid"));
    expect(repo.db.bills[0]?.total).toBe(150);
    expect(repo.db.bills[0]?.items.map((line) => [line.name, line.quantity, line.price])).toEqual([["Veg Momos", 1, 65], ["Paneer Momos", 1, 75], ["Takeaway charge", 1, 10]]);
  });

  it("choosing dine in after takeaway removes the charge again", () => {
    render(<TestStore><Counter /></TestStore>);
    add("Popcorn", 25);
    fireEvent.click(screen.getByRole("button", { name: "Checkout" }));
    fireEvent.click(screen.getByRole("button", { name: "Takeaway +₹10" }));
    fireEvent.click(screen.getByRole("button", { name: "Back to items" }));
    fireEvent.click(screen.getByRole("button", { name: "Checkout" }));
    fireEvent.click(screen.getByRole("button", { name: "Dine in" }));
    expect(screen.getByLabelText("Amount to pay")).toHaveTextContent(/^₹25$/);
    expect(qrLink()).toContain("am=25.00");
  });
});

describe("Bill numbers and cancelled bills", () => {
  it("bill numbers increase by one, and a cancelled bill stays out of totals but can still be found", async () => {
    const repo = createMemoryRepo();
    render(<TestStore repo={repo}><Counter /></TestStore>);
    for (const number of ["0001", "0002", "0003"]) {
      add("Coffee", 20);
      await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent(number));
      fireEvent.click(screen.getByRole("button", { name: "Checkout" }));
      fireEvent.click(screen.getByRole("button", { name: "Dine in" }));
      fireEvent.click(screen.getByRole("button", { name: "Mark as paid" }));
      fireEvent.click(await screen.findByRole("button", { name: "Start new bill" }));
    }
    await waitFor(() => expect(repo.db.bills.filter((row) => row.status === "paid").map((row) => row.number)).toEqual([1, 2, 3]));

    const second = repo.db.bills.find((row) => row.number === 2);
    if (!second) throw new Error("Bill 0002 missing");
    await repo.apply({ kind: "cancelBill", id: second.id });
    const snapshot = await repo.load();
    const today = todaySummary(snapshot.bills, new Date());
    expect(today.count).toBe(2);
    expect(today.total).toBe(40);
    const lookedUp = await repo.findBill("manju", 2);
    expect(lookedUp?.status).toBe("cancelled");
    expect(lookedUp?.total).toBe(20);
  });
});
