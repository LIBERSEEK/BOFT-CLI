// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  findVerticalScrollContainer,
  preserveAccountListScroll,
} from "../../src/settings/accounts-scroll-anchor.js";

function makeRect(top: number, height: number): DOMRect {
  return {
    x: 0,
    y: top,
    top,
    left: 0,
    width: 600,
    height,
    right: 600,
    bottom: top + height,
    toJSON() {
      return {};
    },
  } as DOMRect;
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("accounts page scroll anchor preservation", () => {
  it("locates an outer scroll container across ShadowRoot boundaries", () => {
    const outer = document.createElement("div");
    outer.style.overflowY = "auto";
    Object.defineProperty(outer, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(outer, "scrollHeight", { configurable: true, value: 1200 });

    const host = document.createElement("div");
    outer.append(host);
    document.body.append(outer);

    const shadow = host.attachShadow({ mode: "open" });
    const settingsPage = document.createElement("div");
    settingsPage.style.overflowY = "visible";
    const list = document.createElement("div");
    settingsPage.append(list);
    shadow.append(settingsPage);

    expect(findVerticalScrollContainer(list)).toBe(outer);
  });

  it("matches an anchored row across telemetry-to-auth key transitions via fallback key", () => {
    const container = document.createElement("div");
    container.style.overflowY = "auto";
    const list = document.createElement("div");
    const body = document.createElement("div");
    list.append(body);
    container.append(list);
    document.body.append(container);

    Object.defineProperty(container, "clientHeight", { configurable: true, value: 300 });
    Object.defineProperty(container, "scrollHeight", { configurable: true, value: 900 });
    container.getBoundingClientRect = () => makeRect(0, 300);
    container.scrollTop = 260;

    const initialRow = document.createElement("article");
    initialRow.dataset.accountScrollKey = "harness:claude-code:row:alice@example.com";
    initialRow.getBoundingClientRect = () => makeRect(24, 100);
    body.append(initialRow);

    const restore = preserveAccountListScroll(list, body);

    // Replace body with a new upper row + the same account now carrying a slot ID primary key.
    const insertedAbove = document.createElement("article");
    insertedAbove.dataset.accountScrollKey = "codex:account:acct-1";
    insertedAbove.getBoundingClientRect = () => makeRect(24, 150);

    const upgradedRow = document.createElement("article");
    upgradedRow.dataset.accountScrollKey = "harness:claude-code:slot:slot-1";
    upgradedRow.dataset.accountScrollFallbackKey = "harness:claude-code:row:alice@example.com";
    upgradedRow.getBoundingClientRect = () => makeRect(174, 100);

    body.replaceChildren(insertedAbove, upgradedRow);
    restore();

    expect(container.scrollTop).toBe(410);
  });

  it("does not push scrollTop down when the user is at the top of the page", () => {
    const container = document.createElement("div");
    container.style.overflowY = "auto";
    const list = document.createElement("div");
    const body = document.createElement("div");
    list.append(body);
    container.append(list);
    document.body.append(container);

    Object.defineProperty(container, "clientHeight", { configurable: true, value: 300 });
    Object.defineProperty(container, "scrollHeight", { configurable: true, value: 900 });
    container.getBoundingClientRect = () => makeRect(0, 300);
    container.scrollTop = 0;

    const row = document.createElement("article");
    row.dataset.accountScrollKey = "harness:pi:row:pi@example.com";
    row.getBoundingClientRect = () => makeRect(80, 100);
    body.append(row);

    const restore = preserveAccountListScroll(list, body);

    const nextRow = document.createElement("article");
    nextRow.dataset.accountScrollKey = "harness:pi:row:pi@example.com";
    nextRow.getBoundingClientRect = () => makeRect(260, 100);
    body.replaceChildren(nextRow);
    restore();

    expect(container.scrollTop).toBe(0);
  });

  it("clamps to preserved scrollTop instead of resetting to 0 when the anchored row disappears", () => {
    const container = document.createElement("div");
    container.style.overflowY = "auto";
    const list = document.createElement("div");
    const body = document.createElement("div");
    list.append(body);
    container.append(list);
    document.body.append(container);

    Object.defineProperty(container, "clientHeight", { configurable: true, value: 300 });
    Object.defineProperty(container, "scrollHeight", { configurable: true, value: 800 });
    container.getBoundingClientRect = () => makeRect(0, 300);
    container.scrollTop = 420;

    const removedRow = document.createElement("article");
    removedRow.dataset.accountScrollKey = "harness:removed:row:gone@example.com";
    removedRow.getBoundingClientRect = () => makeRect(16, 100);
    body.append(removedRow);

    const restore = preserveAccountListScroll(list, body);

    // Simulate browser clamping scrollTop to 0 and list shrinking slightly (maxScrollTop = 380).
    Object.defineProperty(container, "scrollHeight", { configurable: true, value: 680 });
    container.scrollTop = 0;

    const remainingRow = document.createElement("article");
    remainingRow.dataset.accountScrollKey = "harness:other:row:keep@example.com";
    remainingRow.getBoundingClientRect = () => makeRect(16, 100);
    body.replaceChildren(remainingRow);
    restore();

    expect(container.scrollTop).toBe(380);
  });
});
