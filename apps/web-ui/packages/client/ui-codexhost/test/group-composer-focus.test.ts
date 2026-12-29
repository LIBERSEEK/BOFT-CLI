// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GroupRoom } from "@codexhost/shared-contracts";
import { GroupComposerDraftStore } from "../src/client/groups/composer-drafts.ts";
import { createMemberOrder } from "../src/client/groups/group-members.ts";
import {
  GroupComposer,
  type GroupComposerSendPayload,
} from "../src/client/groups/GroupComposer.tsx";
import groupsEn from "../src/client/groups/locales/en.json";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (reason?: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function requireItem<T>(value: T | null | undefined, label: string): T {
  if (value === null || value === undefined) {
    throw new Error(`Expected ${label} to be present`);
  }
  return value;
}

function makeRoom(roomId: string): GroupRoom {
  return {
    roomId,
    title: `Room ${roomId}`,
    unmentionedPolicy: "none",
    rosterVersion: 1,
    lastSeq: 1,
    humanEpoch: 1,
    memoryVersion: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    members: [
      {
        memberId: "m-alice",
        threadId: `thread-alice-${roomId}`,
        handle: "alice",
        displayName: "Alice",
        harnessId: "codex",
        status: "active",
        joinedAtSeq: 0,
        lastDeliveredSeq: 0,
        lastRosterVersion: 1,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  };
}

function createTranslator() {
  const dict = groupsEn as unknown as Record<string, string>;
  return ((key: string, params?: Record<string, string>) => {
    let text = dict[key] ?? key;
    if (params) {
      for (const [paramKey, paramValue] of Object.entries(params)) {
        text = text.replaceAll(`{${paramKey}}`, paramValue);
      }
    }
    return text;
  }) as unknown as Parameters<typeof GroupComposer>[0]["t"];
}

function dispatchKeyDown(
  target: HTMLElement,
  init: KeyboardEventInit & { readonly key: string },
): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function dispatchTextPaste(target: HTMLElement, text: string): ClipboardEvent {
  const event = new Event("paste", { bubbles: true, cancelable: true }) as ClipboardEvent;
  Object.defineProperty(event, "clipboardData", {
    value: {
      items: [],
      getData: (type: string) => (type === "text/plain" ? text : ""),
    },
  });
  target.dispatchEvent(event);
  return event;
}

function selectAllInEditor(input: HTMLElement): void {
  const isMac = /Mac|iP(hone|[oa]d)/u.test(navigator.platform);
  dispatchKeyDown(input, { key: "a", metaKey: isMac, ctrlKey: !isMac });
}

function setComposerText(input: HTMLElement, value: string): void {
  selectAllInEditor(input);
  if (value === "") {
    dispatchKeyDown(input, { key: "Backspace" });
    return;
  }
  dispatchTextPaste(input, value);
}

function readComposerText(input: HTMLElement): string {
  return input.textContent ?? "";
}

/** Simulate browser focus fixup when a focused button becomes disabled and focus drops to body. */
function dropDisabledButtonFocusToBody(button: HTMLButtonElement): void {
  if (document.activeElement !== button) return;
  document.body.tabIndex = -1;
  document.body.focus();
  document.body.removeAttribute("tabindex");
}

function mockMatchMedia(matchesPredicate: (query: string) => boolean): void {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: matchesPredicate(query),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    })),
  });
}

class FakeResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

describe("GroupComposer focus preservation", () => {
  const originalMatchMedia = window.matchMedia;
  const originalResizeObserver = globalThis.ResizeObserver;
  const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
  const originalRangeGetClientRects = Range.prototype.getClientRects;
  const originalRangeGetBoundingClientRect = Range.prototype.getBoundingClientRect;
  const originalElementFromPoint = document.elementFromPoint;
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    HTMLElement.prototype.scrollIntoView = vi.fn();
    document.elementFromPoint = () => null;
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () =>
      ({
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      writable: true,
      value: FakeResizeObserver,
    });
    mockMatchMedia(() => false);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      writable: true,
      value: originalResizeObserver,
    });
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    document.elementFromPoint = originalElementFromPoint;
    Range.prototype.getClientRects = originalRangeGetClientRects;
    Range.prototype.getBoundingClientRect = originalRangeGetBoundingClientRect;
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  async function renderComposer(options: {
    readonly room: GroupRoom;
    readonly draftStore: GroupComposerDraftStore;
    readonly onSend: (payload: GroupComposerSendPayload) => Promise<void>;
    readonly useRoomKey?: boolean;
  }): Promise<void> {
    const t = createTranslator();
    await act(async () => {
      root.render(
        createElement(GroupComposer, {
          ...(options.useRoomKey === false ? {} : { key: options.room.roomId }),
          room: options.room,
          memberOrder: createMemberOrder(options.room.roomId),
          draftStore: options.draftStore,
          onClearReply: () => options.draftStore.setReplyTarget(options.room.roomId, null),
          onSend: options.onSend,
          onChangePolicy: async () => {},
          t,
        }),
      );
    });
  }

  function getComposerInput(scope: ParentNode = container): HTMLElement {
    return requireItem(
      scope.querySelector<HTMLElement>("[data-group-composer-input]"),
      "composer input",
    );
  }

  function getSendButton(scope: ParentNode = container): HTMLButtonElement {
    return requireItem(
      scope.querySelector<HTMLButtonElement>('[data-group-composer-action="send"]'),
      "send button",
    );
  }

  it("keeps input focus across Enter send so consecutive messages can be typed immediately", async () => {
    const room = makeRoom("room-enter");
    const draftStore = new GroupComposerDraftStore({ persist: false });
    const flights: Array<Deferred<void>> = [];
    const sent: string[] = [];
    const onSend = vi.fn(async (payload: GroupComposerSendPayload) => {
      sent.push(payload.content);
      const next = deferred<void>();
      flights.push(next);
      return next.promise;
    });

    await renderComposer({ room, draftStore, onSend });
    const input = getComposerInput();
    await act(async () => {
      input.focus();
    });
    expect(document.activeElement).toBe(input);

    await act(async () => {
      setComposerText(input, "First line");
    });

    await act(async () => {
      const ev = dispatchKeyDown(input, { key: "Enter" });
      expect(ev.defaultPrevented).toBe(true);
    });

    expect(onSend).toHaveBeenCalledTimes(1);
    expect(input.getAttribute("contenteditable")).toBe("false");
    expect(input.getAttribute("aria-readonly")).toBe("true");
    expect(input.getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(input);

    await act(async () => {
      requireItem(flights[0], "first send flight").resolve();
      await Promise.resolve();
    });

    expect(readComposerText(input)).toBe("");
    expect(input.getAttribute("contenteditable")).toBe("true");
    expect(input.getAttribute("aria-readonly")).toBeNull();
    expect(input.getAttribute("aria-disabled")).toBeNull();
    expect(document.activeElement).toBe(input);

    await act(async () => {
      setComposerText(input, "Second line");
    });
    await act(async () => {
      dispatchKeyDown(input, { key: "Enter" });
    });

    expect(sent).toEqual(["First line", "Second line"]);
    await act(async () => {
      requireItem(flights[1], "second send flight").resolve();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(input);
    draftStore.dispose();
  });

  it("preserves focus on desktop send-button mousedown, lets IME composition commit on click, and restores button-focused sends", async () => {
    const room = makeRoom("room-button");
    const draftStore = new GroupComposerDraftStore({ persist: false });
    const flights: Array<Deferred<void>> = [];
    const onSend = vi.fn(async () => {
      const next = deferred<void>();
      flights.push(next);
      return next.promise;
    });

    await renderComposer({ room, draftStore, onSend });
    const input = getComposerInput();
    const sendBtn = getSendButton();

    // 1. Desktop mouse press while input is focused prevents focus from leaving the input.
    await act(async () => {
      input.focus();
      setComposerText(input, "Click with mousedown");
    });
    const mouseDown = new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 });
    sendBtn.dispatchEvent(mouseDown);
    expect(mouseDown.defaultPrevented).toBe(true);
    await act(async () => {
      sendBtn.click();
    });
    expect(document.activeElement).toBe(input);
    await act(async () => {
      requireItem(flights[0], "first button flight").resolve();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(input);

    // 2. While IME composition is active, send-button mousedown must NOT preventDefault so the
    // browser/IME can blur and commit the composition before click; settling still restores focus.
    await act(async () => {
      input.focus();
      input.dispatchEvent(new Event("compositionstart", { bubbles: true }));
      setComposerText(input, "nihao");
    });
    const imeMouseDown = new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
      button: 0,
    });
    sendBtn.dispatchEvent(imeMouseDown);
    expect(imeMouseDown.defaultPrevented).toBe(false);
    await act(async () => {
      setComposerText(input, "你好");
      input.dispatchEvent(new Event("compositionend", { bubbles: true }));
      sendBtn.focus();
      sendBtn.click();
      dropDisabledButtonFocusToBody(sendBtn);
    });
    await act(async () => {
      requireItem(flights[1], "IME button flight").resolve();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(input);

    // 3. Button-focused activation (e.g. keyboard Enter/Space) drops focus to body when the send
    // button disables; settling restores focus back to the input.
    await act(async () => {
      setComposerText(input, "Click from focused button");
    });
    await act(async () => {
      sendBtn.focus();
    });
    expect(document.activeElement).toBe(sendBtn);
    await act(async () => {
      sendBtn.click();
    });
    expect(sendBtn.disabled).toBe(true);
    await act(async () => {
      dropDisabledButtonFocusToBody(sendBtn);
    });
    expect(document.activeElement).toBe(document.body);

    await act(async () => {
      requireItem(flights[2], "button-focused flight").resolve();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(input);

    // 4. Even if focus stays on the send button while resolving (e.g. synchronous queue send),
    // settling still returns focus to the input.
    await act(async () => {
      setComposerText(input, "Click before disabled fixup");
    });
    await act(async () => {
      sendBtn.focus();
      sendBtn.click();
    });
    await act(async () => {
      requireItem(flights[3], "sync button flight").resolve();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(input);
    draftStore.dispose();
  });

  it("blocks edits, paste, mention backspace deletion, and duplicate sends while sending", async () => {
    const room = makeRoom("room-lock");
    const draftStore = new GroupComposerDraftStore({ persist: false });
    const flight = deferred<void>();
    const onSend = vi.fn(async () => flight.promise);

    await renderComposer({ room, draftStore, onSend });
    const input = getComposerInput();
    const quickAlice = requireItem(
      container.querySelector<HTMLButtonElement>('[data-group-quick-member="m-alice"]'),
      "quick member button",
    );

    await act(async () => {
      quickAlice.click();
    });
    expect(readComposerText(input)).toBe("@Alice ");
    await act(async () => {
      input.focus();
    });

    await act(async () => {
      dispatchKeyDown(input, { key: "Enter" });
    });
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(input.getAttribute("contenteditable")).toBe("false");
    expect(input.getAttribute("aria-readonly")).toBe("true");

    // Duplicate Enter and Ctrl+Enter must be prevented and ignored, while Tab remains free to move focus.
    await act(async () => {
      const enterEv = dispatchKeyDown(input, { key: "Enter" });
      const ctrlEnterEv = dispatchKeyDown(input, { key: "Enter", ctrlKey: true });
      const tabEv = dispatchKeyDown(input, { key: "Tab" });
      expect(enterEv.defaultPrevented).toBe(true);
      expect(ctrlEnterEv.defaultPrevented).toBe(true);
      expect(tabEv.defaultPrevented).toBe(false);
    });
    expect(onSend).toHaveBeenCalledTimes(1);

    // Synthetic text paste while sending must not mutate the draft.
    await act(async () => {
      const textPaste = dispatchTextPaste(input, "@Alice tampered");
      expect(textPaste.defaultPrevented).toBe(true);
    });
    expect(draftStore.getSnapshot(room.roomId).draft.text).toBe("@Alice ");

    // Backspace while sending must be prevented and must not delete the mention span.
    await act(async () => {
      const bsEv = dispatchKeyDown(input, { key: "Backspace" });
      expect(bsEv.defaultPrevented).toBe(true);
    });
    expect(draftStore.getSnapshot(room.roomId).draft.text).toBe("@Alice ");
    expect(draftStore.getSnapshot(room.roomId).draft.spans).toHaveLength(1);

    // File paste while sending must be prevented and must not enqueue files.
    const pasteEv = new Event("paste", { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(pasteEv, "clipboardData", {
      value: {
        items: [
          {
            kind: "file",
            getAsFile: () => new File(["img"], "blocked.png", { type: "image/png" }),
          },
        ],
      },
    });
    await act(async () => {
      input.dispatchEvent(pasteEv);
    });
    expect(pasteEv.defaultPrevented).toBe(true);
    expect(draftStore.getSnapshot(room.roomId).attachments).toEqual([]);

    // Clicking the input while sending must not open the @mention popover.
    await act(async () => {
      input.click();
    });
    expect(container.querySelector('[role="listbox"]')).toBeNull();

    // A late compositionend while sending must not mutate the draft either.
    await act(async () => {
      input.dispatchEvent(new Event("compositionstart", { bubbles: true }));
      const paragraph = input.querySelector("p");
      if (paragraph) paragraph.textContent = "@Alice composed";
      input.dispatchEvent(new Event("compositionend", { bubbles: true }));
    });
    expect(draftStore.getSnapshot(room.roomId).draft.text).toBe("@Alice ");

    await act(async () => {
      flight.resolve();
      await Promise.resolve();
    });
    expect(readComposerText(input)).toBe("");
    draftStore.dispose();
  });

  it("does not steal focus when the user focuses another control, blurs outside, or switches rooms mid-send", async () => {
    const roomA = makeRoom("room-a");
    const roomB = makeRoom("room-b");
    const draftStore = new GroupComposerDraftStore({ persist: false });
    const flights: Array<Deferred<void>> = [];
    const onSend = vi.fn(async () => {
      const next = deferred<void>();
      flights.push(next);
      return next.promise;
    });

    const externalInput = document.createElement("input");
    const externalSurface = document.createElement("div");
    document.body.appendChild(externalInput);
    document.body.appendChild(externalSurface);

    await renderComposer({ room: roomA, draftStore, onSend, useRoomKey: false });
    const input = getComposerInput();
    const sendBtn = getSendButton();

    // 1. User clicks Send, then focuses an external input while the request is in flight.
    await act(async () => {
      setComposerText(input, "Move to external input");
    });
    await act(async () => {
      sendBtn.focus();
      sendBtn.click();
    });
    await act(async () => {
      externalInput.focus();
    });
    expect(document.activeElement).toBe(externalInput);
    await act(async () => {
      requireItem(flights[0], "external focus flight").resolve();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(externalInput);

    // 1b. Moving focus to an external control and blurring to body mid-send also stays dismissed.
    await act(async () => {
      setComposerText(input, "External then blur");
    });
    await act(async () => {
      sendBtn.focus();
      sendBtn.click();
    });
    await act(async () => {
      externalInput.focus();
      externalInput.blur();
    });
    expect(document.activeElement).toBe(document.body);
    await act(async () => {
      requireItem(flights[1], "external blur flight").resolve();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(document.body);

    // 2. User presses Enter, then clicks outside to deliberately dismiss focus mid-send.
    await act(async () => {
      setComposerText(input, "Dismiss focus mid-send");
    });
    await act(async () => {
      input.focus();
      dispatchKeyDown(input, { key: "Enter" });
    });
    await act(async () => {
      externalSurface.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
      );
      input.blur();
    });
    expect(document.activeElement).toBe(document.body);
    await act(async () => {
      requireItem(flights[2], "outside click flight").resolve();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(document.body);

    // 3. User starts sending in room A, then switches to room B (with a multi-line draft) without
    // a React key: room A settling must not steal focus, and room B's multi-line draft renders.
    draftStore.updateDraft(roomB.roomId, { text: "Line 1\nLine 2\nLine 3", spans: [] });
    await act(async () => {
      setComposerText(input, "Switch room mid-send");
    });
    await act(async () => {
      sendBtn.focus();
      sendBtn.click();
      dropDisabledButtonFocusToBody(sendBtn);
    });
    await renderComposer({ room: roomB, draftStore, onSend, useRoomKey: false });
    expect(document.activeElement).toBe(document.body);
    expect(Array.from(input.querySelectorAll("p")).map((node) => node.textContent)).toEqual([
      "Line 1",
      "Line 2",
      "Line 3",
    ]);

    await act(async () => {
      requireItem(flights[3], "room switch flight").resolve();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(document.body);

    // 4. If an external input already holds focus when click() runs without moving focus into
    // the composer, settling must not steal focus away from that external input.
    await act(async () => {
      setComposerText(input, "Send while external input focused");
    });
    await act(async () => {
      externalInput.focus();
      sendBtn.click();
    });
    await act(async () => {
      requireItem(flights[4], "external already focused flight").resolve();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(externalInput);
    draftStore.dispose();
  });

  it("keeps draft text and restores input focus when sending fails so the user can edit and retry", async () => {
    const room = makeRoom("room-fail");
    const draftStore = new GroupComposerDraftStore({ persist: false });
    const flights: Array<Deferred<void>> = [];
    const sent: string[] = [];
    const onSend = vi.fn(async (payload: GroupComposerSendPayload) => {
      sent.push(payload.content);
      const next = deferred<void>();
      flights.push(next);
      return next.promise;
    });

    await renderComposer({ room, draftStore, onSend });
    const input = getComposerInput();
    const sendBtn = getSendButton();

    await act(async () => {
      setComposerText(input, "Retry me");
    });
    await act(async () => {
      sendBtn.focus();
      sendBtn.click();
      dropDisabledButtonFocusToBody(sendBtn);
    });

    await act(async () => {
      requireItem(flights[0], "failed send flight").reject(new Error("boom"));
      await Promise.resolve();
    });

    expect(readComposerText(input)).toBe("Retry me");
    expect(input.getAttribute("contenteditable")).toBe("true");
    expect(document.activeElement).toBe(input);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("boom");

    await act(async () => {
      setComposerText(input, "Retry me updated");
    });
    await act(async () => {
      dispatchKeyDown(input, { key: "Enter" });
    });
    await act(async () => {
      requireItem(flights[1], "retried send flight").resolve();
      await Promise.resolve();
    });
    expect(sent).toEqual(["Retry me", "Retry me updated"]);
    expect(readComposerText(input)).toBe("");
    expect(document.activeElement).toBe(input);
    draftStore.dispose();
  });

  it("does not focus the input on send-button clicks for coarse-pointer touch devices", async () => {
    mockMatchMedia((query) => query.includes("pointer: coarse"));
    const room = makeRoom("room-touch");
    const draftStore = new GroupComposerDraftStore({ persist: false });
    const flight = deferred<void>();
    const onSend = vi.fn(async () => flight.promise);

    await renderComposer({ room, draftStore, onSend });
    const input = getComposerInput();
    const sendBtn = getSendButton();

    await act(async () => {
      input.focus();
      setComposerText(input, "Tap send on phone");
    });
    const mouseDown = new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 });
    sendBtn.dispatchEvent(mouseDown);
    expect(mouseDown.defaultPrevented).toBe(false);

    await act(async () => {
      sendBtn.focus();
      sendBtn.click();
      dropDisabledButtonFocusToBody(sendBtn);
    });

    await act(async () => {
      flight.resolve();
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(document.body);
    draftStore.dispose();
  });

  it("preserves and restores focus when mounted inside an open ShadowRoot (Codex Desktop surface)", async () => {
    const room = makeRoom("room-shadow");
    const draftStore = new GroupComposerDraftStore({ persist: false });
    const flights: Array<Deferred<void>> = [];
    const onSend = vi.fn(async () => {
      const next = deferred<void>();
      flights.push(next);
      return next.promise;
    });

    const host = document.createElement("div");
    const lightExternalInput = document.createElement("input");
    document.body.appendChild(host);
    document.body.appendChild(lightExternalInput);

    const shadowRoot = host.attachShadow({ mode: "open" });
    Object.defineProperty(shadowRoot, "getSelection", {
      configurable: true,
      value: () => document.getSelection(),
    });
    Object.defineProperty(shadowRoot, "elementFromPoint", {
      configurable: true,
      value: () => null,
    });
    const originalExecCommand = document.execCommand;
    document.execCommand = () => false;
    const mount = document.createElement("div");
    const shadowExternalSurface = document.createElement("div");
    shadowRoot.append(mount, shadowExternalSurface);
    const shadowReactRoot = createRoot(mount);
    const t = createTranslator();

    try {
      await act(async () => {
        shadowReactRoot.render(
          createElement(GroupComposer, {
            key: room.roomId,
            room,
            memberOrder: createMemberOrder(room.roomId),
            draftStore,
            onClearReply: () => draftStore.setReplyTarget(room.roomId, null),
            onSend,
            onChangePolicy: async () => {},
            t,
          }),
        );
      });

      const input = getComposerInput(shadowRoot);
      const sendBtn = getSendButton(shadowRoot);

      // 1. Desktop mousedown while shadow input is focused must pierce Shadow DOM and preventDefault.
      await act(async () => {
        input.focus();
        setComposerText(input, "Shadow mousedown");
      });
      expect(document.activeElement).toBe(host);
      expect(shadowRoot.activeElement).toBe(input);

      const mouseDown = new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
        composed: true,
        button: 0,
      });
      sendBtn.dispatchEvent(mouseDown);
      expect(mouseDown.defaultPrevented).toBe(true);

      await act(async () => {
        sendBtn.click();
      });
      // Clicking inside the shadow composer mid-send must not be mistaken for an external click.
      await act(async () => {
        input.dispatchEvent(
          new MouseEvent("mousedown", { bubbles: true, cancelable: true, composed: true }),
        );
      });
      await act(async () => {
        requireItem(flights[0], "shadow mousedown flight").resolve();
        await Promise.resolve();
      });
      expect(shadowRoot.activeElement).toBe(input);

      // 2. Button-focused activation inside open ShadowRoot restores focus back to shadow input
      // after disabled-button focus fixup drops activeElement to document.body.
      await act(async () => {
        setComposerText(input, "Shadow button send");
      });
      await act(async () => {
        sendBtn.focus();
      });
      expect(document.activeElement).toBe(host);
      expect(shadowRoot.activeElement).toBe(sendBtn);

      await act(async () => {
        sendBtn.click();
      });
      expect(sendBtn.disabled).toBe(true);
      await act(async () => {
        document.body.tabIndex = -1;
        document.body.focus();
        document.body.removeAttribute("tabindex");
      });
      expect(document.activeElement).toBe(document.body);
      expect(shadowRoot.activeElement).toBeNull();

      await act(async () => {
        requireItem(flights[1], "shadow button flight").resolve();
        await Promise.resolve();
      });
      expect(document.activeElement).toBe(host);
      expect(shadowRoot.activeElement).toBe(input);

      // 3. Clicking outside the composer inside the ShadowRoot or focusing a light-DOM input
      // mid-send must cancel focus restoration.
      await act(async () => {
        setComposerText(input, "Shadow outside click");
      });
      await act(async () => {
        sendBtn.focus();
        sendBtn.click();
      });
      await act(async () => {
        shadowExternalSurface.dispatchEvent(
          new MouseEvent("mousedown", { bubbles: true, cancelable: true, composed: true }),
        );
        lightExternalInput.focus();
      });
      await act(async () => {
        requireItem(flights[2], "shadow external focus flight").resolve();
        await Promise.resolve();
      });
      expect(document.activeElement).toBe(lightExternalInput);
      expect(shadowRoot.activeElement).toBeNull();
    } finally {
      await act(async () => {
        shadowReactRoot.unmount();
      });
      document.execCommand = originalExecCommand;
      draftStore.dispose();
    }
  });
});
