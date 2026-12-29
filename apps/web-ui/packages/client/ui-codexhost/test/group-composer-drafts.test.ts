// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  installMainWorldBridge,
  type MainWorldWindow,
  type PreloadBridgeTransport,
} from "../../../../../desktop-shell/src/preload/main-world-bridge.ts";
import type {
  GroupAttachment,
  GroupMessage,
  GroupRoom,
  VoiceTranscribeResult,
} from "@codexhost/shared-contracts";
import { voiceApi } from "../src/client/api.ts";
import { groupVoiceKey, VoiceInput } from "../src/client/voice-input.ts";
import {
  refreshCachedVoiceStatus,
  resetCachedVoiceStatusForTest,
} from "../src/client/VoiceInput.tsx";
import {
  GROUP_COMPOSER_DRAFTS_STORAGE_KEY,
  GROUP_DRAFT_PERSIST_DEBOUNCE_MS,
  GroupComposerDraftStore,
  parseStoredMentionDraft,
} from "../src/client/groups/composer-drafts.ts";
import {
  GroupComposer,
  type GroupComposerSendPayload,
} from "../src/client/groups/GroupComposer.tsx";
import { GroupUserMessageBody } from "../src/client/groups/GroupUserMessageBody.tsx";
import { setGroupRpcTransport } from "../src/client/groups/api.ts";
import { createMemberOrder } from "../src/client/groups/group-members.ts";
import { GroupStore } from "../src/client/groups/store.ts";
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

function makeRoom(roomId: string, title = `Room ${roomId}`): GroupRoom {
  return {
    roomId,
    title,
    unmentionedPolicy: "none",
    rosterVersion: 1,
    lastSeq: 2,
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

function makeMessage(roomId: string, seq: number): GroupMessage {
  return {
    roomId,
    seq,
    messageId: `msg-${roomId}-${String(seq)}`,
    senderType: "agent",
    senderMemberId: "m-alice",
    senderName: "Alice",
    content: "Please check this",
    mentionedMemberIds: [],
    hopCount: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function makeUploadedAttachment(id: string, kind: "image" | "file", name: string): GroupAttachment {
  return {
    kind,
    attachmentId: kind === "image" ? `web-image:${id}` : `web-file:${id}`,
    name,
    path: `/tmp/${name}`,
    bytes: 128,
    ...(kind === "image" ? { mediaType: "image/png" } : {}),
  };
}

describe("GroupComposerDraftStore", () => {
  let blobCounter = 0;
  let createObjectURLSpy: ReturnType<typeof vi.spyOn>;
  let revokeObjectURLSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    blobCounter = 0;
    localStorage.clear();
    if (typeof URL.createObjectURL !== "function") {
      Object.defineProperty(URL, "createObjectURL", {
        value: () => "",
        writable: true,
        configurable: true,
      });
    }
    if (typeof URL.revokeObjectURL !== "function") {
      Object.defineProperty(URL, "revokeObjectURL", {
        value: () => {},
        writable: true,
        configurable: true,
      });
    }
    createObjectURLSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockImplementation(() => `blob:test-preview-${String(++blobCounter)}`);
    revokeObjectURLSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    setGroupRpcTransport(undefined);
    localStorage.clear();
    document.body.replaceChildren();
  });

  it("keeps the shell awake until every conversation and group draft source clears", () => {
    const updates: boolean[] = [];
    const transport: PreloadBridgeTransport = {
      invoke: async (command: string, args?: Record<string, unknown>) => {
        if (command === "window_set_memory_draft") updates.push(Boolean(args?.active));
        return undefined;
      },
      subscribe: () => () => {},
      getFolderPath: () => "",
    };
    const shellDocument = Object.assign(new EventTarget(), {
      readyState: "complete",
      documentElement: null,
      getElementById: () => null,
    });
    const shellWindow = Object.assign(new EventTarget(), {
      location: new URL("http://127.0.0.1:4400/"),
      navigator: {},
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      CustomEvent,
      ErrorEvent,
      Element,
      File,
      MutationObserver: class {
        observe() {}
        disconnect() {}
      },
    });
    Object.assign(shellWindow, { top: shellWindow });
    installMainWorldBridge(
      shellWindow as unknown as MainWorldWindow,
      shellDocument as unknown as Document,
      transport,
      {
        appOrigin: "codexhost-app://localhost",
        onboarding: "/onboarding.html",
        loading: "/loading.html",
        isWindows: false,
        isMacos: false,
        supportsNativeDownloads: true,
        supportsSidebarBrowser: false,
        sidebarBrowserVersion: 1,
        zoomLadder: [100],
        initialZoomPercent: 100,
        bootId: "",
        homeOrigin: "http://127.0.0.1:4400",
        homeOriginNonce: "test-nonce",
      },
    );
    const report = (
      shellWindow as unknown as {
        __codexhostSetDraftInMemory: (source: unknown, active: boolean) => void;
      }
    ).__codexhostSetDraftInMemory;
    expect(report).toBeTypeOf("function");
    vi.stubGlobal("__codexhostSetDraftInMemory", report);
    const store = new GroupComposerDraftStore({
      persist: false,
      uploadAttachment: async () => makeUploadedAttachment("1", "file", "a.txt"),
    });
    const other = new GroupComposerDraftStore({ persist: false });
    try {
      store.updateDraft("a", { text: "persisted", spans: [] });
      expect(updates).toEqual([]);
      report("conversation", true);
      store.enqueueFiles("a", [new File(["a"], "a.txt")]);
      report("conversation", false);
      expect(updates).toEqual([true]);
      store.addAnnotation("b", { text: "quote" });
      store.clearRoom("a");
      expect(updates).toEqual([true]);
      store.clearAnnotations("b");
      expect(updates).toEqual([true, false]);
      store.setReplyTarget("a", makeMessage("a", 1));
      expect(updates).toEqual([true, false, true]);
      other.beginSend("a");
      store.dispose();
      expect(updates).toEqual([true, false, true]);
      other.finishSendSuccess("a");
      expect(updates).toEqual([true, false, true, false]);
    } finally {
      store.dispose();
      other.dispose();
      vi.unstubAllGlobals();
    }
  });

  it("isolates drafts per roomId, finishes background uploads, and prunes empty entries", async () => {
    const uploadA = deferred<GroupAttachment>();
    const uploadB = deferred<GroupAttachment>();
    const uploadAttachment = vi.fn((roomId: string) =>
      roomId === "room-a" ? uploadA.promise : uploadB.promise,
    );
    const store = new GroupComposerDraftStore({ persist: false, uploadAttachment });

    store.updateDraft("room-a", {
      text: "@Alice check diagram",
      spans: [{ start: 0, end: 6, token: "@Alice", label: "Alice", target: "m-alice" }],
    });
    store.setReplyTarget("room-a", makeMessage("room-a", 3));
    const imageFile = new File(["img-bytes"], "diagram.png", { type: "image/png" });
    const docFile = new File(["doc-bytes"], "notes.txt", { type: "text/plain" });

    store.enqueueFiles("room-a", [imageFile]);
    store.updateDraft("room-b", { text: "Draft in B", spans: [] });
    store.enqueueFiles("room-b", [docFile]);

    expect(store.getSnapshot("room-a").draft.text).toBe("@Alice check diagram");
    expect(store.getSnapshot("room-a").attachments[0]).toMatchObject({
      name: "diagram.png",
      isImage: true,
      previewUrl: "blob:test-preview-1",
      status: "uploading",
    });
    expect(store.getSnapshot("room-b").draft.text).toBe("Draft in B");
    expect(store.getSnapshot("room-b").attachments[0]).toMatchObject({
      name: "notes.txt",
      isImage: false,
      status: "uploading",
    });

    // Uploads finish independently even while viewing another room.
    uploadA.resolve(makeUploadedAttachment("img-1", "image", "diagram.png"));
    uploadB.resolve(makeUploadedAttachment("file-1", "file", "notes.txt"));
    await Promise.resolve();
    await Promise.resolve();

    expect(store.getSnapshot("room-a").attachments[0]).toMatchObject({
      status: "ready",
      previewUrl: "blob:test-preview-1",
      uploaded: makeUploadedAttachment("img-1", "image", "diagram.png"),
    });
    expect(store.getSnapshot("room-b").attachments[0]).toMatchObject({
      status: "ready",
      uploaded: makeUploadedAttachment("file-1", "file", "notes.txt"),
    });
    expect(revokeObjectURLSpy).not.toHaveBeenCalled();

    // Removing the attachment revokes only its own preview URL.
    const attId = store.getSnapshot("room-a").attachments[0]!.id;
    store.removeAttachment("room-a", attId);
    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:test-preview-1");
    expect(store.hasRoomEntry("room-a")).toBe(true); // text + replyTarget still non-empty

    // Clearing text and replyTarget prunes room-a completely while keeping room-b intact.
    store.updateDraft("room-a", { text: "", spans: [] });
    expect(store.hasRoomEntry("room-a")).toBe(true); // replyTarget still present
    store.setReplyTarget("room-a", null);
    expect(store.hasRoomEntry("room-a")).toBe(false);
    expect(store.hasRoomEntry("room-b")).toBe(true);

    store.dispose();
  });

  it("preserves original ready attachment when replaceAttachment upload fails and swaps atomically on success", async () => {
    const initialUpload = deferred<GroupAttachment>();
    const failedReplacement = deferred<GroupAttachment>();
    const okReplacement = deferred<GroupAttachment>();
    const queue = [initialUpload, failedReplacement, okReplacement];
    const uploadAttachment = vi.fn(() => queue.shift()!.promise);

    const store = new GroupComposerDraftStore({ persist: false, uploadAttachment });
    store.enqueueFiles("room-a", [
      new File([new Uint8Array([1, 2])], "orig.png", { type: "image/png" }),
    ]);
    initialUpload.resolve(makeUploadedAttachment("img-orig", "image", "orig.png"));
    await Promise.resolve();
    await Promise.resolve();

    const original = store.getSnapshot("room-a").attachments[0]!;
    expect(original.status).toBe("ready");
    expect(original.previewUrl).toBe("blob:test-preview-1");

    // Failed replacement must block sending while uploading, then restore the original ready
    // attachment & preview URL completely intact.
    const failPromise = store.replaceAttachment(
      "room-a",
      original.id,
      new File([new Uint8Array([3, 4])], "bad-annotated.png", { type: "image/png" }),
    );
    expect(store.getSnapshot("room-a").attachments[0]?.replacing).toBe(true);
    expect(store.beginSend("room-a")).toBe(false);
    // Duplicate concurrent replacement of the same attachment must be refused.
    expect(
      await store.replaceAttachment(
        "room-a",
        original.id,
        new File([new Uint8Array([9, 9])], "dup.png", { type: "image/png" }),
      ),
    ).toBe(false);
    failedReplacement.reject(new Error("upload timeout"));
    expect(await failPromise).toBe(false);
    expect(store.getSnapshot("room-a").attachments).toHaveLength(1);
    expect(store.getSnapshot("room-a").attachments[0]).toMatchObject({
      id: original.id,
      status: "ready",
      previewUrl: "blob:test-preview-1",
      uploaded: makeUploadedAttachment("img-orig", "image", "orig.png"),
      replaceError: expect.stringContaining("upload timeout"),
    });
    expect(store.getSnapshot("room-a").attachments[0]?.replacing).toBeUndefined();
    // Failed replacement must keep a visible error and continue blocking send so the
    // unredacted original cannot be sent silently after closing the lightbox.
    expect(store.getSnapshot("room-a").sendError).toContain("upload timeout");
    expect(store.beginSend("room-a")).toBe(false);
    expect(revokeObjectURLSpy).not.toHaveBeenCalled();

    // Successful replacement clears replaceError, swaps in place, and revokes old preview only after upload resolves.
    const okPromise = store.replaceAttachment(
      "room-a",
      original.id,
      new File([new Uint8Array([5, 6])], "annotated.png", { type: "image/png" }),
    );
    expect(store.getSnapshot("room-a").attachments[0]?.id).toBe(original.id);
    expect(store.getSnapshot("room-a").attachments[0]?.replaceError).toBeUndefined();
    expect(store.getSnapshot("room-a").sendError).toBeNull();
    expect(revokeObjectURLSpy).not.toHaveBeenCalled();
    okReplacement.resolve(makeUploadedAttachment("img-new", "image", "annotated.png"));
    expect(await okPromise).toBe(true);
    expect(store.getSnapshot("room-a").attachments[0]).toMatchObject({
      name: "annotated.png",
      status: "ready",
      previewUrl: "blob:test-preview-2",
      uploaded: makeUploadedAttachment("img-new", "image", "annotated.png"),
    });
    expect(store.getSnapshot("room-a").attachments[0]?.replaceError).toBeUndefined();
    expect(store.beginSend("room-a")).toBe(true);
    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:test-preview-1");

    store.dispose();
  });

  it("reconciles sendError across multiple failed attachment replacements when removed in reverse order", async () => {
    const upA = deferred<GroupAttachment>();
    const upB = deferred<GroupAttachment>();
    const failA = deferred<GroupAttachment>();
    const failB = deferred<GroupAttachment>();
    const queue = [upA, upB, failA, failB];
    const store = new GroupComposerDraftStore({
      persist: false,
      uploadAttachment: vi.fn(() => queue.shift()!.promise),
    });
    store.updateDraft("room-m", { text: "keep text", spans: [] });
    store.enqueueFiles("room-m", [
      new File([new Uint8Array([1])], "a.png", { type: "image/png" }),
      new File([new Uint8Array([2])], "b.png", { type: "image/png" }),
    ]);
    upA.resolve(makeUploadedAttachment("id-a", "image", "a.png"));
    upB.resolve(makeUploadedAttachment("id-b", "image", "b.png"));
    await Promise.resolve();
    await Promise.resolve();

    const [attA, attB] = store.getSnapshot("room-m").attachments;
    const pA = store.replaceAttachment(
      "room-m",
      attA!.id,
      new File([new Uint8Array([3])], "a2.png", { type: "image/png" }),
    );
    failA.reject(new Error("err-A"));
    await pA;
    const pB = store.replaceAttachment(
      "room-m",
      attB!.id,
      new File([new Uint8Array([4])], "b2.png", { type: "image/png" }),
    );
    failB.reject(new Error("err-B"));
    await pB;

    expect(store.getSnapshot("room-m").sendError).toContain("err-B");
    store.removeAttachment("room-m", attB!.id);
    expect(store.getSnapshot("room-m").sendError).toContain("err-A");
    store.removeAttachment("room-m", attA!.id);
    expect(store.getSnapshot("room-m").sendError).toBeNull();
    store.dispose();
  });

  it("persists non-empty text + mention spans with debounce, flushes on unload/send, and removes empty records", async () => {
    vi.useFakeTimers();
    const store = new GroupComposerDraftStore({ persist: true });

    store.updateDraft("room-a", { text: "h", spans: [] });
    store.updateDraft("room-a", {
      text: "@Alice hello",
      spans: [{ start: 0, end: 6, token: "@Alice", label: "Alice", target: "m-alice" }],
    });
    expect(localStorage.getItem(GROUP_COMPOSER_DRAFTS_STORAGE_KEY)).toBeNull();

    await vi.advanceTimersByTimeAsync(GROUP_DRAFT_PERSIST_DEBOUNCE_MS);
    const saved = JSON.parse(
      localStorage.getItem(GROUP_COMPOSER_DRAFTS_STORAGE_KEY) ?? "{}",
    ) as Record<string, unknown>;
    expect(saved["room-a"]).toEqual({
      text: "@Alice hello",
      spans: [{ start: 0, end: 6, token: "@Alice", label: "Alice", target: "m-alice" }],
    });

    // Unload flushes pending edits immediately.
    store.updateDraft("room-b", { text: "before reload", spans: [] });
    window.dispatchEvent(new Event("pagehide"));
    const afterUnload = JSON.parse(
      localStorage.getItem(GROUP_COMPOSER_DRAFTS_STORAGE_KEY) ?? "{}",
    ) as Record<string, unknown>;
    expect(afterUnload["room-b"]).toEqual({ text: "before reload", spans: [] });

    // A freshly created store hydrates both rooms from localStorage.
    const hydrated = new GroupComposerDraftStore({ persist: true });
    expect(hydrated.getSnapshot("room-a").draft).toEqual({
      text: "@Alice hello",
      spans: [{ start: 0, end: 6, token: "@Alice", label: "Alice", target: "m-alice" }],
    });
    expect(hydrated.getSnapshot("room-b").draft).toEqual({ text: "before reload", spans: [] });

    // Clearing room-a via send success removes only room-a immediately.
    hydrated.finishSendSuccess("room-a");
    const afterSendA = JSON.parse(
      localStorage.getItem(GROUP_COMPOSER_DRAFTS_STORAGE_KEY) ?? "{}",
    ) as Record<string, unknown>;
    expect("room-a" in afterSendA).toBe(false);
    expect(afterSendA["room-b"]).toEqual({ text: "before reload", spans: [] });

    // Emptying room-b removes the localStorage key entirely.
    hydrated.updateDraft("room-b", { text: "", spans: [] });
    hydrated.flushPersistence();
    expect(localStorage.getItem(GROUP_COMPOSER_DRAFTS_STORAGE_KEY)).toBeNull();
    expect(hydrated.hasRoomEntry("room-b")).toBe(false);

    store.dispose();
    hydrated.dispose();
  });

  it("validates stored mention drafts and drops malformed or mismatched spans", () => {
    expect(parseStoredMentionDraft("")).toBeUndefined();
    expect(parseStoredMentionDraft({ text: "", spans: [] })).toBeUndefined();
    expect(
      parseStoredMentionDraft({
        text: "@Alice hi",
        spans: [
          { start: 0, end: 6, token: "@Alice", label: "Alice", target: "m-alice" },
          { start: 2, end: 5, token: "lic", label: "Bad", target: "m-bad" },
          { start: 7, end: 99, token: "oob", label: "OOB", target: "m-oob" },
        ],
      }),
    ).toEqual({
      text: "@Alice hi",
      spans: [{ start: 0, end: 6, token: "@Alice", label: "Alice", target: "m-alice" }],
    });
  });

  it("clears room drafts and revokes preview URLs when GroupStore deletes a room or disposes", async () => {
    const roomA = makeRoom("room-a");
    setGroupRpcTransport(async (method) => {
      if (method === "codexhost/groups/delete") return { deleted: true } as never;
      throw new Error(`Unexpected RPC ${method}`);
    });
    const groupStore = new GroupStore({
      selectGroupPanel: () => {},
      closeGroupPanelIfActive: () => {},
      openNativeThread: () => {},
      isGroupPanelActive: () => true,
      markMemberSessionsRead: () => {},
    });
    groupStore.composerDrafts.updateDraft("room-a", { text: "keep me", spans: [] });
    groupStore.composerDrafts.flushPersistence();
    groupStore.composerDrafts.enqueueFiles("room-a", [
      new File(["bytes"], "snap.png", { type: "image/png" }),
    ]);
    expect(createObjectURLSpy).toHaveBeenCalledTimes(1);

    await groupStore.deleteRoom(roomA.roomId);
    expect(groupStore.composerDrafts.hasRoomEntry("room-a")).toBe(false);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:test-preview-1");
    expect(localStorage.getItem(GROUP_COMPOSER_DRAFTS_STORAGE_KEY)).toBeNull();

    groupStore.composerDrafts.enqueueFiles("room-b", [
      new File(["bytes"], "snap2.png", { type: "image/png" }),
    ]);
    groupStore.dispose();
    expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:test-preview-2");
  });
});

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

function getComposerInput(scope: ParentNode): HTMLElement {
  const input = scope.querySelector<HTMLElement>("[data-group-composer-input]");
  if (!input) throw new Error("Expected group composer input");
  return input;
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

function setComposerValue(input: HTMLElement, value: string): void {
  const isMac = /Mac|iP(hone|[oa]d)/u.test(navigator.platform);
  dispatchKeyDown(input, { key: "a", metaKey: isMac, ctrlKey: !isMac });
  if (value === "") {
    dispatchKeyDown(input, { key: "Backspace" });
    return;
  }
  dispatchTextPaste(input, value);
}

async function typeIntoCurrentBlock(input: HTMLElement, chars: string): Promise<void> {
  const findTarget = (): HTMLElement =>
    input.querySelector<HTMLElement>("pre code") ??
    input.querySelector<HTMLElement>("p:last-of-type") ??
    input;
  for (const ch of chars) {
    const block = findTarget();
    const textNode = Array.from(block.childNodes).find(
      (node): node is Text => node.nodeType === Node.TEXT_NODE,
    );
    if (textNode) {
      textNode.data += ch;
      window.getSelection()?.collapse(textNode, textNode.data.length);
    } else {
      const created = document.createTextNode(ch);
      block.replaceChildren(created);
      window.getSelection()?.collapse(created, created.data.length);
    }
    await Promise.resolve();
    await Promise.resolve();
  }
}

class FakeVoiceStreamTrack {
  stop = vi.fn();
}

class FakeVoiceStream {
  readonly tracks = [new FakeVoiceStreamTrack()];
  getTracks() {
    return this.tracks;
  }
}

class FakeVoiceMediaRecorder {
  static isTypeSupported = vi.fn(() => true);
  state: "inactive" | "recording" = "inactive";
  mimeType = "audio/webm;codecs=opus";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onerror: ((event?: { error?: unknown; message?: string }) => void) | null = null;
  onstop: (() => void) | null = null;

  start(): void {
    this.state = "recording";
  }

  stop(): void {
    if (this.state !== "recording") return;
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["voice-audio"], { type: this.mimeType }) });
    this.onstop?.();
  }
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

describe("GroupComposer async send isolation and voice Enter guard", () => {
  const originalNavigator = globalThis.navigator;
  const originalMediaRecorder = globalThis.MediaRecorder;
  const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
  const originalRangeGetClientRects = Range.prototype.getClientRects;
  const originalRangeGetBoundingClientRect = Range.prototype.getBoundingClientRect;
  let blobCounter = 0;
  let container: HTMLDivElement;
  let root: Root;
  let revokeObjectURLSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    blobCounter = 0;
    localStorage.clear();
    resetCachedVoiceStatusForTest();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    HTMLElement.prototype.scrollIntoView = vi.fn();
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
    if (typeof URL.createObjectURL !== "function") {
      Object.defineProperty(URL, "createObjectURL", {
        value: () => "",
        writable: true,
        configurable: true,
      });
    }
    if (typeof URL.revokeObjectURL !== "function") {
      Object.defineProperty(URL, "revokeObjectURL", {
        value: () => {},
        writable: true,
        configurable: true,
      });
    }
    vi.spyOn(URL, "createObjectURL").mockImplementation(
      () => `blob:composer-preview-${String(++blobCounter)}`,
    );
    revokeObjectURLSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    Object.defineProperty(globalThis, "MediaRecorder", {
      configurable: true,
      value: FakeVoiceMediaRecorder,
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    resetCachedVoiceStatusForTest();
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    Range.prototype.getClientRects = originalRangeGetClientRects;
    Range.prototype.getBoundingClientRect = originalRangeGetBoundingClientRect;
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: originalNavigator,
    });
    Object.defineProperty(globalThis, "MediaRecorder", {
      configurable: true,
      value: originalMediaRecorder,
    });
    vi.restoreAllMocks();
    localStorage.clear();
    document.body.replaceChildren();
  });

  it("retains draft and attachments on send failure and clears only the originating room after in-flight send succeeds while switched away", async () => {
    const roomA = makeRoom("room-a");
    const roomB = makeRoom("room-b");
    const t = createTranslator();
    const draftStore = new GroupComposerDraftStore({
      persist: true,
      uploadAttachment: async (_roomId, file) =>
        makeUploadedAttachment("img-fail", "image", file.name),
    });

    let sendDeferred: Deferred<void> | null = null;
    let shouldFail = true;
    const onSend = vi.fn(async () => {
      if (shouldFail) throw new Error("network down");
      sendDeferred = deferred<void>();
      return sendDeferred.promise;
    });

    const renderComposer = async (room: GroupRoom) => {
      await act(async () => {
        root.render(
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
    };

    await renderComposer(roomA);
    await act(async () => {
      setComposerValue(getComposerInput(container), "Must not lose this");
      draftStore.enqueueFiles("room-a", [new File(["png"], "keep.png", { type: "image/png" })]);
      await Promise.resolve();
      await Promise.resolve();
    });

    // First send fails -> draft, attachment, and preview URL stay intact.
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-group-composer-action="send"]')!.click();
      await Promise.resolve();
    });
    expect(getComposerInput(container).textContent).toBe("Must not lose this");
    expect(draftStore.getSnapshot("room-a").attachments.map((item) => item.name)).toEqual([
      "keep.png",
    ]);
    expect(revokeObjectURLSpy).not.toHaveBeenCalled();

    // Retry send and switch to Room B before Room A settles.
    shouldFail = false;
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-group-composer-action="send"]')!.click();
    });
    expect(onSend).toHaveBeenCalledTimes(2);
    expect(onSend.mock.calls[1]?.[0]).toMatchObject({
      roomId: "room-a",
      attachments: [
        expect.objectContaining({ attachmentId: "web-image:img-fail", name: "keep.png" }),
      ],
    });
    await renderComposer(roomB);
    await act(async () => {
      setComposerValue(getComposerInput(container), "Safe in B");
    });

    // Room A resolves while viewing Room B -> clears only Room A, preserves Room B draft.
    await act(async () => {
      sendDeferred!.resolve();
      await Promise.resolve();
    });
    expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:composer-preview-1");
    expect(draftStore.hasRoomEntry("room-a")).toBe(false);
    expect(getComposerInput(container).textContent).toBe("Safe in B");

    await renderComposer(roomA);
    expect(getComposerInput(container).textContent).toBe("");
    draftStore.dispose();
  });

  it("blocks premature Enter during stop-to-transcribing and preserves draft on voice failure or cancel", async () => {
    const getUserMedia = vi.fn(async () => new FakeVoiceStream());
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        platform: "MacIntel",
        mediaDevices: { getUserMedia },
      },
    });
    vi.spyOn(voiceApi, "status").mockResolvedValue({ available: true, audioFormat: "native" });
    await refreshCachedVoiceStatus({ force: true });

    const flights: Array<Deferred<VoiceTranscribeResult>> = [];
    const voice = new VoiceInput(() => {
      const next = deferred<VoiceTranscribeResult>();
      flights.push(next);
      return next.promise;
    });
    const draftStore = new GroupComposerDraftStore({ persist: false });
    const sentPayloads: GroupComposerSendPayload[] = [];
    const onSend = vi.fn(async (payload: GroupComposerSendPayload) => {
      sentPayloads.push(payload);
    });
    const t = createTranslator();
    const room = makeRoom("room-edge");
    const voiceKey = groupVoiceKey(room.roomId);

    await act(async () => {
      root.render(
        createElement(GroupComposer, {
          key: room.roomId,
          room,
          memberOrder: createMemberOrder(room.roomId),
          draftStore,
          onClearReply: () => draftStore.setReplyTarget(room.roomId, null),
          onSend,
          onChangePolicy: async () => {},
          voice,
          t,
        }),
      );
    });

    const input = getComposerInput(container);
    await act(async () => {
      setComposerValue(input, "Keep ");
    });

    // 1. Manual stop -> transcribing: Enter must not send early; resolved text stays in draft.
    await act(async () => {
      await voice.start(voiceKey);
    });
    await act(async () => {
      voice.stop(voiceKey);
    });
    expect(voice.getSnapshot(voiceKey).phase).toBe("transcribing");
    await act(async () => {
      const ev = dispatchKeyDown(input, { key: "Enter" });
      expect(ev.defaultPrevented).toBe(true);
      await Promise.resolve();
    });
    expect(sentPayloads).toEqual([]);
    await act(async () => {
      flights[0]!.resolve({ ok: true, text: "draft " });
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(sentPayloads).toEqual([]);
    expect(input.textContent).toBe("Keep draft ");

    // 2. Enter while recording -> transcription failure preserves draft and never sends.
    await act(async () => {
      await voice.start(voiceKey);
    });
    await act(async () => {
      dispatchKeyDown(input, { key: "Enter" });
      await Promise.resolve();
    });
    expect(voice.getSnapshot(voiceKey).phase).toBe("transcribing");
    await act(async () => {
      flights[1]!.resolve({ ok: false, error: { code: "network" } });
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(voice.getSnapshot(voiceKey).phase).toBe("failed");
    expect(sentPayloads).toEqual([]);
    expect(input.textContent).toBe("Keep draft ");
    await act(async () => {
      voice.discard(voiceKey);
    });

    // 3. Enter while recording -> cancel during transcription preserves draft and never sends.
    await act(async () => {
      await voice.start(voiceKey);
    });
    await act(async () => {
      dispatchKeyDown(input, { key: "Enter" });
      await Promise.resolve();
    });
    expect(voice.getSnapshot(voiceKey).phase).toBe("transcribing");
    await act(async () => {
      voice.cancel(voiceKey);
      await Promise.resolve();
    });
    expect(voice.getSnapshot(voiceKey).phase).toBe("idle");
    expect(sentPayloads).toEqual([]);
    expect(input.textContent).toBe("Keep draft ");

    voice.dispose();
    draftStore.dispose();
  });

  it("shows @! discovery hint on @ and renders clean member names with Steer/Queue tags on @!", async () => {
    const room: GroupRoom = {
      ...makeRoom("room-steer-mention"),
      members: [
        ...makeRoom("room-steer-mention").members,
        {
          memberId: "m-bob",
          threadId: "thread-bob",
          handle: "bob",
          displayName: "Bob",
          harnessId: "codex",
          status: "active",
          joinedAtSeq: 0,
          lastDeliveredSeq: 0,
          lastRosterVersion: 1,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    };
    const t = createTranslator();
    const draftStore = new GroupComposerDraftStore({ persist: false });

    await act(async () => {
      root.render(
        createElement(GroupComposer, {
          key: room.roomId,
          room,
          memberOrder: createMemberOrder(room.roomId),
          draftStore,
          runningMemberIds: new Set(["m-alice"]),
          onClearReply: () => {},
          onSend: async () => {},
          onChangePolicy: async () => {},
          t,
        }),
      );
    });

    const input = getComposerInput(container);
    await act(async () => {
      setComposerValue(input, "@");
    });

    const hint = container.querySelector("[data-group-mention-steer-hint]");
    expect(hint?.textContent).toBe("Type @! to steer a running member");
    expect(container.querySelector("[data-group-mention-mode]")).toBeNull();

    await act(async () => {
      setComposerValue(input, "@!");
    });

    expect(container.querySelector("[data-group-mention-steer-hint]")).toBeNull();
    const options = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="option"]'));
    expect(options).toHaveLength(2);
    expect(options[0]?.textContent).not.toContain("@!");
    expect(options[0]?.textContent).toContain("Alice");
    expect(options[0]?.querySelector('[data-group-mention-mode="steer"]')?.textContent).toBe(
      "Steer",
    );
    expect(options[1]?.textContent).toContain("Bob");
    expect(options[1]?.querySelector('[data-group-mention-mode="queue"]')?.textContent).toBe(
      "Queue",
    );

    await act(async () => {
      options[1]!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    });
    expect(input.textContent).toBe("@!Bob ");
    draftStore.dispose();
  });

  it("converts typed triple backticks into live code blocks, suppresses @mentions inside code, and restores fenced drafts across room switches", async () => {
    const roomA = makeRoom("room-md-a");
    const roomB = makeRoom("room-md-b");
    const t = createTranslator();
    const draftStore = new GroupComposerDraftStore({ persist: false });
    const sentPayloads: GroupComposerSendPayload[] = [];

    const renderRoom = async (room: GroupRoom) => {
      await act(async () => {
        root.render(
          createElement(GroupComposer, {
            key: room.roomId,
            room,
            memberOrder: createMemberOrder(room.roomId),
            draftStore,
            onClearReply: () => {},
            onSend: async (payload) => {
              sentPayloads.push(payload);
            },
            onChangePolicy: async () => {},
            t,
          }),
        );
      });
    };

    await renderRoom(roomA);
    const input = getComposerInput(container);
    input.focus();

    // Typing ``` converts immediately into a live code block and hides the placeholder.
    await act(async () => {
      await typeIntoCurrentBlock(input, "```");
    });
    expect(input.querySelector("pre code")).not.toBeNull();
    expect(container.querySelector("[data-group-composer-placeholder]")).toBeNull();

    // Typing @Alice inside the code block must NOT open the @mention popover.
    await act(async () => {
      await typeIntoCurrentBlock(input, "const who = '@Alice';");
    });
    expect(container.querySelector('[role="listbox"]')).toBeNull();

    // Shift+Enter inserts a newline inside the code block; ArrowDown exits to a paragraph below.
    await act(async () => {
      const nl = dispatchKeyDown(input, { key: "Enter", shiftKey: true });
      expect(nl.defaultPrevented).toBe(true);
    });
    await act(async () => {
      const exit = dispatchKeyDown(input, { key: "ArrowDown" });
      expect(exit.defaultPrevented).toBe(true);
    });

    // @mention autocomplete works in the paragraph below the code block and keeps the code block intact.
    await act(async () => {
      dispatchTextPaste(input, "@Al");
    });
    const aliceOption = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role="option"]'),
    ).find((opt) => opt.textContent?.includes("Alice"));
    expect(aliceOption).toBeDefined();
    await act(async () => {
      aliceOption!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    });
    expect(input.querySelector("pre code")).not.toBeNull();

    // Switching rooms away and back restores the fenced code block as a live <pre><code>.
    await renderRoom(roomB);
    await renderRoom(roomA);
    const restoredInput = getComposerInput(container);
    expect(restoredInput.querySelector("pre code")?.textContent).toBe("const who = '@Alice';\n");

    // Sending serializes the fenced code block literally while encoding the outside @Alice mention.
    await act(async () => {
      dispatchKeyDown(restoredInput, { key: "Enter" });
      await Promise.resolve();
    });
    expect(sentPayloads).toHaveLength(1);
    expect(sentPayloads[0]!.content).toBe(
      "```\nconst who = '@Alice';\n\n```\n\n[@Alice](group-member://m-alice)",
    );
    draftStore.dispose();
  });

  it("renders fenced code blocks in user group messages while keeping @mention chips outside code and literal inside code", async () => {
    await act(async () => {
      root.render(
        createElement(GroupUserMessageBody, {
          text: 'Check with [@Alice](group-member://m-alice)\n\n```ts\nconst ping = "@Alice";\n```\n\nThanks [@all](group-member://all)',
          mentionChipClassName: "chip",
          mentionChipAllClassName: "chip-all",
        }),
      );
    });

    const codeCard = container.querySelector<HTMLElement>("[data-user-code-block]");
    expect(codeCard).not.toBeNull();
    expect(codeCard?.getAttribute("data-language")).toBe("ts");
    expect(codeCard?.querySelector("code")?.textContent).toBe('const ping = "@Alice";');
    expect(codeCard?.querySelector("[data-group-mention]")).toBeNull();

    const mentions = Array.from(container.querySelectorAll<HTMLElement>("[data-group-mention]"));
    expect(mentions.map((el) => el.getAttribute("data-group-mention"))).toEqual(["m-alice", "all"]);
    expect(mentions.map((el) => el.textContent)).toEqual(["@Alice", "@all"]);

    // Structural Markdown block breaks (\n\n) adjacent to fenced code blocks are trimmed cleanly.
    const children = Array.from(container.firstElementChild?.children ?? []);
    expect(children.map((el) => el.textContent)).toEqual([
      "Check with @Alice",
      'tsconst ping = "@Alice";',
      "Thanks @all",
    ]);
  });
});
