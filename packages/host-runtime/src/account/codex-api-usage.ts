import type { AccountBalanceSnapshot, AccountCreditsSnapshot } from "@codexhost/shared-contracts";

import { inspectCodexHomeApiUsageSource, type CodexApiUsageSource } from "./codex-home-auth.js";

const REQUEST_TIMEOUT_MS = 15_000;

type CodexApiUsage =
  { accountBalance: AccountBalanceSnapshot } | { accountCredits: AccountCreditsSnapshot };

export interface InspectCodexApiUsageInput {
  readonly fetch?: typeof fetch;
  readonly env?: NodeJS.ProcessEnv;
  readonly signal?: AbortSignal;
  readonly source?: CodexApiUsageSource | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function boolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

export function codexApiUsageUrl(baseUrl: string): string {
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Codex API usage URL must be http or https");
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error("Codex API usage base URL must be an uncredentialed endpoint");
  }
  const basePath = parsed.pathname.replace(/\/+$/u, "");
  parsed.pathname = /\/v1$/iu.test(basePath) ? `${basePath}/usage` : `${basePath}/v1/usage`;
  return parsed.toString();
}

export function extractCodexApiUsage(response: unknown): CodexApiUsage | null {
  if (!isRecord(response)) return null;
  const quota = isRecord(response.quota) ? response.quota : undefined;
  const remaining = finiteNumber(response.remaining);
  const amount = remaining ?? finiteNumber(quota?.remaining) ?? finiteNumber(response.balance);
  if (amount === undefined) return null;
  const isValid = boolean(response.is_active) ?? boolean(response.isValid) ?? true;
  if (!isValid) throw new Error("Codex API usage is inactive");
  if (remaining === -1 && isRecord(response.subscription) && !Object.hasOwn(response, "balance")) {
    return { accountCredits: { periodType: "unknown", creditBalance: { unlimited: true } } };
  }
  const unit = text(response.unit) ?? text(quota?.unit) ?? "USD";
  let currency = "credits";
  if (unit.length <= 8 && unit.toLowerCase() !== "credits") {
    currency = /^[A-Za-z]{3}$/u.test(unit) ? unit.toUpperCase() : unit;
  }
  return { accountBalance: { amount: Math.max(0, amount), currency } };
}

export async function inspectCodexApiAccountUsage(
  codexHome: string,
  input: InspectCodexApiUsageInput = {},
): Promise<CodexApiUsage | null> {
  const source =
    input.source === undefined
      ? await inspectCodexHomeApiUsageSource(codexHome, input.env)
      : input.source;
  if (!source) return null;
  const fetchImpl = input.fetch ?? fetch;
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout;
  const response = await fetchImpl(codexApiUsageUrl(source.baseUrl), {
    method: "GET",
    redirect: "error",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${source.apiKey}`,
    },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Codex API usage request failed (${response.status})`);
  }
  return extractCodexApiUsage(await response.json());
}
