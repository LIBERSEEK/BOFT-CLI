// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  HARNESS_AUTH_METHOD,
  HARNESS_AUTH_MUTATION_TIMEOUT_MS,
  type HarnessAuthParams,
  type HarnessAuthStatus,
  type HarnessId,
} from "@codexhost/shared-contracts";

import accountsCss from "../src/settings/accounts.css?raw";

import { createRendererModelClient } from "../src/renderer-model-client.js";
import { createAccountsSettingsPage } from "../src/settings/accounts-page.js";
import {
  clearAccountsPageSnapshot,
  clearPausedAccountProbes,
  readAccountsPageSnapshot,
  writeAccountsPageSnapshot,
} from "../src/settings/accounts-cache.js";
import { createConnectionsSettingsPage } from "../src/settings/connections-page.js";
import { harnessAuthChinese, harnessAuthEnglish } from "../src/settings/harness-auth-messages.js";
import {
  mountHarnessAuthAccountsSection,
  mountHarnessAuthPanel,
  readHarnessAuthCachedStatus,
  writeHarnessAuthCachedStatus,
} from "../src/settings/harness-auth.js";
import { rendererSettingsMessages } from "../src/settings/localization.js";

function flushMicrotasks(): Promise<void> {
  return Promise.resolve().then(() => Promise.resolve());
}

function makeDoc(title: string): Document {
  return document.implementation.createHTMLDocument(title);
}

describe("Harness Auth client bridge and unified UI", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("bridges harnessAuth on RendererModelClient with schema validation and mutation timeout", async () => {
    const sendRequest = vi.fn(async (_method: string, params: unknown) => {
      const p = params as HarnessAuthParams;
      return {
        harnessId: p.harnessId,
        mode: "single-slot",
        authenticated: false,
        accounts: [],
        methods: [],
      } satisfies HarnessAuthStatus;
    });

    const client = createRendererModelClient([{ sendRequest }]);
    expect(client?.harnessAuth).toBeTypeOf("function");

    await client!.harnessAuth!({ harnessId: "pi" as HarnessId, action: "status" });
    expect(sendRequest).toHaveBeenLastCalledWith(HARNESS_AUTH_METHOD, {
      harnessId: "pi",
      action: "status",
    });

    await client!.harnessAuth!({
      harnessId: "pi" as HarnessId,
      action: "loginStart",
      methodId: "oauth",
      addAsNewSlot: true,
    });
    expect(sendRequest).toHaveBeenLastCalledWith(
      HARNESS_AUTH_METHOD,
      {
        harnessId: "pi",
        action: "loginStart",
        methodId: "oauth",
        addAsNewSlot: true,
      },
      {
        priority: "interactive",
        timeoutMs: HARNESS_AUTH_MUTATION_TIMEOUT_MS,
      },
    );
  });

  it("renders device-code primitive with copy, verification link, cancel, and 1.5s loginStatus polling", async () => {
    vi.useFakeTimers();
    const doc = makeDoc("device-code");
    const root = doc.createElement("div");
    const controller = new AbortController();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    let pollCount = 0;
    const onAuthChanged = vi.fn();
    const harnessAuth = vi.fn(async (params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "loginStart") {
        return {
          harnessId: "claude-code" as HarnessId,
          mode: "single-slot",
          authenticated: false,
          accounts: [],
          methods: [{ id: "device", label: "Device sign-in", primitive: "device-code" }],
          activeLogin: {
            loginId: "dev-1",
            methodId: "device",
            primitive: "device-code",
            state: "waiting",
            verificationUri: "https://example.com/activate",
            userCode: "ABCD-1234",
          },
        };
      }
      if (params.action === "loginStatus") {
        pollCount += 1;
        if (pollCount === 1) {
          return {
            harnessId: "claude-code" as HarnessId,
            mode: "single-slot",
            authenticated: true,
            activeAccountId: "acc-1",
            accounts: [
              {
                id: "acc-1",
                label: "Alice",
                email: "alice@example.com",
                authKind: "oauth",
                active: true,
              },
            ],
            methods: [{ id: "device", label: "Device sign-in", primitive: "device-code" }],
            activeLogin: {
              loginId: "dev-1",
              methodId: "device",
              primitive: "device-code",
              state: "succeeded",
            },
          };
        }
      }
      return {
        harnessId: "claude-code" as HarnessId,
        mode: "single-slot",
        authenticated: false,
        accounts: [],
        methods: [{ id: "device", label: "Device sign-in", primitive: "device-code" }],
      };
    });

    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      harnessAuthChinese,
      { harnessId: "claude-code" as HarnessId, onAuthChanged },
    );
    root.append(panel.element);

    await panel.refresh();
    const startBtn = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="start-login"]',
    );
    expect(startBtn).toBeTruthy();
    startBtn!.click();
    await flushMicrotasks();

    expect(panel.element.querySelector('[data-harness-auth-code="ABCD-1234"]')?.textContent).toBe(
      "ABCD-1234",
    );
    expect(panel.element.querySelector('a[href="https://example.com/activate"]')).toBeTruthy();

    const copyBtn = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="copy-code"]',
    );
    copyBtn!.click();
    await flushMicrotasks();
    expect(writeText).toHaveBeenCalledWith("ABCD-1234");
    expect(panel.element.textContent).toContain("已复制");

    const copyLinkBtn = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="copy-link"]',
    );
    expect(copyLinkBtn?.textContent).toContain("复制链接");
    expect(copyLinkBtn?.className).toContain("pointer-coarse:min-h-11");
    copyLinkBtn!.click();
    await flushMicrotasks();
    expect(writeText).toHaveBeenLastCalledWith("https://example.com/activate");
    expect(
      panel.element.querySelector('[data-harness-auth-action="copy-link"]')?.textContent,
    ).toContain("已复制");

    writeText.mockRejectedValueOnce(new Error("denied"));
    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="copy-code"]')!
      .click();
    await flushMicrotasks();
    expect(
      panel.element.querySelector('[data-harness-auth-action="copy-code"]')?.textContent,
    ).toContain("复制失败");

    await vi.advanceTimersByTimeAsync(1_500);
    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "claude-code",
      action: "loginStatus",
      loginId: "dev-1",
    });
    expect(onAuthChanged).toHaveBeenCalledTimes(1);
    expect(panel.element.textContent).toContain("已登录");
    controller.abort();
  });

  it("renders browser-oauth primitive with collapsible callback submission and cancel", async () => {
    const doc = makeDoc("browser-oauth");
    const root = doc.createElement("div");
    const controller = new AbortController();
    const onAuthChanged = vi.fn();

    const harnessAuth = vi.fn(async (params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "loginStart") {
        return {
          harnessId: "pi" as HarnessId,
          mode: "coexistence",
          authenticated: false,
          accounts: [],
          methods: [{ id: "google", label: "Google OAuth", primitive: "browser-oauth" }],
          activeLogin: {
            loginId: "oauth-1",
            methodId: "google",
            primitive: "browser-oauth",
            state: "waiting",
            verificationUri: "https://accounts.example.com/authorize",
            canSubmitCallback: true,
          },
        };
      }
      if (params.action === "loginSubmit") {
        return {
          harnessId: "pi" as HarnessId,
          mode: "coexistence",
          authenticated: true,
          accounts: [
            {
              id: "g-1",
              label: "bob@example.com",
              email: "bob@example.com",
              authKind: "oauth",
              active: true,
            },
          ],
          methods: [{ id: "google", label: "Google OAuth", primitive: "browser-oauth" }],
        };
      }
      return {
        harnessId: "pi" as HarnessId,
        mode: "coexistence",
        authenticated: false,
        accounts: [],
        methods: [{ id: "google", label: "Google OAuth", primitive: "browser-oauth" }],
      };
    });

    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      harnessAuthChinese,
      { harnessId: "pi" as HarnessId, onAuthChanged },
    );
    root.append(panel.element);
    await panel.refresh();

    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="start-login"]')!
      .click();
    await flushMicrotasks();

    expect(
      panel.element.querySelector('a[href="https://accounts.example.com/authorize"]'),
    ).toBeTruthy();
    const toggle = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="toggle-callback"]',
    );
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    toggle!.click();

    const input = panel.element.querySelector<HTMLInputElement>(
      'input[data-harness-auth-field="callback-input"]',
    );
    expect(input).toBeTruthy();
    input!.value = "http://127.0.0.1:4321/callback?code=xyz";
    input!.dispatchEvent(new Event("input"));

    const form = input!.closest("form")!;
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    await flushMicrotasks();

    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "pi",
      action: "loginSubmit",
      loginId: "oauth-1",
      input: "http://127.0.0.1:4321/callback?code=xyz",
    });
    expect(onAuthChanged).toHaveBeenCalledTimes(1);
    controller.abort();
  });

  it("copies inside the active dialog via execCommand fallback, reports failure, and retains focus", async () => {
    vi.useFakeTimers();
    const doc = document;
    const dialog = doc.createElement("dialog");
    dialog.open = true;
    const root = doc.createElement("div");
    dialog.append(root);
    doc.body.append(dialog);
    const controller = new AbortController();
    const clipboardDescriptor = Object.getOwnPropertyDescriptor(globalThis.navigator, "clipboard");
    const execCommandDescriptor = Object.getOwnPropertyDescriptor(doc, "execCommand");

    try {
      Object.defineProperty(globalThis.navigator, "clipboard", {
        value: undefined,
        configurable: true,
      });
      let copiedValue = "";
      let textareaParent: HTMLElement | null = null;
      const execCommand = vi.fn((command: string): boolean => {
        if (command !== "copy") return false;
        const textarea = dialog.querySelector<HTMLTextAreaElement>("textarea");
        textareaParent = textarea?.parentElement ?? null;
        copiedValue = textarea?.value ?? "";
        return true;
      });
      Object.defineProperty(doc, "execCommand", {
        value: execCommand,
        configurable: true,
      });

      const verificationUri = "https://auth.openai.com/oauth/authorize?state=copy-fallback";
      const status: HarnessAuthStatus = {
        harnessId: "pi" as HarnessId,
        mode: "coexistence",
        authenticated: true,
        activeAccountId: "slot-1",
        accounts: [
          {
            id: "slot-1",
            label: "alice@example.com",
            email: "alice@example.com",
            authKind: "oauth",
            active: true,
          },
        ],
        methods: [{ id: "google", label: "Google OAuth", primitive: "browser-oauth" }],
        activeLogin: {
          loginId: "pi-copy-1",
          methodId: "google",
          primitive: "browser-oauth",
          state: "waiting",
          verificationUri,
          canSubmitCallback: true,
        },
      };
      const harnessAuth = vi.fn(async (): Promise<HarnessAuthStatus> => status);
      const panel = mountHarnessAuthPanel(
        root,
        controller.signal,
        () => ({ harnessAuth }),
        harnessAuthChinese,
        { harnessId: "pi" as HarnessId },
      );
      root.append(panel.element);
      await panel.refresh();

      const copyLink = (): HTMLButtonElement =>
        panel.element.querySelector<HTMLButtonElement>('[data-harness-auth-action="copy-link"]')!;
      expect(copyLink().className).toContain("pointer-coarse:min-h-11");
      copyLink().focus();
      expect(doc.activeElement).toBe(copyLink());
      copyLink().click();
      await flushMicrotasks();

      expect(execCommand).toHaveBeenCalledWith("copy");
      expect(textareaParent).toBe(dialog);
      expect(copiedValue).toBe(verificationUri);
      expect(dialog.querySelector("textarea")).toBeNull();
      expect(copyLink().textContent).toContain("已复制");
      expect(doc.activeElement).toBe(copyLink());

      Object.defineProperty(globalThis.navigator, "clipboard", {
        value: {
          writeText: vi.fn(async () => {
            throw new Error("denied");
          }),
        },
        configurable: true,
      });
      execCommand.mockReturnValue(false);
      copyLink().focus();
      copyLink().click();
      await flushMicrotasks();

      expect(execCommand).toHaveBeenCalledTimes(2);
      expect(copyLink().textContent).toContain("复制失败");
      expect(doc.activeElement).toBe(copyLink());
    } finally {
      controller.abort();
      dialog.remove();
      if (execCommandDescriptor) {
        Object.defineProperty(doc, "execCommand", execCommandDescriptor);
      } else {
        Reflect.deleteProperty(doc, "execCommand");
      }
      if (clipboardDescriptor) {
        Object.defineProperty(globalThis.navigator, "clipboard", clipboardDescriptor);
      } else {
        Reflect.deleteProperty(globalThis.navigator, "clipboard");
      }
    }
  });

  it("keeps user focus when a copy finishes after the user moves away", async () => {
    vi.useFakeTimers();
    const doc = document;
    const dialog = doc.createElement("dialog");
    dialog.open = true;
    const root = doc.createElement("div");
    dialog.append(root);
    doc.body.append(dialog);
    const controller = new AbortController();
    const clipboardDescriptor = Object.getOwnPropertyDescriptor(globalThis.navigator, "clipboard");
    let resolveWrite!: () => void;

    try {
      Object.defineProperty(globalThis.navigator, "clipboard", {
        value: {
          writeText: vi.fn(
            () =>
              new Promise<void>((resolve) => {
                resolveWrite = resolve;
              }),
          ),
        },
        configurable: true,
      });
      const status: HarnessAuthStatus = {
        harnessId: "pi" as HarnessId,
        mode: "coexistence",
        authenticated: false,
        accounts: [],
        methods: [{ id: "google", label: "Google OAuth", primitive: "browser-oauth" }],
        activeLogin: {
          loginId: "pi-focus-1",
          methodId: "google",
          primitive: "browser-oauth",
          state: "waiting",
          verificationUri: "https://accounts.example.com/authorize?state=focus",
          canSubmitCallback: true,
        },
      };
      const harnessAuth = vi.fn(async (): Promise<HarnessAuthStatus> => status);
      const panel = mountHarnessAuthPanel(
        root,
        controller.signal,
        () => ({ harnessAuth }),
        harnessAuthChinese,
        { harnessId: "pi" as HarnessId },
      );
      root.append(panel.element);
      await panel.refresh();

      panel.element
        .querySelector<HTMLButtonElement>('[data-harness-auth-action="toggle-callback"]')!
        .click();
      const input = panel.element.querySelector<HTMLInputElement>(
        'input[data-harness-auth-field="callback-input"]',
      )!;
      const copyLink = panel.element.querySelector<HTMLButtonElement>(
        '[data-harness-auth-action="copy-link"]',
      )!;
      copyLink.focus();
      expect(doc.activeElement).toBe(copyLink);
      copyLink.click();
      input.focus();
      expect(doc.activeElement).toBe(input);

      resolveWrite();
      await flushMicrotasks();

      expect(doc.activeElement).toBe(input);
      expect(
        panel.element.querySelector('[data-harness-auth-action="copy-link"]')?.textContent,
      ).toContain("已复制");
    } finally {
      controller.abort();
      dialog.remove();
      if (clipboardDescriptor) {
        Object.defineProperty(globalThis.navigator, "clipboard", clipboardDescriptor);
      } else {
        Reflect.deleteProperty(globalThis.navigator, "clipboard");
      }
    }
  });

  it("keeps unsent secret-form input when copy feedback settles after switching methods", async () => {
    vi.useFakeTimers();
    const doc = makeDoc("copy-feedback-secret-form");
    const root = doc.createElement("div");
    const controller = new AbortController();
    const clipboardDescriptor = Object.getOwnPropertyDescriptor(globalThis.navigator, "clipboard");
    let resolveWrite!: () => void;

    try {
      Object.defineProperty(globalThis.navigator, "clipboard", {
        value: {
          writeText: vi.fn(
            () =>
              new Promise<void>((resolve) => {
                resolveWrite = resolve;
              }),
          ),
        },
        configurable: true,
      });
      const methods: HarnessAuthStatus["methods"] = [
        { id: "google", label: "Google OAuth", primitive: "browser-oauth" },
        {
          id: "api-key",
          label: "API Key",
          primitive: "secret-form",
          fields: [{ id: "apiKey", label: "API Key", type: "secret" }],
        },
      ];
      const activeStatus: HarnessAuthStatus = {
        harnessId: "pi" as HarnessId,
        mode: "coexistence",
        authenticated: false,
        accounts: [],
        methods,
        activeLogin: {
          loginId: "pi-switch-1",
          methodId: "google",
          primitive: "browser-oauth",
          state: "waiting",
          verificationUri: "https://accounts.example.com/authorize?state=switch",
        },
      };
      const idleStatus: HarnessAuthStatus = {
        harnessId: "pi" as HarnessId,
        mode: "coexistence",
        authenticated: false,
        accounts: [],
        methods,
      };
      const harnessAuth = vi.fn(async (params: HarnessAuthParams): Promise<HarnessAuthStatus> =>
        params.action === "loginCancel" ? idleStatus : activeStatus,
      );
      const panel = mountHarnessAuthPanel(
        root,
        controller.signal,
        () => ({ harnessAuth }),
        harnessAuthChinese,
        { harnessId: "pi" as HarnessId },
      );
      root.append(panel.element);
      await panel.refresh();

      panel.element
        .querySelector<HTMLButtonElement>('[data-harness-auth-action="copy-link"]')!
        .click();
      panel.element
        .querySelector<HTMLButtonElement>('[data-harness-auth-action="cancel-login"]')!
        .click();
      await flushMicrotasks();
      panel.element
        .querySelector<HTMLButtonElement>('[data-harness-auth-method-tab="api-key"]')!
        .click();
      const input = panel.element.querySelector<HTMLInputElement>(
        'input[data-harness-auth-field="apiKey"]',
      )!;
      input.value = "sk-first";

      resolveWrite();
      await flushMicrotasks();
      expect(panel.element.contains(input)).toBe(true);
      expect(input.value).toBe("sk-first");

      input.value = "sk-second";
      await vi.advanceTimersByTimeAsync(1_800);
      expect(panel.element.contains(input)).toBe(true);
      expect(input.value).toBe("sk-second");
    } finally {
      controller.abort();
      if (clipboardDescriptor) {
        Object.defineProperty(globalThis.navigator, "clipboard", clipboardDescriptor);
      } else {
        Reflect.deleteProperty(globalThis.navigator, "clipboard");
      }
    }
  });

  it("keeps browser-oauth submission feedback active while verifying, preserves draft on error, and completes on loginStatus poll", async () => {
    vi.useFakeTimers();
    const doc = makeDoc("browser-oauth-submit-feedback");
    const root = doc.createElement("div");
    const controller = new AbortController();
    const onAuthChanged = vi.fn();
    const onLoginSuccess = vi.fn();

    const pendingLogin: HarnessAuthStatus = {
      harnessId: "antigravity" as HarnessId,
      mode: "single-slot",
      authenticated: true,
      activeAccountId: "slot-1",
      accounts: [
        {
          id: "slot-1",
          label: "alice@example.com",
          email: "alice@example.com",
          authKind: "oauth",
          active: true,
        },
      ],
      methods: [{ id: "agy-oauth", label: "Google OAuth", primitive: "browser-oauth" }],
      activeLogin: {
        loginId: "agy-login-1",
        methodId: "agy-oauth",
        primitive: "browser-oauth",
        state: "waiting",
        verificationUri: "https://accounts.google.com/o/oauth2/v2/auth",
        canSubmitCode: true,
        canSubmitCallback: true,
      },
    };

    let submitAttempt = 0;
    let resolveSecondSubmit!: (status: HarnessAuthStatus) => void;
    const harnessAuth = vi.fn((params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "loginStart") {
        return Promise.resolve(pendingLogin);
      }
      if (params.action === "loginSubmit") {
        submitAttempt += 1;
        if (submitAttempt === 1) {
          return Promise.reject(new Error("Temporary network error"));
        }
        return new Promise((resolve) => {
          resolveSecondSubmit = resolve;
        });
      }
      if (params.action === "loginStatus") {
        return Promise.resolve({
          ...pendingLogin,
          accounts: [
            ...pendingLogin.accounts,
            {
              id: "slot-2",
              label: "bob@example.com",
              email: "bob@example.com",
              authKind: "oauth",
              active: false,
            },
          ],
          activeLogin: {
            loginId: "agy-login-1",
            methodId: "agy-oauth",
            primitive: "browser-oauth",
            state: "succeeded",
          },
        });
      }
      return Promise.resolve({
        ...pendingLogin,
        activeLogin: undefined,
      });
    });

    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      harnessAuthChinese,
      {
        harnessId: "antigravity" as HarnessId,
        embedded: true,
        hideAccountsList: true,
        initialAddingAccount: true,
        initialAddAsNewSlot: true,
        onAuthChanged,
        onLoginSuccess,
      },
    );
    root.append(panel.element);
    await panel.refresh();

    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="start-login"]')!
      .click();
    await flushMicrotasks();

    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="toggle-callback"]')!
      .click();

    const input1 = panel.element.querySelector<HTMLInputElement>(
      'input[data-harness-auth-field="callback-input"]',
    )!;
    input1.value = "4/0A-bad-try";
    input1.dispatchEvent(new Event("input"));

    // First submit fails -> draft must be preserved and controls restored for retry.
    input1.closest("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    await flushMicrotasks();

    const inputAfterError = panel.element.querySelector<HTMLInputElement>(
      'input[data-harness-auth-field="callback-input"]',
    )!;
    const submitAfterError = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="submit-callback"]',
    )!;
    expect(inputAfterError.value).toBe("4/0A-bad-try");
    expect(inputAfterError.disabled).toBe(false);
    expect(submitAfterError.disabled).toBe(false);
    expect(submitAfterError.textContent).toBe("提交");
    expect(panel.element.textContent).toContain("Temporary network error");
    expect(
      panel.element.querySelector('[data-harness-auth-waiting="waiting"]')?.textContent,
    ).toContain("等待在浏览器中完成授权…");

    // Second submit stays in-flight -> input & submit button disabled with submitting/verifying feedback.
    inputAfterError.value = "4/0A-good-code";
    inputAfterError.dispatchEvent(new Event("input"));
    inputAfterError.closest("form")!.dispatchEvent(new Event("submit", { cancelable: true }));

    const inputInFlight = panel.element.querySelector<HTMLInputElement>(
      'input[data-harness-auth-field="callback-input"]',
    )!;
    const submitInFlight = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="submit-callback"]',
    )!;
    expect(inputInFlight.disabled).toBe(true);
    expect(submitInFlight.disabled).toBe(true);
    expect(submitInFlight.textContent).toBe("提交中…");
    expect(
      panel.element.querySelector('[data-harness-auth-waiting="verifying"]')?.textContent,
    ).toContain("正在验证登录，请稍候…");

    // Backend accepts submission and returns waiting -> draft cleared, controls stay disabled, cancel stays enabled.
    resolveSecondSubmit(pendingLogin);
    await flushMicrotasks();

    const inputVerifying = panel.element.querySelector<HTMLInputElement>(
      'input[data-harness-auth-field="callback-input"]',
    )!;
    const submitVerifying = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="submit-callback"]',
    )!;
    const cancelBtn = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="cancel-login"]',
    )!;
    expect(inputVerifying.value).toBe("");
    expect(inputVerifying.disabled).toBe(true);
    expect(submitVerifying.disabled).toBe(true);
    expect(submitVerifying.textContent).toBe("验证中…");
    expect(cancelBtn.disabled).toBe(false);
    expect(
      panel.element.querySelector('[data-harness-auth-waiting="verifying"]')?.textContent,
    ).toContain("正在验证登录，请稍候…");
    expect(onLoginSuccess).not.toHaveBeenCalled();

    // Duplicate form submit while verifying must be ignored.
    inputVerifying.closest("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(submitAttempt).toBe(2);

    // Subsequent loginStatus poll succeeds -> triggers onLoginSuccess and clears submitted state.
    await vi.advanceTimersByTimeAsync(1_500);
    await flushMicrotasks();

    expect(onAuthChanged).toHaveBeenCalledTimes(1);
    expect(onLoginSuccess).toHaveBeenCalledTimes(1);
    expect(panel.element.querySelector('[data-harness-auth-waiting="verifying"]')).toBeNull();
    controller.abort();
  });

  it("tracks browser-oauth open-auth-page state across polls and resets on cancel", async () => {
    vi.useFakeTimers();
    const doc = makeDoc("browser-oauth-opened-state");
    const root = doc.createElement("div");
    const controller = new AbortController();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    let loginSeq = 0;
    const makePending = (loginId: string): HarnessAuthStatus => ({
      harnessId: "codex" as HarnessId,
      mode: "single-slot",
      authenticated: false,
      accounts: [],
      methods: [
        {
          id: "chatgpt-browser",
          label: "ChatGPT (Browser OAuth)",
          primitive: "browser-oauth",
          remoteSupported: true,
        },
      ],
      activeLogin: {
        loginId,
        methodId: "chatgpt-browser",
        primitive: "browser-oauth",
        state: "waiting",
        verificationUri: "https://auth.openai.com/oauth/authorize?state=abc",
        canSubmitCallback: true,
      },
    });

    const idleStatus: HarnessAuthStatus = {
      harnessId: "codex" as HarnessId,
      mode: "single-slot",
      authenticated: false,
      accounts: [],
      methods: [
        {
          id: "chatgpt-browser",
          label: "ChatGPT (Browser OAuth)",
          primitive: "browser-oauth",
          remoteSupported: true,
        },
      ],
    };

    let currentLoginId = "";
    const harnessAuth = vi.fn(async (params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "loginStart") {
        loginSeq += 1;
        currentLoginId = `codex-oauth-${loginSeq}`;
        return makePending(currentLoginId);
      }
      if (params.action === "loginStatus") {
        return makePending(params.loginId);
      }
      if (params.action === "loginCancel") {
        currentLoginId = "";
        return idleStatus;
      }
      return idleStatus;
    });

    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      harnessAuthChinese,
      { harnessId: "codex" as HarnessId },
    );
    root.append(panel.element);
    await panel.refresh();

    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="start-login"]')!
      .click();
    await flushMicrotasks();

    const copyLinkBtn = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="copy-link"]',
    )!;
    copyLinkBtn.click();
    await flushMicrotasks();
    expect(writeText).toHaveBeenCalledWith("https://auth.openai.com/oauth/authorize?state=abc");
    expect(
      panel.element.querySelector('[data-harness-auth-action="copy-link"]')?.textContent,
    ).toContain("已复制");
    expect(
      panel.element.querySelector('[data-harness-auth-waiting="waiting"]')?.textContent,
    ).toContain("等待在浏览器中完成授权…");

    // Stage 1: default waiting banner before opening auth page.
    const authLink = panel.element.querySelector<HTMLAnchorElement>(
      'a[data-harness-auth-action="open-auth-page"]',
    )!;
    expect(authLink.textContent).toContain("打开授权页");
    expect(
      panel.element.querySelector('[data-harness-auth-waiting="waiting"]')?.textContent,
    ).toContain("等待在浏览器中完成授权…");

    // Stage 2: clicking open-auth-page transitions immediately to opened banner + reopen label.
    authLink.addEventListener("click", (event) => event.preventDefault());
    authLink.click();
    expect(authLink.textContent).toContain("重新打开授权页");
    expect(
      panel.element.querySelector('[data-harness-auth-waiting="opened"]')?.textContent,
    ).toContain("已打开授权页，请在浏览器完成登录后返回此页…");

    // Opened state persists across 1.5s loginStatus poll re-render.
    await vi.advanceTimersByTimeAsync(1_500);
    await flushMicrotasks();
    expect(
      panel.element.querySelector('[data-harness-auth-waiting="opened"]')?.textContent,
    ).toContain("已打开授权页，请在浏览器完成登录后返回此页…");
    expect(
      panel.element.querySelector('a[data-harness-auth-action="open-auth-page"]')?.textContent,
    ).toContain("重新打开授权页");

    // Cancelling and starting a fresh login resets opened state back to waiting.
    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="cancel-login"]')!
      .click();
    await flushMicrotasks();
    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="start-login"]')!
      .click();
    await flushMicrotasks();

    expect(
      panel.element.querySelector('[data-harness-auth-waiting="waiting"]')?.textContent,
    ).toContain("等待在浏览器中完成授权…");
    expect(
      panel.element.querySelector('a[data-harness-auth-action="open-auth-page"]')?.textContent,
    ).toContain("打开授权页");
    controller.abort();
  });

  it("renders qr-image primitive with white quiet zone, refresh, and cancel", async () => {
    const doc = makeDoc("qr-image");
    const root = doc.createElement("div");
    const controller = new AbortController();
    const qrDataUrl =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

    const harnessAuth = vi.fn(async (params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "loginStart") {
        return {
          harnessId: "deepseek-harness" as HarnessId,
          mode: "single-slot",
          authenticated: false,
          accounts: [],
          methods: [{ id: "qr", label: "QR Login", primitive: "qr-image" }],
          activeLogin: {
            loginId: "qr-1",
            methodId: "qr",
            primitive: "qr-image",
            state: "waiting",
            qrDataUrl,
          },
        };
      }
      if (params.action === "loginCancel") {
        return {
          harnessId: "deepseek-harness" as HarnessId,
          mode: "single-slot",
          authenticated: false,
          accounts: [],
          methods: [{ id: "qr", label: "QR Login", primitive: "qr-image" }],
        };
      }
      return {
        harnessId: "deepseek-harness" as HarnessId,
        mode: "single-slot",
        authenticated: false,
        accounts: [],
        methods: [{ id: "qr", label: "QR Login", primitive: "qr-image" }],
      };
    });

    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      harnessAuthChinese,
      { harnessId: "deepseek-harness" as HarnessId },
    );
    root.append(panel.element);
    await panel.refresh();

    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="start-login"]')!
      .click();
    await flushMicrotasks();

    const img = panel.element.querySelector<HTMLImageElement>("img");
    expect(img?.src).toBe(qrDataUrl);
    expect(img?.parentElement?.className).toContain("bg-white");

    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="refresh-qr"]')!
      .click();
    await flushMicrotasks();
    expect(harnessAuth.mock.calls.filter(([p]) => p.action === "loginStart").length).toBe(2);

    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="cancel-login"]')!
      .click();
    await flushMicrotasks();
    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "deepseek-harness",
      action: "loginCancel",
      loginId: "qr-1",
    });
    expect(panel.element.querySelector("img")).toBeNull();
    controller.abort();
  });

  it("renders secret-form with select/text/password fields and wipes secrets immediately on submit", async () => {
    const doc = makeDoc("secret-form");
    const root = doc.createElement("div");
    const controller = new AbortController();

    let resolveSubmit!: (status: HarnessAuthStatus) => void;
    const baseMethod = {
      id: "api-key",
      label: "API Key",
      primitive: "secret-form" as const,
      fields: [
        {
          id: "provider",
          label: "Provider",
          type: "select" as const,
          defaultValue: "openai",
          options: [
            { value: "openai", label: "OpenAI" },
            { value: "anthropic", label: "Anthropic" },
          ],
        },
        { id: "baseUrl", label: "Base URL", type: "text" as const, placeholder: "https://..." },
        { id: "apiKey", label: "API Key", type: "secret" as const, required: true },
      ],
    };

    const harnessAuth = vi.fn((params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "loginStart") {
        return new Promise((resolve) => {
          resolveSubmit = resolve;
        });
      }
      return Promise.resolve({
        harnessId: "opencode" as HarnessId,
        mode: "coexistence",
        authenticated: false,
        accounts: [],
        methods: [baseMethod],
      });
    });

    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      harnessAuthEnglish,
      { harnessId: "opencode" as HarnessId },
    );
    root.append(panel.element);
    await panel.refresh();

    const select = panel.element.querySelector<HTMLSelectElement>(
      'select[data-harness-auth-field="provider"]',
    );
    const textInput = panel.element.querySelector<HTMLInputElement>(
      'input[data-harness-auth-field="baseUrl"]',
    );
    const secretInput = panel.element.querySelector<HTMLInputElement>(
      'input[data-harness-auth-field="apiKey"]',
    );
    expect(select).toBeTruthy();
    expect(textInput?.type).toBe("text");
    expect(secretInput?.type).toBe("password");

    select!.value = "anthropic";
    select!.dispatchEvent(new Event("change"));
    textInput!.value = "https://api.anthropic.example";
    textInput!.dispatchEvent(new Event("input"));
    secretInput!.value = "sk-ant-top-secret-value";
    secretInput!.dispatchEvent(new Event("input"));

    const form = secretInput!.closest("form")!;
    form.dispatchEvent(new Event("submit", { cancelable: true }));

    // Secret DOM value must be wiped synchronously on submit, even before the RPC resolves.
    expect(secretInput!.value).toBe("");
    const rerenderedSecret = panel.element.querySelector<HTMLInputElement>(
      'input[data-harness-auth-field="apiKey"]',
    );
    expect(rerenderedSecret?.value ?? "").toBe("");
    expect(panel.element.innerHTML).not.toContain("sk-ant-top-secret-value");

    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "opencode",
      action: "loginStart",
      methodId: "api-key",
      options: { provider: "anthropic", baseUrl: "https://api.anthropic.example" },
      secrets: { apiKey: "sk-ant-top-secret-value" },
    });

    // Even if server returns an error and form stays visible, secret draft stays empty.
    resolveSubmit({
      harnessId: "opencode" as HarnessId,
      mode: "coexistence",
      authenticated: false,
      accounts: [],
      methods: [baseMethod],
      error: "Invalid key",
    });
    await flushMicrotasks();

    const afterErrorSecret = panel.element.querySelector<HTMLInputElement>(
      'input[data-harness-auth-field="apiKey"]',
    );
    expect(afterErrorSecret?.value).toBe("");
    expect(panel.element.textContent).toContain("Invalid key");
    controller.abort();
  });

  it("renders external-app-handoff primitive with Open app and Check again actions", async () => {
    const doc = makeDoc("external-app");
    const root = doc.createElement("div");
    const controller = new AbortController();
    const onAuthChanged = vi.fn();

    const harnessAuth = vi.fn(async (params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "status" && params.refresh) {
        return {
          harnessId: "workbuddy" as HarnessId,
          mode: "external-app",
          authenticated: true,
          externalAppName: "WorkBuddy",
          accounts: [{ id: "wb-1", label: "carol@corp.com", authKind: "desktop", active: true }],
          methods: [{ id: "open", label: "Open WorkBuddy", primitive: "external-app-handoff" }],
        };
      }
      return {
        harnessId: "workbuddy" as HarnessId,
        mode: "external-app",
        authenticated: false,
        externalAppName: "WorkBuddy",
        accounts: [],
        methods: [{ id: "open", label: "Open WorkBuddy", primitive: "external-app-handoff" }],
      };
    });

    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      harnessAuthChinese,
      { harnessId: "workbuddy" as HarnessId, onAuthChanged },
    );
    root.append(panel.element);
    await panel.refresh();

    const openBtn = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="open-external-app"]',
    );
    expect(openBtn?.textContent).toContain("打开 WorkBuddy");
    openBtn!.click();
    await flushMicrotasks();
    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "workbuddy",
      action: "loginStart",
      methodId: "open",
    });

    const recheckBtn = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="recheck"]',
    );
    expect(recheckBtn?.textContent).toContain("重新检测");
    recheckBtn!.click();
    await flushMicrotasks();
    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "workbuddy",
      action: "status",
      refresh: true,
    });
    expect(onAuthChanged).toHaveBeenCalledTimes(1);
    expect(panel.element.textContent).toContain("carol@corp.com");
    controller.abort();
  });

  it("supports single-slot account switching, adding a new slot with addAsNewSlot, removing slot, and sign out", async () => {
    const doc = makeDoc("single-slot");
    const root = doc.createElement("div");
    const controller = new AbortController();
    const onAuthChanged = vi.fn();

    let activeId = "slot-1";
    let slots = [
      { id: "slot-1", label: "Work", email: "work@example.com", authKind: "oauth", active: true },
      {
        id: "slot-2",
        label: "Personal",
        email: "me@example.com",
        authKind: "oauth",
        active: false,
      },
    ];
    const buildStatus = (): HarnessAuthStatus => ({
      harnessId: "claude-code" as HarnessId,
      mode: "single-slot",
      authenticated: activeId !== "",
      ...(activeId ? { activeAccountId: activeId } : {}),
      accounts: slots.map((s) => ({ ...s, active: s.id === activeId })),
      methods: [{ id: "oauth", label: "Claude OAuth", primitive: "browser-oauth" }],
    });

    const harnessAuth = vi.fn(async (params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "switchAccount") {
        activeId = params.accountId;
      } else if (params.action === "logout" && params.accountId) {
        slots = slots.filter((s) => s.id !== params.accountId);
      } else if (params.action === "logout") {
        activeId = "";
      }
      return buildStatus();
    });

    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      harnessAuthChinese,
      { harnessId: "claude-code" as HarnessId, onAuthChanged },
    );
    root.append(panel.element);
    await panel.refresh();

    // Active slot shows Current badge; inactive slot shows Switch and Remove.
    const slot1Row = panel.element.querySelector('[data-harness-auth-account="slot-1"]')!;
    const slot2Row = panel.element.querySelector('[data-harness-auth-account="slot-2"]')!;
    expect(slot1Row.querySelector('[data-harness-auth-current="true"]')?.textContent).toContain(
      "当前",
    );
    expect(slot1Row.querySelector('[data-harness-auth-action="switch"]')).toBeNull();

    const switchBtn = slot2Row.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="switch"]',
    );
    expect(switchBtn?.textContent).toBe("切换");
    switchBtn!.click();
    await flushMicrotasks();

    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "claude-code",
      action: "switchAccount",
      accountId: "slot-2",
    });
    expect(
      panel.element.querySelector(
        '[data-harness-auth-account="slot-2"] [data-harness-auth-current="true"]',
      ),
    ).toBeTruthy();

    // Add account passes addAsNewSlot: true.
    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="add-account"]')!
      .click();
    await flushMicrotasks();
    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "claude-code",
      action: "loginStart",
      methodId: "oauth",
      addAsNewSlot: true,
    });

    // Remove inactive slot requires inline confirm then calls logout with accountId.
    panel.element
      .querySelector<HTMLButtonElement>(
        '[data-harness-auth-account="slot-1"] [data-harness-auth-action="remove"]',
      )!
      .click();
    panel.element
      .querySelector<HTMLButtonElement>(
        '[data-harness-auth-account="slot-1"] [data-harness-auth-action="confirm-remove"]',
      )!
      .click();
    await flushMicrotasks();
    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "claude-code",
      action: "logout",
      accountId: "slot-1",
    });
    expect(panel.element.querySelector('[data-harness-auth-account="slot-1"]')).toBeNull();

    // Sign out current account calls logout without accountId.
    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="sign-out"]')!
      .click();
    await flushMicrotasks();
    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "claude-code",
      action: "logout",
    });
    controller.abort();
  });

  it("supports coexistence mode with add and remove but no switch, and respects hideEmails masking", async () => {
    const doc = makeDoc("coexistence");
    const root = doc.createElement("div");
    const controller = new AbortController();

    let accounts = [
      {
        id: "p-1",
        label: "alice@example.com",
        email: "alice@example.com",
        authKind: "oauth",
        active: true,
      },
      {
        id: "p-2",
        label: "bob@example.com",
        email: "bob@example.com",
        authKind: "api-key",
        active: true,
      },
    ];
    const harnessAuth = vi.fn(async (params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "logout" && params.accountId) {
        accounts = accounts.filter((a) => a.id !== params.accountId);
      }
      return {
        harnessId: "pi" as HarnessId,
        mode: "coexistence",
        authenticated: accounts.length > 0,
        accounts,
        methods: [{ id: "oauth", label: "Add OAuth", primitive: "browser-oauth" }],
      };
    });

    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      harnessAuthChinese,
      { harnessId: "pi" as HarnessId },
    );
    root.append(panel.element);
    await panel.refresh();

    expect(panel.element.querySelector('[data-harness-auth-action="switch"]')).toBeNull();
    expect(panel.element.textContent).toContain("alice@example.com");

    // Mask emails when hideEmails is enabled.
    panel.setHideEmails(true);
    expect(panel.element.textContent).not.toContain("alice@example.com");
    expect(panel.element.textContent).toContain("@example.com");

    // Add account in coexistence mode does NOT send addAsNewSlot.
    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="add-account"]')!
      .click();
    await flushMicrotasks();
    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "pi",
      action: "loginStart",
      methodId: "oauth",
    });

    // Remove account with 2-step confirm.
    panel.element
      .querySelector<HTMLButtonElement>(
        '[data-harness-auth-account="p-1"] [data-harness-auth-action="remove"]',
      )!
      .click();
    panel.element
      .querySelector<HTMLButtonElement>(
        '[data-harness-auth-account="p-1"] [data-harness-auth-action="confirm-remove"]',
      )!
      .click();
    await flushMicrotasks();
    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "pi",
      action: "logout",
      accountId: "p-1",
    });
    expect(panel.element.querySelector('[data-harness-auth-account="p-1"]')).toBeNull();
    controller.abort();
  });

  it("preserves activeLogin across tab remounts on the same Document and resumes loginStatus polling", async () => {
    vi.useFakeTimers();
    const doc = makeDoc("remount-active-login");
    const activeStatus: HarnessAuthStatus = {
      harnessId: "grok" as HarnessId,
      mode: "single-slot",
      authenticated: false,
      accounts: [],
      methods: [{ id: "dev", label: "Device Code", primitive: "device-code" }],
      activeLogin: {
        loginId: "persist-42",
        methodId: "dev",
        primitive: "device-code",
        state: "waiting",
        verificationUri: "https://example.com/verify",
        userCode: "WXYZ-9876",
      },
    };
    const harnessAuth = vi.fn(async (params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "loginStart" || params.action === "loginStatus") {
        return activeStatus;
      }
      return {
        harnessId: "grok" as HarnessId,
        mode: "single-slot",
        authenticated: false,
        accounts: [],
        methods: [{ id: "dev", label: "Device Code", primitive: "device-code" }],
      };
    });

    const c1 = new AbortController();
    const r1 = doc.createElement("div");
    const panel1 = mountHarnessAuthPanel(
      r1,
      c1.signal,
      () => ({ harnessAuth }),
      harnessAuthChinese,
      { harnessId: "grok" as HarnessId },
    );
    r1.append(panel1.element);
    await panel1.refresh();

    panel1.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="start-login"]')!
      .click();
    await flushMicrotasks();
    expect(panel1.element.querySelector('[data-harness-auth-code="WXYZ-9876"]')).toBeTruthy();

    // Unmount panel 1 (simulate switching to another settings page).
    c1.abort();

    // Remount panel 2 on the same document.
    const c2 = new AbortController();
    const r2 = doc.createElement("div");
    const panel2 = mountHarnessAuthPanel(
      r2,
      c2.signal,
      () => ({ harnessAuth }),
      harnessAuthChinese,
      { harnessId: "grok" as HarnessId },
    );
    r2.append(panel2.element);

    // Immediately hydrated with activeLogin before any new RPC completes.
    expect(panel2.element.hidden).toBe(false);
    expect(panel2.element.querySelector('[data-harness-auth-code="WXYZ-9876"]')).toBeTruthy();
    expect(panel2.element.querySelector('[data-harness-auth-login-id="persist-42"]')).toBeTruthy();

    await vi.advanceTimersByTimeAsync(1_500);
    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "grok",
      action: "loginStatus",
      loginId: "persist-42",
    });
    c2.abort();
  });

  it("hides quietly without error when Host returns -32078 (auth unsupported)", async () => {
    const doc = makeDoc("unsupported-32078");
    const root = doc.createElement("div");
    const controller = new AbortController();
    const harnessAuth = vi.fn(async () => {
      throw Object.assign(new Error("Auth is not supported by this adapter"), { code: -32078 });
    });

    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      harnessAuthChinese,
      { harnessId: "omp" as HarnessId },
    );
    root.append(panel.element);

    await panel.refresh();
    expect(panel.element.hidden).toBe(true);
    expect(panel.element.querySelector('[role="alert"]')).toBeNull();
    controller.abort();
  });

  it("mounts unified auth panel in connections inspector under authenticationRequired and ready, and skips -32078 harnesses in accounts section", async () => {
    const doc = makeDoc("integration");
    const content = doc.createElement("div");
    const controller = new AbortController();

    const refreshDiagnostics = vi.fn(async () => undefined);
    const harnessAuth = vi.fn(
      async (_hostId: string, params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
        if (params.action === "loginStart") {
          return {
            harnessId: params.harnessId,
            mode: "single-slot",
            authenticated: true,
            activeAccountId: "a1",
            accounts: [{ id: "a1", label: "ok@example.com", authKind: "oauth", active: true }],
            methods: [{ id: "oauth", label: "OAuth", primitive: "browser-oauth" }],
          };
        }
        return {
          harnessId: params.harnessId,
          mode: "single-slot",
          authenticated: false,
          accounts: [],
          methods: [{ id: "oauth", label: "OAuth", primitive: "browser-oauth" }],
        };
      },
    );

    const page = createConnectionsSettingsPage(rendererSettingsMessages("zh-CN"), () => ({
      snapshot: () => ({
        adapter: { state: "ready", reason: "ready", modelUpdates: 0, hook: "request-bridge" },
        hosts: [
          {
            hostId: "local",
            active: true,
            agents: [
              {
                agent: "claude-code",
                availability: "error",
                error: {
                  code: "authenticationRequired",
                  message: "Please sign in",
                  retryable: false,
                },
              },
            ],
          },
        ],
      }),
      refresh: refreshDiagnostics,
      harnessAuth,
      subscribe: () => () => undefined,
    }));

    const cleanup = page.mount({
      content,
      signal: controller.signal,
      runLatest: async (task, handlers) => {
        try {
          handlers.success(await task());
        } catch (error) {
          handlers.failure(error);
        }
      },
    });
    await flushMicrotasks();

    const authPanel = content.querySelector<HTMLElement>('[data-harness-auth-panel="claude-code"]');
    expect(authPanel).toBeTruthy();
    expect(authPanel?.hidden).toBe(false);

    // Accounts multi-harness section skips -32078 harnesses silently.
    const accountsRoot = doc.createElement("div");
    const accountsSection = mountHarnessAuthAccountsSection(
      accountsRoot,
      controller.signal,
      () => ({
        harnessAuth: async (params) => {
          if (params.harnessId === ("legacy" as HarnessId)) {
            throw Object.assign(new Error("Unsupported"), { code: -32078 });
          }
          return {
            harnessId: params.harnessId,
            mode: "coexistence",
            authenticated: true,
            accounts: [
              {
                id: "u1",
                label: "user@example.com",
                email: "user@example.com",
                authKind: "oauth",
                active: true,
              },
            ],
            methods: [{ id: "m1", label: "OAuth", primitive: "browser-oauth" }],
          };
        },
      }),
      harnessAuthChinese,
    );
    accountsRoot.append(accountsSection.section);
    accountsSection.setCandidates([
      { id: "legacy" as HarnessId, name: "Legacy" },
      { id: "pi" as HarnessId, name: "Pi" },
    ]);
    await accountsSection.refresh();
    await flushMicrotasks();

    expect(accountsSection.section.hidden).toBe(false);
    expect(accountsSection.supports("legacy")).toBe(false);
    expect(accountsSection.supports("pi")).toBe(true);
    expect(accountsSection.section.querySelector('[data-harness-auth-tab="legacy"]')).toBeNull();
    expect(accountsSection.section.querySelector('[data-harness-auth-tab="pi"]')).toBeTruthy();

    accountsSection.setHideEmails(true);
    expect(accountsSection.section.textContent).not.toContain("user@example.com");

    cleanup?.();
    controller.abort();
  });

  it("mountHarnessAuthPanel renders localized -32089 external conflict confirmation and retries with force: true", async () => {
    const root = document.createElement("div");
    document.body.append(root);
    const controller = new AbortController();
    const initialStatus: HarnessAuthStatus = {
      harnessId: "antigravity" as HarnessId,
      mode: "single-slot",
      authenticated: true,
      activeAccountId: "ag-1",
      accounts: [
        { id: "ag-1", label: "a@example.com", authKind: "oauth", active: true, switchable: true },
        { id: "ag-2", label: "b@example.com", authKind: "oauth", active: false, switchable: true },
      ],
      methods: [{ id: "agy-oauth", label: "Google OAuth", primitive: "browser-oauth" }],
    };
    const harnessAuth = vi.fn(async (params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "status") return initialStatus;
      if (params.action === "switchAccount" && !params.force) {
        throw Object.assign(new Error("External IDE writer active"), { code: -32089 });
      }
      return {
        ...initialStatus,
        activeAccountId: "ag-2",
        accounts: initialStatus.accounts.map((a) => ({ ...a, active: a.id === "ag-2" })),
      };
    });

    writeHarnessAuthCachedStatus(document, "local", "antigravity" as HarnessId, null, false);
    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      rendererSettingsMessages("zh-CN").harnessAuth,
      {
        harnessId: "antigravity" as HarnessId,
        harnessName: "Antigravity CLI",
      },
    );
    root.append(panel.element);
    await panel.refresh(true);
    await flushMicrotasks();

    const switchBtn = panel.element.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="switch"]',
    );
    expect(switchBtn).toBeTruthy();
    switchBtn!.click();
    await flushMicrotasks();

    const conflictBox = panel.element.querySelector<HTMLElement>(
      '[data-harness-auth-conflict="switchAccount"]',
    );
    expect(conflictBox?.textContent).toContain("检测到外部 Antigravity CLI 客户端正在活动");
    const forceBtn = conflictBox?.querySelector<HTMLButtonElement>(
      '[data-harness-auth-action="force-confirm"]',
    );
    expect(forceBtn?.textContent).toBe("仍要切换");
    forceBtn!.click();
    await flushMicrotasks();

    expect(harnessAuth).toHaveBeenCalledWith({
      harnessId: "antigravity",
      action: "switchAccount",
      accountId: "ag-2",
      force: true,
    });
    expect(panel.element.querySelector("[data-harness-auth-conflict]")).toBeNull();

    panel.dispose();
    controller.abort();
    root.remove();
  });

  it("mountHarnessAuthPanel clears pendingForceMutation on method tab switch, close add-account form, refresh, openAddAccountFlow, and dispose", async () => {
    const doc = makeDoc("conflict-clear-paths");
    const root = doc.createElement("div");
    doc.body.append(root);
    const controller = new AbortController();

    const baseStatus: HarnessAuthStatus = {
      harnessId: "kiro-cli" as HarnessId,
      mode: "single-slot",
      authenticated: true,
      activeAccountId: "slot-1",
      accounts: [
        { id: "slot-1", label: "Kiro 1", authKind: "device-code", active: true, switchable: false },
        { id: "slot-2", label: "Kiro 2", authKind: "device-code", active: false, switchable: true },
      ],
      methods: [
        {
          id: "kiro-api-key",
          label: "API Key",
          primitive: "secret-form",
          supportsAddSlot: true,
          fields: [{ id: "apiKey", label: "API Key", type: "secret", required: true }],
        },
        {
          id: "kiro-device",
          label: "Device Login",
          primitive: "device-code",
          supportsAddSlot: true,
        },
      ],
    };

    const harnessAuth = vi.fn(async (params: HarnessAuthParams): Promise<HarnessAuthStatus> => {
      if (params.action === "status") return baseStatus;
      if (!params.force) {
        throw Object.assign(new Error("External Kiro WAL active"), { code: -32089 });
      }
      return baseStatus;
    });

    const panel = mountHarnessAuthPanel(
      root,
      controller.signal,
      () => ({ harnessAuth }),
      rendererSettingsMessages("zh-CN").harnessAuth,
      { harnessId: "kiro-cli" as HarnessId, harnessName: "Kiro CLI" },
    );
    root.append(panel.element);
    await panel.refresh(true);
    await flushMicrotasks();

    const triggerSecretFormConflict = async (): Promise<void> => {
      const apiKeyInput = panel.element.querySelector<HTMLInputElement>(
        'input[data-harness-auth-field="apiKey"]',
      );
      expect(apiKeyInput).toBeTruthy();
      apiKeyInput!.value = "ksk_super_secret_should_be_cleared";
      const form = panel.element.querySelector<HTMLFormElement>(
        'form[data-harness-auth-method="kiro-api-key"]',
      )!;
      form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      await flushMicrotasks();
      expect(panel.element.querySelector('[data-harness-auth-conflict="loginStart"]')).toBeTruthy();
    };

    // 1. Open add-account form -> trigger secret-form conflict -> switching method tab clears it.
    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="add-account"]')!
      .click();
    await triggerSecretFormConflict();
    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-method-tab="kiro-device"]')!
      .click();
    expect(panel.element.querySelector("[data-harness-auth-conflict]")).toBeNull();

    // 2. Switch back to secret-form -> trigger conflict -> closing add-account form clears it.
    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-method-tab="kiro-api-key"]')!
      .click();
    await triggerSecretFormConflict();
    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="close-add-account"]')!
      .click();
    expect(panel.element.querySelector("[data-harness-auth-conflict]")).toBeNull();

    // 3. Trigger switch conflict -> opening add-account flow clears it.
    panel.element.querySelector<HTMLButtonElement>('[data-harness-auth-action="switch"]')!.click();
    await flushMicrotasks();
    expect(
      panel.element.querySelector('[data-harness-auth-conflict="switchAccount"]'),
    ).toBeTruthy();
    panel.element
      .querySelector<HTMLButtonElement>('[data-harness-auth-action="add-account"]')!
      .click();
    expect(panel.element.querySelector("[data-harness-auth-conflict]")).toBeNull();

    // 4. Trigger conflict inside add-account form -> refresh() clears it even when status is unchanged.
    await triggerSecretFormConflict();
    await panel.refresh(true);
    await flushMicrotasks();
    expect(panel.element.querySelector("[data-harness-auth-conflict]")).toBeNull();

    // 5. Trigger conflict -> dispose() clears pendingForceMutation cleanly.
    await triggerSecretFormConflict();
    panel.dispose();
    panel.render();
    expect(panel.element.querySelector("[data-harness-auth-conflict]")).toBeNull();

    controller.abort();
    root.remove();
  });

  it("localizes auth method, field, option, and active login instructions across zh-CN and en with backward-compatible fallback", async () => {
    const localizedStatus: HarnessAuthStatus = {
      harnessId: "kimi-code" as HarnessId,
      mode: "single-slot",
      authenticated: false,
      accounts: [],
      methods: [
        {
          id: "api-key",
          label: "API Key",
          description: "Authenticate with a token",
          primitive: "secret-form",
          localizations: {
            "zh-CN": { label: "API 密钥", description: "使用令牌完成认证" },
          },
          fields: [
            {
              id: "region",
              label: "Region",
              type: "select",
              defaultValue: "cn",
              localizations: { "zh-CN": { label: "服务区域" } },
              options: [
                {
                  value: "cn",
                  label: "China Mainland",
                  description: "Domestic endpoint",
                  localizations: {
                    "zh-CN": { label: "中国大陆", description: "国内接入点" },
                  },
                },
                {
                  value: "global",
                  label: "Global",
                },
              ],
            },
            {
              id: "token",
              label: "Access Token",
              type: "secret",
              placeholder: "Paste token",
              helpUrl: "https://example.com/keys",
              required: true,
              localizations: { "zh-CN": { label: "访问令牌" } },
              placeholderLocalizations: {
                en: "Paste token",
                "zh-CN": "请粘贴访问令牌",
              },
            },
          ],
        },
        {
          id: "device",
          label: "Device Login",
          description: "Sign in on another device",
          primitive: "device-code",
          localizations: {
            "zh-CN": { label: "设备码登录", description: "在另一台设备完成授权" },
          },
        },
      ],
    };

    const mountWithLocale = async (
      status: HarnessAuthStatus,
      messages: typeof harnessAuthChinese | typeof harnessAuthEnglish,
    ) => {
      const doc = makeDoc(`auth-i18n-${messages.locale}`);
      const root = doc.createElement("div");
      const controller = new AbortController();
      const panel = mountHarnessAuthPanel(
        root,
        controller.signal,
        () => ({ harnessAuth: async () => status }),
        messages,
        { harnessId: status.harnessId },
      );
      root.append(panel.element);
      await panel.refresh();
      return { panel, controller };
    };

    const zh = await mountWithLocale(localizedStatus, harnessAuthChinese);
    expect(
      zh.panel.element.querySelector('[data-harness-auth-method-tab="api-key"]')?.textContent,
    ).toBe("API 密钥");
    expect(
      zh.panel.element.querySelector('[data-harness-auth-method-tab="device"]')?.textContent,
    ).toBe("设备码登录");
    expect(zh.panel.element.textContent).toContain("使用令牌完成认证");
    expect(
      [...zh.panel.element.querySelectorAll("label")].map((label) => label.textContent),
    ).toEqual(["服务区域", "访问令牌"]);
    expect(
      zh.panel.element
        .querySelector('a[href="https://example.com/keys"]')
        ?.getAttribute("aria-label"),
    ).toBe("访问令牌");
    expect(
      zh.panel.element.querySelector<HTMLInputElement>('input[data-harness-auth-field="token"]')
        ?.placeholder,
    ).toBe("请粘贴访问令牌");
    const zhOptions = [
      ...zh.panel.element.querySelectorAll("select option"),
    ] as HTMLOptionElement[];
    expect(zhOptions.map((option) => option.textContent)).toEqual(["中国大陆", "Global"]);
    expect(zhOptions[0]?.title).toBe("国内接入点");

    // Required-field error uses localized field label.
    zh.panel.element
      .querySelector<HTMLFormElement>("form[data-harness-auth-method]")
      ?.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(zh.panel.element.querySelector('[role="alert"]')?.textContent).toContain("访问令牌");
    zh.controller.abort();

    const en = await mountWithLocale(localizedStatus, harnessAuthEnglish);
    expect(
      en.panel.element.querySelector('[data-harness-auth-method-tab="api-key"]')?.textContent,
    ).toBe("API Key");
    expect(en.panel.element.textContent).toContain("Authenticate with a token");
    expect(
      en.panel.element.querySelector<HTMLInputElement>('input[data-harness-auth-field="token"]')
        ?.placeholder,
    ).toBe("Paste token");
    const enOptions = [
      ...en.panel.element.querySelectorAll("select option"),
    ] as HTMLOptionElement[];
    expect(enOptions[0]?.textContent).toBe("China Mainland");
    expect(enOptions[0]?.title).toBe("Domestic endpoint");
    en.controller.abort();

    // Single-method button + activeLogin instructionsLocalizations switch cleanly across locales.
    const singleMethodStatus: HarnessAuthStatus = {
      harnessId: "grok" as HarnessId,
      mode: "single-slot",
      authenticated: false,
      accounts: [],
      methods: [
        {
          id: "device",
          label: "Continue with Device Code",
          primitive: "device-code",
          localizations: { "zh-CN": { label: "使用设备码继续" } },
        },
      ],
    };
    const singleZh = await mountWithLocale(singleMethodStatus, harnessAuthChinese);
    expect(
      singleZh.panel.element.querySelector('[data-harness-auth-action="start-login"]')?.textContent,
    ).toBe("使用设备码继续");
    singleZh.controller.abort();

    const waitingStatus: HarnessAuthStatus = {
      ...singleMethodStatus,
      activeLogin: {
        loginId: "login-wait-1",
        methodId: "device",
        primitive: "device-code",
        state: "waiting",
        userCode: "CODE-1234",
        instructions: "Enter the code on the verification page.",
        instructionsLocalizations: {
          en: "Enter the code on the verification page.",
          "zh-CN": "请在验证页面输入下方验证码。",
        },
      },
    };
    const waitZh = await mountWithLocale(waitingStatus, harnessAuthChinese);
    expect(waitZh.panel.element.textContent).toContain("请在验证页面输入下方验证码。");
    waitZh.controller.abort();

    const waitEn = await mountWithLocale(waitingStatus, harnessAuthEnglish);
    expect(waitEn.panel.element.textContent).toContain("Enter the code on the verification page.");
    waitEn.controller.abort();

    // External-app handoff button falls back to localized method label when externalAppName is omitted.
    const handoffStatus: HarnessAuthStatus = {
      harnessId: "workbuddy" as HarnessId,
      mode: "external-app",
      authenticated: false,
      accounts: [],
      methods: [
        {
          id: "handoff",
          label: "Open Official Client",
          primitive: "external-app-handoff",
          localizations: { "zh-CN": { label: "打开官方客户端" } },
        },
      ],
    };
    const handoffZh = await mountWithLocale(handoffStatus, harnessAuthChinese);
    expect(
      handoffZh.panel.element.querySelector('[data-harness-auth-action="open-external-app"]')
        ?.textContent,
    ).toContain("打开官方客户端");
    handoffZh.controller.abort();

    // Legacy plugins without localizations stay 100% backward compatible.
    const legacyStatus: HarnessAuthStatus = {
      harnessId: "pi" as HarnessId,
      mode: "single-slot",
      authenticated: false,
      accounts: [],
      methods: [
        {
          id: "legacy",
          label: "Legacy Token",
          description: "Legacy description",
          primitive: "secret-form",
          fields: [
            {
              id: "key",
              label: "Legacy Key",
              type: "secret",
              placeholder: "sk-legacy",
            },
          ],
        },
      ],
    };
    const legacyZh = await mountWithLocale(legacyStatus, harnessAuthChinese);
    expect(legacyZh.panel.element.textContent).toContain("Legacy description");
    expect(legacyZh.panel.element.querySelector("label")?.textContent).toBe("Legacy Key");
    expect(
      legacyZh.panel.element.querySelector<HTMLInputElement>('input[data-harness-auth-field="key"]')
        ?.placeholder,
    ).toBe("sk-legacy");
    legacyZh.controller.abort();
  });
});
