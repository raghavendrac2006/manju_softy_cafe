import { fireEvent, render, screen } from "@testing-library/react";
import { Scissors } from "lucide-react";
import { describe, expect, it } from "vitest";

import { ItemsSection, SetupForm } from "@/routes/_authenticated/shop.$type";
import { TestStore as ShopStoreProvider } from "@/test/memory-repo";
import type { ShopTemplate } from "@/data/shopTemplates";

const template: ShopTemplate = {
  id: "barber",
  name: "Barber Shop",
  tagline: "Haircuts, trims & more",
  icon: Scissors,
  items: [{ id: "haircut", name: "Haircut", price: 150 }],
};

function renderForm() {
  return render(
    <ShopStoreProvider>
      <SetupForm template={template} onDone={() => {}} />
    </ShopStoreProvider>,
  );
}

describe("Shop page polish", () => {
  it("shows a friendly empty state with an Add your first item button when the item list is empty", () => {
    render(<ShopStoreProvider><ItemsSection template={{ ...template, items: [] }} onManageItems={() => {}} /></ShopStoreProvider>);

    expect(screen.getByText("No items yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add your first item/i })).toBeInTheDocument();
    expect(screen.queryByText("Haircut")).not.toBeInTheDocument();
  });

  it("shows the item list instead of the empty state when items exist", () => {
    render(<ShopStoreProvider><ItemsSection template={template} onManageItems={() => {}} /></ShopStoreProvider>);

    expect(screen.getByText(/Haircut/)).toBeInTheDocument();
    expect(screen.getByText("₹150")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /edit shop details/i })).not.toBeInTheDocument();
  });

  it("explains each field with a helper line", () => {
    renderForm();

    expect(screen.getByText("This name appears on your bills")).toBeInTheDocument();
    expect(screen.getByText("Customers scan this to pay you")).toBeInTheDocument();
  });

  it("keeps Save disabled until both fields are filled in", () => {
    renderForm();
    const save = screen.getByRole("button", { name: /^save$/i });

    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/shop name/i), { target: { value: "Ravi's Salon" } });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/upi id/i), { target: { value: "ravi@okbank" } });
    expect(save).toBeEnabled();
  });
});
