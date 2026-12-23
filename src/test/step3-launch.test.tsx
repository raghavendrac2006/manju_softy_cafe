import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QrScreen } from "@/components/qr-screen";
import { SyncBadge } from "@/components/sync-badge";
import { getShopTemplate } from "@/data/shopTemplates";
import { useBill } from "@/lib/bill-store";
import type { Op } from "@/lib/cloud-repo";
import { createMemoryRepo, TestStore } from "@/test/memory-repo";

vi.mock("qrcode.react", () => ({
  QRCodeSVG: ({ value }: { value: string }) => <svg role="img" aria-label="UPI payment QR code" data-value={value} />,
}));

const snacks = getShopTemplate("snacks")!;

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("navigator", { ...navigator, onLine: true });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function SeedCart() {
  const { setQuantities } = useBill("snacks");
  useEffect(() => setQuantities({ samosa: 2 }), []);
  return null;
}

describe("Step 3: Offline outbox & reconnect sync", () => {
  it("queues bills offline, survives reload in localStorage, and drains in FIFO order on reconnect", async () => {
    const appliedKinds: string[] = [];
    const baseRepo = createMemoryRepo();
    const trackedRepo = {
      ...baseRepo,
      async apply(op: Op) {
        appliedKinds.push(op.kind);
        return baseRepo.apply(op);
      },
    };

    vi.stubGlobal("navigator", { ...navigator, onLine: false });
    const view = render(
      <TestStore repo={trackedRepo}>
        <SyncBadge />
        <SeedCart />
        <QrScreen template={snacks} shopName="Manju Softy Café" upiId="manju@okbank" onBack={() => {}} onNewBill={() => {}} onOpenSettings={() => {}} />
      </TestStore>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Paid by Cash" }));
    await waitFor(() => expect(screen.getByLabelText("Save status")).toHaveTextContent(/Offline — .*saved on phone/));
    expect(appliedKinds).toEqual([]);

    // Simulate closing/refreshing the app while offline
    view.unmount();
    vi.stubGlobal("navigator", { ...navigator, onLine: true });

    render(
      <TestStore repo={trackedRepo}>
        <SyncBadge />
      </TestStore>,
    );

    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });

    await waitFor(() => expect(screen.getByLabelText("Save status")).toHaveTextContent("Saved ✓"));
    expect(baseRepo.db.bills).toHaveLength(1);
    expect(baseRepo.db.bills[0]?.status).toBe("paid");
    expect(appliedKinds.indexOf("openBill")).toBeLessThan(appliedKinds.indexOf("payBill"));
  });

  it("captures paidBy as Cash or UPI on checkout", async () => {
    const repo = createMemoryRepo();
    render(
      <TestStore repo={repo}>
        <SeedCart />
        <QrScreen template={snacks} shopName="Manju Softy Café" upiId="manju@okbank" onBack={() => {}} onNewBill={() => {}} onOpenSettings={() => {}} />
      </TestStore>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Paid by Cash" }));
    await waitFor(() => expect(repo.db.bills.some((b) => b.status === "paid")).toBe(true));
    const cashBill = repo.db.bills.find((b) => b.status === "paid");
    expect(cashBill?.paidBy).toBe("Cash");
  });
});
