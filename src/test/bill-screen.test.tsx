import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BillScreen } from "@/components/bill-screen";
import { shopTemplates } from "@/data/shopTemplates";
import { TestStore as BillStoreProvider } from "@/test/memory-repo";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function openBill() {
  const template = shopTemplates.find((shop) => shop.id === "barber");
  if (!template) throw new Error("Barber template missing");
  render(<BillStoreProvider><BillScreen template={template} shopName="Test Salon" onNext={() => {}} /></BillStoreProvider>);
}

describe("Bill quantities and totals", () => {
  it("adds a Haircut at its unchanged ₹150 price to the total", () => {
    openBill();
    fireEvent.click(screen.getByRole("button", { name: "Add Haircut, ₹150" }));
    expect(screen.getByLabelText("Bill total")).toHaveTextContent("₹150");
    expect(screen.getByLabelText("Haircut quantity")).toHaveTextContent("1");
  });

  it("plus and minus change quantity and the line and bill totals", () => {
    openBill();
    fireEvent.click(screen.getByRole("button", { name: "Add Haircut, ₹150" }));
    fireEvent.click(screen.getByRole("button", { name: "Add one Haircut" }));
    expect(screen.getByLabelText("Haircut quantity")).toHaveTextContent("2");
    expect(screen.getByLabelText("Haircut line total")).toHaveTextContent("₹300");
    expect(screen.getByLabelText("Bill total")).toHaveTextContent("₹300");
    fireEvent.click(screen.getByRole("button", { name: "Remove one Haircut" }));
    expect(screen.getByLabelText("Haircut quantity")).toHaveTextContent("1");
    expect(screen.getByLabelText("Bill total")).toHaveTextContent("₹150");
  });

  it("removing the last unit removes the row and restores a zero total", () => {
    openBill();
    fireEvent.click(screen.getByRole("button", { name: "Add Haircut, ₹150" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove one Haircut" }));
    expect(screen.queryByLabelText("Haircut bill row")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Bill total")).toHaveTextContent("₹0");
  });

  it("clears only after confirmation", () => {
    openBill();
    fireEvent.click(screen.getByRole("button", { name: "Add Haircut, ₹150" }));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Clear bill" }));
    expect(screen.getByLabelText("Bill total")).toHaveTextContent("₹150");
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Clear bill" }));
    expect(screen.queryByLabelText("Haircut bill row")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Bill total")).toHaveTextContent("₹0");
  });

  it("keeps Next: Show QR disabled while the total is zero, enabled once above zero", () => {
    openBill();
    expect(screen.getByRole("button", { name: "Next: Show QR" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Add Haircut, ₹150" }));
    expect(screen.getByRole("button", { name: "Next: Show QR" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Remove one Haircut" }));
    expect(screen.getByRole("button", { name: "Next: Show QR" })).toBeDisabled();
  });
});