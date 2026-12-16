import {
  accountCreditsWindowLabel,
  formatAccountCreditBalance,
  localizeHarnessPresentation,
  type AccountCreditsSnapshot,
} from "@codexhost/shared-contracts";

import {
  formatAccountCreditsBalance,
  formatRendererCreditsReset,
  rendererCreditsTone,
} from "../renderer-credits-control.js";
import { formatRendererCreditsPercent } from "../renderer-usage-control.js";
import { renderAccountResetTime } from "./accounts-reset-time.js";
import { createRendererSettingsIcon } from "./icons.js";
import type { RendererSettingsMessages } from "./localization.js";

export type AccountUsageViewState =
  | { readonly status: "loading" }
  | { readonly status: "empty" }
  | { readonly status: "error" }
  | {
      readonly status: "ready";
      readonly credits: AccountCreditsSnapshot;
      readonly freshness: "live" | "cached";
      readonly observedAt: string | null;
    };

export type AccountUsageDisplay = "used" | "remaining";
export type AccountUsageWindowFilter = "all" | "weekly-only";

export function creditsPeriodLabel(
  periodType: AccountCreditsSnapshot["periodType"],
  messages: RendererSettingsMessages,
): string {
  if (periodType === "daily") return messages.accountCreditsPeriodDaily;
  if (periodType === "weekly") return messages.accountCreditsPeriodWeekly;
  if (periodType === "monthly") return messages.accountCreditsPeriodMonthly;
  if (periodType === "five_hour") return messages.accountCreditsPeriodFiveHour;
  if (periodType === "seven_day") return messages.accountCreditsPeriodSevenDay;
  return messages.accountCreditsPeriodUnknown;
}

export function formatAccountCreditsReset(
  value: string,
  locale: RendererSettingsMessages["locale"],
  now: Date = new Date(),
): string {
  if (locale !== "zh-CN") return formatRendererCreditsReset(value, now);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isToday) {
    return `今天 ${date.toLocaleTimeString("zh-CN", { hour: "numeric", minute: "2-digit" })}`;
  }
  return date.toLocaleString("zh-CN", {
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function resetCreditDetailLine(
  index: number,
  expiresAt: string,
  messages: RendererSettingsMessages,
  now: Date = new Date(),
): string {
  return messages.accountResetCreditsCardExpiry
    .replace("{index}", String(index))
    .replace("{time}", formatAccountCreditsReset(expiresAt, messages.locale, now));
}

type AccountUsagePeriod = Exclude<AccountCreditsSnapshot["periodType"], "unknown">;

const quotaPeriodOrder: Record<AccountCreditsSnapshot["periodType"], number> = {
  five_hour: 0,
  daily: 1,
  weekly: 2,
  seven_day: 2,
  monthly: 3,
  unknown: 4,
};

interface AccountUsageAmount {
  readonly used?: number | undefined;
  readonly limit?: number | undefined;
  readonly unit?: string | undefined;
}

interface AccountUsageWindow {
  readonly label: string;
  readonly periodType: AccountCreditsSnapshot["periodType"];
  readonly usedPercent: number;
  readonly resetsAt: string | undefined;
  readonly scoped: boolean;
  readonly amount?: AccountUsageAmount;
}

interface AccountUsageRow {
  readonly scope?: string;
  readonly columns: Partial<Record<AccountUsagePeriod, AccountUsageWindow>>;
}

export function accountUsageColumnLabel(
  display: AccountUsageDisplay,
  messages: RendererSettingsMessages,
): string {
  return display === "remaining"
    ? messages.accountCreditsRemainingQuota
    : messages.accountCreditsUsedQuota;
}

function comparisonPeriod(
  periodType: AccountCreditsSnapshot["periodType"],
): AccountUsagePeriod | null {
  return periodType === "unknown" ? null : periodType;
}

/** Generic limits occupy the first row; related scoped limits add aligned quota-only rows. */
function splitUsageWindows(
  credits: AccountCreditsSnapshot,
  messages: RendererSettingsMessages,
  filter: AccountUsageWindowFilter,
): { rows: AccountUsageRow[]; additional: AccountUsageWindow[] } {
  const generic: AccountUsageRow = { columns: {} };
  const scopedRows = new Map<string, AccountUsageRow[]>();
  const additional: AccountUsageWindow[] = [];
  const addScoped = (
    scope: NonNullable<AccountCreditsSnapshot["scope"]>,
    period: AccountUsagePeriod,
    window: AccountUsageWindow,
  ): void => {
    const scopeLabel = localizeHarnessPresentation(scope, messages.locale).label;
    const rows = scopedRows.get(scope.id) ?? [];
    let row = rows.find((candidate) => !candidate.columns[period]);
    if (!row) {
      row = { scope: scopeLabel, columns: {} };
      rows.push(row);
      scopedRows.set(scope.id, rows);
    }
    row.columns[period] = {
      ...window,
      label: window.label,
      scoped: true,
    };
  };
  const addWindow = (
    window: AccountUsageWindow,
    period: AccountUsagePeriod | null,
    scope?: AccountCreditsSnapshot["scope"],
  ): void => {
    if (
      filter === "weekly-only" &&
      window.periodType !== "weekly" &&
      window.periodType !== "seven_day"
    ) {
      return;
    }
    if (scope && period) addScoped(scope, period, window);
    else if (!scope && period && !generic.columns[period]) generic.columns[period] = window;
    else additional.push(window);
  };

  const primary: AccountUsageWindow = {
    label: accountCreditsWindowLabel(credits, messages.locale, (period) =>
      creditsPeriodLabel(period, messages),
    ),
    periodType: credits.periodType,
    usedPercent: credits.usedPercent ?? 0,
    amount: credits,
    resetsAt: credits.resetsAt,
    scoped: Boolean(credits.scope),
  };
  addWindow(primary, comparisonPeriod(credits.periodType), credits.scope);

  for (const product of credits.productUsage ?? []) {
    const window: AccountUsageWindow = {
      label: accountCreditsWindowLabel(product, messages.locale, (period) =>
        creditsPeriodLabel(period, messages),
      ),
      periodType: product.periodType ?? "unknown",
      usedPercent: product.usagePercent,
      amount: product,
      resetsAt: product.resetsAt,
      scoped: Boolean(product.scope),
    };
    addWindow(window, comparisonPeriod(product.periodType ?? "unknown"), product.scope);
  }

  const structured = [...scopedRows.values()].flat();
  let rows = Object.keys(generic.columns).length > 0 ? [generic, ...structured] : structured;
  if (rows.length === 0) rows = [generic];
  if (filter === "weekly-only") {
    rows = rows
      .map((row) => ({
        ...row,
        columns: {
          ...(row.columns.weekly ? { weekly: row.columns.weekly } : {}),
          ...(row.columns.seven_day ? { seven_day: row.columns.seven_day } : {}),
        },
      }))
      .filter((row) => row.columns.weekly || row.columns.seven_day);
    if (rows.length === 0) rows = [{ columns: {} }];
    return { rows, additional: [] };
  }
  return { rows, additional };
}

function orderUsageWindows(windows: AccountUsageWindow[]): AccountUsageWindow[] {
  return windows
    .map((window, index) => ({ window, index }))
    .sort(
      (a, b) =>
        quotaPeriodOrder[a.window.periodType] - quotaPeriodOrder[b.window.periodType] ||
        a.index - b.index,
    )
    .map(({ window }) => window);
}

function renderUsageWindow(
  document: Document,
  window: AccountUsageWindow,
  messages: RendererSettingsMessages,
  display: AccountUsageDisplay,
): HTMLElement {
  const meter = document.createElement("div");
  meter.className = window.scoped
    ? "settings-account-usage__meter settings-account-usage__meter--scoped"
    : "settings-account-usage__meter";
  const label = document.createElement("span");
  label.className = "settings-account-usage__title";
  label.textContent = window.label;
  label.title = window.label;
  const emptyCap = window.amount?.limit === 0;
  const value = emptyCap
    ? 0
    : display === "remaining"
      ? 100 - window.usedPercent
      : window.usedPercent;
  const valueLabel =
    display === "remaining" ? messages.accountCreditsRemaining : messages.accountCreditsUsed;
  const tone = rendererCreditsTone(window.usedPercent);
  const percent = document.createElement("div");
  percent.className = `settings-account-usage__percent settings-account-usage__percent--${tone}`;
  const number = document.createElement("span");
  number.textContent = emptyCap ? "—" : formatRendererCreditsPercent(value);
  percent.append(number);
  const reset = window.resetsAt
    ? renderAccountResetTime(document, window.resetsAt, messages)
    : null;
  const bar = document.createElement("div");
  bar.className = `settings-account-usage__bar settings-account-usage__bar--${tone}`;
  bar.setAttribute("role", "meter");
  bar.setAttribute("aria-label", `${window.label} · ${valueLabel}`);
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", "100");
  bar.setAttribute("aria-valuenow", String(value));
  const clamped = Math.min(100, Math.max(0, value));
  const fill = document.createElement("span");
  fill.style.width = `${clamped}%`;
  if (clamped > 0) fill.dataset.nonzero = "true";
  bar.append(fill);
  meter.append(label, percent, bar);
  const credits = window.amount;
  const hasAmount = Boolean(
    credits && credits.used !== undefined && credits.limit !== undefined && credits.unit,
  );
  if (hasAmount || reset) {
    const footer = document.createElement("div");
    footer.className = "settings-account-usage__footer";
    if (hasAmount && credits) {
      const amount = document.createElement("span");
      amount.className = "settings-account-usage__sub";
      const quantity =
        display === "remaining"
          ? Math.max(0, (credits.limit ?? 0) - (credits.used ?? 0))
          : (credits.used ?? 0);
      amount.textContent = `${quantity.toLocaleString(messages.locale)} / ${(credits.limit ?? 0).toLocaleString(messages.locale)} ${credits.unit}`;
      footer.append(amount);
    }
    if (reset) {
      footer.append(reset.countdown, reset.timestamp);
    }
    meter.append(footer);
  }
  return meter;
}

export function renderAccountUsage(
  document: Document,
  state: AccountUsageViewState | undefined,
  messages: RendererSettingsMessages,
  display: AccountUsageDisplay,
  onRetry: () => void,
  options:
    { usageColumns?: 1 | 2; filter?: AccountUsageWindowFilter } | AccountUsageWindowFilter = {},
): {
  cells: HTMLTableCellElement[];
  continuationCells: HTMLTableCellElement[][];
} {
  const usageColumns = typeof options === "string" ? 2 : (options.usageColumns ?? 2);
  const filter = typeof options === "string" ? options : (options.filter ?? "all");
  if (state?.status !== "ready") {
    const cell = document.createElement("td");
    cell.colSpan = usageColumns;
    cell.className = "settings-account-usage-cell settings-account-usage-cell--message";
    const usage = document.createElement("div");
    usage.className = "settings-account-usage";
    const message = document.createElement("span");
    message.className = "settings-account-usage__message";
    message.textContent = !state
      ? "—"
      : state.status === "loading"
        ? messages.accountCreditsLoading
        : state.status === "error"
          ? messages.accountCreditsFailed
          : messages.accountCreditsEmpty;
    if (!state) message.title = messages.accountCreditsEmpty;
    usage.append(message);
    if (state?.status === "loading") usage.setAttribute("aria-busy", "true");
    if (state?.status === "error") {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "settings-command-button settings-command-button--secondary";
      retry.textContent = messages.accountCreditsRetry;
      retry.addEventListener("click", onRetry);
      usage.append(retry);
    }
    cell.append(usage);
    return { cells: [cell], continuationCells: [] };
  }
  const credits = state.credits;
  const hasUsageWindows =
    credits.usedPercent !== undefined || (credits.productUsage?.length ?? 0) > 0;
  const creditBalanceText = formatAccountCreditBalance(credits.creditBalance, messages.locale);
  if (credits.remaining !== undefined && credits.unit) {
    const cell = document.createElement("td");
    cell.colSpan = usageColumns;
    cell.className = "settings-account-usage-cell";
    const usage = document.createElement("div");
    usage.className = "settings-account-usage";
    const meter = document.createElement("div");
    meter.className = "settings-account-usage__meter settings-account-usage__meter--balance";
    const value = document.createElement("span");
    value.className = "settings-account-usage__balance";
    const amount = formatAccountCreditsBalance(credits.remaining, credits.unit);
    const number = document.createElement("span");
    number.textContent = amount;
    const suffix = document.createElement("span");
    suffix.className = "settings-account-usage__value-label";
    suffix.textContent = messages.accountCreditsRemaining;
    value.append(number, suffix);
    value.title = `${amount} ${messages.accountCreditsRemaining}`;
    meter.append(value);
    usage.append(meter);
    cell.append(usage);
    return { cells: [cell], continuationCells: [] };
  }
  if (!hasUsageWindows && creditBalanceText) {
    const cell = document.createElement("td");
    cell.colSpan = usageColumns;
    cell.className = "settings-account-usage-cell";
    const usage = document.createElement("div");
    usage.className = "settings-account-usage";
    const value = document.createElement("span");
    value.className = "settings-account-usage__balance";
    value.textContent = `${messages.accountCreditBalance}: ${creditBalanceText}`;
    usage.append(value);
    cell.append(usage);
    return { cells: [cell], continuationCells: [] };
  }
  const { rows, additional } = splitUsageWindows(credits, messages, filter);
  // Pack actual windows, rather than reserving empty slots for a period or scope.
  // This keeps Kimi's weekly and scoped 5-hour windows in the same Account row.
  const windows = [
    ...rows.flatMap((row) =>
      (["five_hour", "daily", "weekly", "seven_day", "monthly"] as const).flatMap((period) =>
        row.columns[period] ? [row.columns[period]] : [],
      ),
    ),
    ...additional,
  ];
  const orderedWindows = orderUsageWindows(windows);
  const packed: HTMLTableCellElement[][] = [];
  for (let index = 0; index < orderedWindows.length; index += 2) {
    const pair = orderedWindows.slice(index, index + 2);
    packed.push(
      pair.map((window) => {
        const cell = document.createElement("td");
        cell.className = "settings-account-usage-cell";
        if (pair.length === 1) cell.colSpan = 2;
        cell.append(renderUsageWindow(document, window, messages, display));
        if (index === 0 && creditBalanceText) {
          const badge = document.createElement("span");
          badge.className = "settings-account-credit-balance";
          badge.textContent = `${messages.accountCreditBalance}: ${creditBalanceText}`;
          cell.append(badge);
        }
        return cell;
      }),
    );
  }
  if (packed.length === 0) {
    const cell = document.createElement("td");
    cell.colSpan = 2;
    cell.className = "settings-account-usage-cell settings-account-usage-cell--message";
    cell.textContent = messages.accountCreditsEmpty;
    packed.push([cell]);
  }
  const [cells = [], ...continuationCells] = packed;
  return { cells, continuationCells };
}

/**
 * Box-free quota grid for the unified Accounts list (coss-ui-meter rhythm):
 * renders 1-column for a single window, or a clean 2-column grid for 2+ windows
 * without nested card borders or table rowSpan splitting.
 */
export function renderAccountUsageGrid(
  document: Document,
  state: AccountUsageViewState | undefined,
  messages: RendererSettingsMessages,
  display: AccountUsageDisplay,
  onRetry: () => void,
  filter: AccountUsageWindowFilter = "all",
): HTMLElement {
  const container = document.createElement("div");
  container.className = "settings-account-quotas";
  if (state?.status !== "ready") {
    container.dataset.state = state?.status ?? "empty";
    const message = document.createElement("span");
    message.className = "settings-account-usage__message";
    message.textContent = !state
      ? "—"
      : state.status === "loading"
        ? messages.accountCreditsLoading
        : state.status === "error"
          ? messages.accountCreditsFailed
          : messages.accountCreditsEmpty;
    if (!state) message.title = messages.accountCreditsEmpty;
    container.append(message);
    if (state?.status === "loading") container.setAttribute("aria-busy", "true");
    if (state?.status === "error") {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "settings-account-retry";
      retry.textContent = messages.accountCreditsRetry;
      retry.addEventListener("click", onRetry);
      container.append(retry);
    }
    return container;
  }

  const { rows, additional } = splitUsageWindows(state.credits, messages, filter);
  const windows = orderUsageWindows([
    ...rows.flatMap((row) =>
      (["five_hour", "daily", "weekly", "seven_day", "monthly"] as const).flatMap((period) =>
        row.columns[period] ? [row.columns[period]] : [],
      ),
    ),
    ...additional,
  ]);
  if (windows.length === 0) {
    const creditBalanceText = formatAccountCreditBalance(
      state.credits.creditBalance,
      messages.locale,
    );
    if (creditBalanceText) {
      container.dataset.state = "balance";
      const value = document.createElement("span");
      value.className = "settings-account-usage__balance";
      value.textContent = `${messages.accountCreditBalance}: ${creditBalanceText}`;
      container.append(value);
      return container;
    }
    container.dataset.state = "empty";
    const message = document.createElement("span");
    message.className = "settings-account-usage__message";
    message.textContent = messages.accountCreditsEmpty;
    container.append(message);
    return container;
  }

  container.dataset.cols = windows.length === 1 ? "1" : "2";
  for (const window of windows) {
    container.append(renderUsageWindow(document, window, messages, display));
  }
  const creditBalanceText = formatAccountCreditBalance(
    state.credits.creditBalance,
    messages.locale,
  );
  if (creditBalanceText) {
    const badge = document.createElement("span");
    badge.className = "settings-account-credit-balance";
    badge.textContent = `${messages.accountCreditBalance}: ${creditBalanceText}`;
    container.append(badge);
  }
  return container;
}

export interface AccountResetCreditsRenderOptions {
  readonly onUseResetCredit?: () => void;
  readonly busy?: boolean;
  readonly focusKey?: string;
}

export function renderAccountResetCredits(
  document: Document,
  credits: AccountCreditsSnapshot,
  messages: RendererSettingsMessages,
  options?: AccountResetCreditsRenderOptions,
): { summary: HTMLButtonElement; details: HTMLElement } | null {
  const resetCredits = credits.resetCredits;
  if (!resetCredits) return null;
  const summary = document.createElement("button");
  summary.type = "button";
  summary.className = "settings-account-reset-summary";
  summary.setAttribute("aria-label", messages.accountResetCreditsDetails);
  summary.title = messages.accountResetCreditsDetails;
  const count = document.createElement("span");
  count.textContent =
    messages.locale === "zh-CN"
      ? `${resetCredits.availableCount} 张`
      : String(resetCredits.availableCount);
  const label = document.createElement("span");
  label.textContent = messages.accountResetCredits;
  summary.append(
    createRendererSettingsIcon("ticket", 16),
    label,
    count,
    createRendererSettingsIcon("chevron-right", 14),
  );

  const details = document.createElement("div");
  details.className = "settings-account-reset-details";
  const copy = document.createElement("div");
  const heading = document.createElement("strong");
  heading.textContent = messages.accountResetCredits;
  copy.append(heading);
  if (resetCredits.nextExpiresAt) {
    const next = document.createElement("p");
    next.className = "settings-account-reset-expiry";
    const reset = formatAccountCreditsReset(resetCredits.nextExpiresAt, messages.locale);
    next.textContent = messages.locale === "zh-CN" ? `最早 ${reset}到期` : `Next expires ${reset}`;
    const remaining = Date.parse(resetCredits.nextExpiresAt) - Date.now();
    if (remaining <= 24 * 60 * 60 * 1000) {
      next.className += remaining <= 8 * 60 * 60 * 1000 ? " is-hot" : " is-warn";
    }
    copy.append(next);
  }
  if (resetCredits.expiresAt?.length) {
    const list = document.createElement("ul");
    list.className = "settings-account-reset-list";
    for (const [index, expiresAt] of resetCredits.expiresAt.entries()) {
      const item = document.createElement("li");
      item.textContent = resetCreditDetailLine(index + 1, expiresAt, messages);
      list.append(item);
    }
    copy.append(list);
  }
  details.append(copy);
  if (resetCredits.availableCount > 0 && options?.onUseResetCredit) {
    const actions = document.createElement("div");
    actions.className = "settings-account-reset-actions";
    const useButton = document.createElement("button");
    useButton.type = "button";
    useButton.className =
      "settings-command-button settings-command-button--secondary settings-account-reset-use";
    useButton.textContent = messages.accountResetCreditsUse;
    useButton.setAttribute("aria-haspopup", "dialog");
    if (options.focusKey) useButton.dataset.accountFocus = options.focusKey;
    useButton.disabled = options.busy === true;
    useButton.addEventListener("click", () => options.onUseResetCredit?.());
    actions.append(useButton);
    details.append(actions);
  }
  return { summary, details };
}
