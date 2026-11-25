import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Synthetic credentials only; the generated client uses its real persistent storage configuration.
const ownerId = "00000000-0000-4000-8000-000000000001";
const user = { id: ownerId, aud: "authenticated", role: "authenticated", email: "owner@auth-test.invalid", app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2026-11-25T00:00:00Z" };
const token = () => `${btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${btoa(JSON.stringify({ sub: ownerId, exp: Math.floor(Date.now() / 1000) + 3600 }))}.synthetic-test-signature`;
const reply = () => new Response(JSON.stringify({ access_token: token(), refresh_token: "synthetic-refresh-token", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user }), { status: 200, headers: { "Content-Type": "application/json" } });
const clients: Array<{ stopAutoRefresh: () => void }> = [];
beforeEach(() => {
  vi.resetModules(); localStorage.clear();
  vi.stubEnv("VITE_SUPABASE_URL", "https://auth-test.invalid");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "synthetic-publishable-test-key");
  vi.stubGlobal("fetch", vi.fn(async () => reply()));
});
afterEach(() => { for (const auth of clients.splice(0)) auth.stopAutoRefresh(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("Owner login persistence", () => {
  it("the generated client stores sign-in and a new app instance restores the same owner without another login", async () => {
    const { supabase: first } = await import("@/integrations/supabase/client");
    clients.push(first.auth);
    const signedIn = await first.auth.signInWithPassword({ email: user.email, password: "synthetic-test-password" });
    expect(signedIn.error).toBeNull();
    const key = Object.keys(localStorage).find((name) => name.endsWith("auth-token"));
    expect(key).toBeDefined();
    first.auth.stopAutoRefresh();
    vi.resetModules();
    const { supabase: restarted } = await import("@/integrations/supabase/client");
    clients.push(restarted.auth);
    const session = await restarted.auth.getSession();
    expect(session.data.session?.user.id).toBe(ownerId);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("an expired stored session automatically requests refresh and remains signed in as the same owner", async () => {
    const { supabase: first } = await import("@/integrations/supabase/client");
    clients.push(first.auth);
    await first.auth.signInWithPassword({ email: user.email, password: "synthetic-test-password" });
    first.auth.stopAutoRefresh();
    const key = Object.keys(localStorage).find((name) => name.endsWith("auth-token"));
    if (!key) throw new Error("Sign-in was not persisted");
    const stored = JSON.parse(localStorage.getItem(key) ?? "{}");
    localStorage.setItem(key, JSON.stringify({ ...stored, expires_at: 1 }));
    vi.resetModules();
    const { supabase: restarted } = await import("@/integrations/supabase/client");
    clients.push(restarted.auth);
    const session = await restarted.auth.getSession();
    expect(session.data.session?.user.id).toBe(ownerId);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("grant_type=refresh_token"), expect.any(Object));
    expect(session.data.session?.expires_at).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });
});