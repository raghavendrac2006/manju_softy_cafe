import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BillScreen } from "@/components/bill-screen";
import { HistoryScreen } from "@/components/history-screen";
import { SessionExpiryBoundary } from "@/components/session-expiry";
import { getShopTemplate } from "@/data/shopTemplates";
import { ItemsSection } from "@/components/shop-settings";
import { createMemoryRepo, openCart, TestStore } from "@/test/memory-repo";

type MockSession = { user: { id: string; email: string } };
const auth = vi.hoisted(() => ({
  listener: undefined as undefined | ((event: string, session: MockSession | null) => void),
  getSession: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {
  getSession: auth.getSession,
  signInWithPassword: auth.signIn,
  signOut: auth.signOut,
  onAuthStateChange: (listener: typeof auth.listener) => {
    auth.listener = listener;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  },
} } }));

const template = getShopTemplate("snacks");
if (!template) throw new Error("Missing ice cream template");
const session: MockSession = { user: { id: "owner-a", email: "owner@example.com" } };

beforeEach(() => {
  localStorage.clear();
  auth.getSession.mockResolvedValue({ data: { session }, error: null });
  auth.signIn.mockResolvedValue({ data: { session, user: session.user }, error: null });
  auth.signOut.mockResolvedValue({ error: null });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); auth.listener = undefined; });

describe("Day 9 session recovery", () => {
  it("keeps the selected open bill, its number and cart through expiry and re-sign-in", async () => {
    const repo = createMemoryRepo();
    render(<SessionExpiryBoundary userId="owner-a" email={session.user.email}>
      <TestStore repo={repo}><BillScreen template={template} shopName="Ice Cream" onNext={() => {}} /></TestStore>
    </SessionExpiryBoundary>);

    fireEvent.click(await screen.findByRole("button", { name: "Add Samosa, ₹20" }));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent("0001"));
    fireEvent.click(screen.getByRole("button", { name: /^New bill$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add Vanilla Cone, ₹40" }));
    await waitFor(() => expect(screen.getByLabelText("Bill number")).toHaveTextContent("0002"));
    expect(screen.getByLabelText("Bill total")).toHaveTextContent(/^₹40$/);

    act(() => auth.listener?.("SIGNED_OUT", null));
    expect(screen.getByRole("heading", { name: "Please sign in again" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "owner-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in and return to my bill" }));
    await waitFor(() => expect(auth.signIn).toHaveBeenCalledWith({ email: session.user.email, password: "owner-password" }));

    expect(screen.getByLabelText("Bill number")).toHaveTextContent("0002");
    expect(screen.getByLabelText("Bill total")).toHaveTextContent(/^₹40$/);
    openCart();
    expect(screen.getByLabelText("Vanilla Cone quantity")).toHaveTextContent("1");
    expect(repo.db.bills).toHaveLength(2);
    expect(repo.db.bills.map((bill) => bill.number)).toEqual([1, 2]);
  });

  it("shows Still signed in? during startup renewal and asks for sign-in only when no session remains", async () => {
    let finish!: (value: { data: { session: null }; error: null }) => void;
    auth.getSession.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    render(<SessionExpiryBoundary userId="owner-a"><p>Protected shop</p></SessionExpiryBoundary>);
    expect(screen.getByRole("heading", { name: "Still signed in?" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Please sign in again" })).not.toBeInTheDocument();

    await act(async () => { finish({ data: { session: null }, error: null }); });
    expect(screen.getByRole("heading", { name: "Please sign in again" })).toBeInTheDocument();
  });
});

describe("Day 9 first-run screens", () => {
  it("a new owner with no items gets an Add your first item button that opens item management", async () => {
    const manage = vi.fn();
    render(<TestStore initial={{ catalog: { snacks: [] }, hasItems: { snacks: true } }}>
      <ItemsSection template={{ ...template, items: [] }} onManageItems={manage} />
    </TestStore>);
    const button = await screen.findByRole("button", { name: "Add your first item" });
    fireEvent.click(button);
    expect(manage).toHaveBeenCalledOnce();
  });

  it("a new owner with no bills sees the friendly first-run history message", async () => {
    render(<TestStore><HistoryScreen shopName="Ice Cream" bills={[]} onCancel={() => {}} onFind={async () => null} /></TestStore>);
    expect(await screen.findByText("No bills yet today.")).toBeInTheDocument();
    expect(screen.getByText("Your paid bills will appear here after your first sale.")).toBeInTheDocument();
    expect(screen.getByLabelText("Paid bills today")).toHaveTextContent("0 paid bills");
  });
});
