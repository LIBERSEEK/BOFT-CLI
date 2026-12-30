import { describe, expect, it, vi } from "vitest";

import { inspectCodexApiUsageSource } from "../src/account/codex-home-auth.js";
import {
  codexApiUsageUrl,
  extractCodexApiUsage,
  inspectCodexApiAccountUsage,
} from "../src/account/codex-api-usage.js";

describe("Codex API usage", () => {
  it("joins /v1/usage onto a provider base URL and dedupes an existing /v1 suffix", () => {
    expect(codexApiUsageUrl("https://example.invalid")).toBe("https://example.invalid/v1/usage");
    expect(codexApiUsageUrl("https://example.invalid/v1/")).toBe(
      "https://example.invalid/v1/usage",
    );
  });

  it.each([
    [
      { remaining: 12.5, unit: " usd ", is_active: true },
      { amount: 12.5, currency: "USD" },
    ],
    [{ quota: { remaining: "8", unit: "CREDITS" } }, { amount: 8, currency: "credits" }],
    [{ balance: 0 }, { amount: 0, currency: "USD" }],
    [{ remaining: -1 }, { amount: 0, currency: "USD" }],
    [
      { remaining: -1, balance: -1 },
      { amount: 0, currency: "USD" },
    ],
    [
      { remaining: -1, subscription: {}, balance: null },
      { amount: 0, currency: "USD" },
    ],
    [
      { remaining: -2, unit: "cny", subscription: {} },
      { amount: 0, currency: "CNY" },
    ],
    [
      { remaining: 1, unit: "   " },
      { amount: 1, currency: "USD" },
    ],
    [
      { remaining: 1, unit: "too-long-unit" },
      { amount: 1, currency: "credits" },
    ],
    [
      { remaining: 1, unit: "requests" },
      { amount: 1, currency: "requests" },
    ],
  ])("projects gateway usage %j as a balance", (payload, balance) => {
    expect(extractCodexApiUsage(payload)).toEqual({ accountBalance: balance });
  });

  it("projects an uncapped subscription as unlimited credits", () => {
    expect(extractCodexApiUsage({ remaining: -1, subscription: {} })).toEqual({
      accountCredits: { periodType: "unknown", creditBalance: { unlimited: true } },
    });
  });

  it("rejects inactive API usage", () => {
    expect(() => extractCodexApiUsage({ remaining: 1, isValid: false })).toThrow(/inactive/u);
  });

  it("reads API usage credentials from the local provider without putting the secret in auth summaries", () => {
    const source = inspectCodexApiUsageSource({
      configToml: `
model_provider = "bank"
[model_providers.bank]
name = "BANK OF TOKEN"
base_url = "https://example.invalid/v1"
experimental_bearer_token = "sk-fixture-token"
`,
    });
    expect(source).toEqual({
      baseUrl: "https://example.invalid/v1",
      apiKey: "sk-fixture-token",
    });
  });

  it("queries GET /v1/usage with the bearer token and returns the account balance", async () => {
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("https://example.invalid/v1/usage");
      expect(init.method).toBe("GET");
      expect(init.headers).toMatchObject({ Authorization: "Bearer sk-fixture-token" });
      return {
        ok: true,
        json: async () => ({ remaining: 42.125, unit: "USD", is_active: true }),
      } as Response;
    });
    await expect(
      inspectCodexApiAccountUsage("/tmp/unused", {
        fetch: fetchImpl as typeof fetch,
        source: { baseUrl: "https://example.invalid", apiKey: "sk-fixture-token" },
      }),
    ).resolves.toEqual({ accountBalance: { amount: 42.125, currency: "USD" } });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });
});
