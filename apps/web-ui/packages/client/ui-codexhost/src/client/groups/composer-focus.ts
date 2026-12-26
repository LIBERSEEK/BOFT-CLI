/** Focus preservation, sending-state input guards, and DOM helpers for GroupComposer input. */
import { useCallback, useEffect, useMemo, useRef, type MouseEvent, type RefObject } from "react";
import {
  foregroundModals,
  hasCoarsePrimaryPointer,
  isBehindModal,
  modalSelector,
  shouldAutoFocusTextInput,
  topModal,
} from "@deepseek-ai/dsh-client-ui-primitives";

export type GroupComposerSendFocusSource = "enter" | "button" | "programmatic";

export interface GroupComposerSendFocusGuard {
  /** Detach in-flight focus listeners without changing focus. */
  dispose(): void;
  /** Detach listeners and restore composer input focus when the send still owns focus safely. */
  finish(options: { readonly stillActiveRoom: boolean }): void;
}

export interface GroupComposerReplyFocusLike {
  readonly roomId: string;
  readonly seq: number;
}

export interface GroupComposerImeStateLike {
  isActiveComposition(): boolean;
}

export interface UseGroupComposerFocusOptions {
  readonly roomId: string;
  readonly replyTarget: unknown;
  readonly hasExternalDraftStore: boolean;
  readonly replyFocusRequest: GroupComposerReplyFocusLike | null;
  readonly imeGuard: GroupComposerImeStateLike;
  readonly onFocusInputEnd?: () => void;
}

export interface GroupComposerFocusController {
  readonly composerBoxRef: RefObject<HTMLDivElement | null>;
  readonly sendBtnRef: RefObject<HTMLButtonElement | null>;
  readonly inputRef: RefObject<HTMLElement | null>;
  readonly flushPendingReplyFocus: () => void;
  readonly cancelPendingReplyFocus: () => void;
  readonly handleSendButtonMouseDown: (
    event: Pick<MouseEvent<HTMLButtonElement>, "button" | "preventDefault">,
    options: { readonly showStopAll: boolean; readonly disabled: boolean },
  ) => void;
  readonly captureSendGuard: (source: GroupComposerSendFocusSource) => GroupComposerSendFocusGuard;
  readonly activateSendGuard: (guard: GroupComposerSendFocusGuard) => void;
  readonly finishSendGuard: (guard: GroupComposerSendFocusGuard, stillActiveRoom: boolean) => void;
}

function isDomNode(value: EventTarget | null): value is Node {
  return typeof value === "object" && value !== null && "nodeType" in value;
}

function isOpenShadowRoot(node: Node): node is ShadowRoot {
  return typeof ShadowRoot !== "undefined" && node instanceof ShadowRoot;
}

/** Return the deepest focused element, piercing open Shadow Roots (e.g. Codex Desktop surfaces). */
function deepActiveElement(doc: Document): Element | null {
  let active: Element | null = doc.activeElement;
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active;
}

function isInputOrDescendant(input: HTMLElement | null, target: EventTarget | null): boolean {
  if (input === null || target === null) return false;
  return target === input || (isDomNode(target) && input.contains(target));
}

/** Return the true originating target across open Shadow DOM boundaries. */
function eventOriginTarget(event: Event): EventTarget | null {
  const path = typeof event.composedPath === "function" ? event.composedPath() : [];
  return path[0] ?? event.target;
}

/** Check whether an event originated inside `node`, piercing open Shadow DOM boundaries. */
function eventTargetsNode(event: Event, node: Node | null): boolean {
  if (node === null) return false;
  const path = typeof event.composedPath === "function" ? event.composedPath() : [];
  if (path.includes(node)) return true;
  const target = path[0] ?? event.target;
  return isDomNode(target) && node.contains(target);
}

/** Whether desktop-style automatic composer focus is allowed without raising a touch keyboard. */
export function allowsDesktopComposerAutoFocus(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return shouldAutoFocusTextInput() && !hasCoarsePrimaryPointer();
}

/**
 * Prevent a desktop primary-button mousedown on the Send button from pulling focus away from the
 * focused composer input. Skips when IME composition is active (so clicking Send blurs and
 * commits the composition cleanly before click) and on touch/coarse-pointer surfaces.
 */
export function shouldKeepComposerFocusOnSendMouseDown(options: {
  readonly button: number;
  readonly showStopAll: boolean;
  readonly disabled: boolean;
  readonly isComposing?: boolean;
  readonly input: HTMLElement | null;
}): boolean {
  if (options.button !== 0 || options.showStopAll || options.disabled || options.isComposing) {
    return false;
  }
  if (!allowsDesktopComposerAutoFocus()) return false;
  const input = options.input;
  return input !== null && isInputOrDescendant(input, deepActiveElement(input.ownerDocument));
}

/** Keys that must not submit, repeat-send, or delete mention tokens while a send is in flight. */
export function shouldBlockSendingKeyDown(event: {
  readonly key: string;
  readonly shiftKey: boolean;
}): boolean {
  return (
    (event.key === "Enter" && !event.shiftKey) ||
    event.key === "Backspace" ||
    event.key === "Delete"
  );
}

function isBlockedByForegroundModal(doc: Document, input: HTMLElement): boolean {
  if (isBehindModal(input)) return true;
  const docModal = topModal(doc);
  if (docModal !== undefined && !docModal.contains(input)) return true;
  const rootNode = input.getRootNode();
  if (isOpenShadowRoot(rootNode)) {
    const shadowModal = foregroundModals(
      doc,
      rootNode.querySelectorAll<HTMLElement>(modalSelector),
    ).at(-1);
    if (shadowModal !== undefined && !shadowModal.contains(input)) return true;
  }
  return false;
}

/**
 * Track user focus movement during an in-flight group send and restore focus to the composer input
 * once the send settles, unless the user focused another control, dismissed focus outside the
 * composer, switched rooms, opened a modal, or is on a coarse-pointer / mobile device.
 */
export function createGroupComposerSendFocusGuard(options: {
  readonly source: GroupComposerSendFocusSource;
  readonly input: HTMLElement | null;
  readonly composerBox: HTMLElement | null;
  readonly sendButton: HTMLButtonElement | null;
}): GroupComposerSendFocusGuard {
  const { source, input, composerBox, sendButton } = options;
  if (input === null) {
    return { dispose() {}, finish() {} };
  }

  const doc = input.ownerDocument;
  const rootNode = input.getRootNode();
  const shadowHost = isOpenShadowRoot(rootNode) ? rootNode.host : null;
  const isNeutralContainer = (el: EventTarget | null): boolean =>
    el === null ||
    el === doc.body ||
    el === doc.documentElement ||
    (shadowHost !== null && el === shadowHost);

  const initialActive = deepActiveElement(doc);
  const startedInInput = isInputOrDescendant(input, initialActive);
  const startedInComposer =
    initialActive !== null && (composerBox?.contains(initialActive) ?? false);
  const startedNeutral = isNeutralContainer(initialActive);

  const eligible =
    source === "button"
      ? allowsDesktopComposerAutoFocus() && (startedInInput || startedInComposer || startedNeutral)
      : startedInInput;

  if (!eligible) {
    return { dispose() {}, finish() {} };
  }

  let disposed = false;
  let userMovedFocus = false;

  const onInputBlur = (event: FocusEvent): void => {
    if (event.relatedTarget !== sendButton && !isInputOrDescendant(input, event.relatedTarget)) {
      userMovedFocus = true;
    }
  };

  const onDocFocusIn = (event: FocusEvent): void => {
    const target = eventOriginTarget(event);
    if (
      !isInputOrDescendant(input, target) &&
      target !== sendButton &&
      !isNeutralContainer(target)
    ) {
      userMovedFocus = true;
    }
  };

  const onDocPointerDown = (event: Event): void => {
    if (composerBox === null) return;
    const target = eventOriginTarget(event);
    if (!isDomNode(target)) return;
    if (!eventTargetsNode(event, composerBox)) {
      userMovedFocus = true;
    }
  };

  input.addEventListener("blur", onInputBlur);
  doc.addEventListener("focusin", onDocFocusIn, true);
  doc.addEventListener("pointerdown", onDocPointerDown, true);
  doc.addEventListener("mousedown", onDocPointerDown, true);

  const detach = (): void => {
    if (disposed) return;
    disposed = true;
    input.removeEventListener("blur", onInputBlur);
    doc.removeEventListener("focusin", onDocFocusIn, true);
    doc.removeEventListener("pointerdown", onDocPointerDown, true);
    doc.removeEventListener("mousedown", onDocPointerDown, true);
  };

  return {
    dispose: detach,
    finish({ stillActiveRoom }): void {
      const wasDisposed = disposed;
      detach();
      if (wasDisposed || !stillActiveRoom || userMovedFocus || !input.isConnected) return;
      if (isBlockedByForegroundModal(doc, input)) return;
      const currentActive = deepActiveElement(doc);
      if (isInputOrDescendant(input, currentActive)) return;
      const focusStillOwnedOrDropped =
        isNeutralContainer(currentActive) || currentActive === sendButton;
      if (!focusStillOwnedOrDropped) return;
      if (!allowsDesktopComposerAutoFocus()) return;
      input.focus({ preventScroll: true });
    },
  };
}

/** Own GroupComposer input refs, reply focus, and in-flight send focus guards. */
export function useGroupComposerFocus({
  roomId,
  replyTarget,
  hasExternalDraftStore,
  replyFocusRequest,
  imeGuard,
  onFocusInputEnd,
}: UseGroupComposerFocusOptions): GroupComposerFocusController {
  const composerBoxRef = useRef<HTMLDivElement>(null);
  const sendBtnRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLElement>(null);
  const prevRoomIdRef = useRef(roomId);
  const lastHandledReplySeqRef = useRef(0);
  const pendingReplyFocusRef = useRef(false);
  const activeSendFocusRef = useRef<GroupComposerSendFocusGuard | null>(null);
  const imeGuardRef = useRef(imeGuard);
  imeGuardRef.current = imeGuard;
  const onFocusInputEndRef = useRef(onFocusInputEnd);
  onFocusInputEndRef.current = onFocusInputEnd;

  const disposeSendFocus = useCallback((): void => {
    activeSendFocusRef.current?.dispose();
    activeSendFocusRef.current = null;
  }, []);

  useEffect(() => disposeSendFocus, [disposeSendFocus]);

  const cancelPendingReplyFocus = useCallback((): void => {
    pendingReplyFocusRef.current = false;
  }, []);

  const scheduleReplyFocus = useCallback((): void => {
    requestAnimationFrame(() => {
      if (imeGuardRef.current.isActiveComposition()) return;
      if (onFocusInputEndRef.current) {
        onFocusInputEndRef.current();
      } else {
        inputRef.current?.focus();
      }
    });
  }, []);

  const flushPendingReplyFocus = useCallback((): void => {
    if (!pendingReplyFocusRef.current) return;
    pendingReplyFocusRef.current = false;
    scheduleReplyFocus();
  }, [scheduleReplyFocus]);

  useEffect(() => {
    if (prevRoomIdRef.current === roomId) return;
    prevRoomIdRef.current = roomId;
    pendingReplyFocusRef.current = false;
    disposeSendFocus();
  }, [roomId, disposeSendFocus]);

  // Focus the composer when user clicks Reply without mutating the draft text.
  // Reply wake is controlled explicitly via the quote bar toggle instead of auto-inserting `@member`.
  useEffect(() => {
    if (replyTarget === null) {
      pendingReplyFocusRef.current = false;
      return;
    }
    if (hasExternalDraftStore) {
      if (
        replyFocusRequest === null ||
        replyFocusRequest.roomId !== roomId ||
        replyFocusRequest.seq === lastHandledReplySeqRef.current
      ) {
        return;
      }
      lastHandledReplySeqRef.current = replyFocusRequest.seq;
    }
    if (imeGuard.isActiveComposition()) {
      pendingReplyFocusRef.current = true;
      return;
    }
    pendingReplyFocusRef.current = false;
    scheduleReplyFocus();
  }, [replyTarget, hasExternalDraftStore, replyFocusRequest, roomId, imeGuard, scheduleReplyFocus]);

  const handleSendButtonMouseDown = useCallback(
    (
      event: Pick<MouseEvent<HTMLButtonElement>, "button" | "preventDefault">,
      state: { readonly showStopAll: boolean; readonly disabled: boolean },
    ): void => {
      if (
        shouldKeepComposerFocusOnSendMouseDown({
          button: event.button,
          showStopAll: state.showStopAll,
          disabled: state.disabled,
          isComposing: imeGuardRef.current.isActiveComposition(),
          input: inputRef.current,
        })
      ) {
        event.preventDefault();
      }
    },
    [],
  );

  const captureSendGuard = useCallback(
    (source: GroupComposerSendFocusSource): GroupComposerSendFocusGuard =>
      createGroupComposerSendFocusGuard({
        source,
        input: inputRef.current,
        composerBox: composerBoxRef.current,
        sendButton: sendBtnRef.current,
      }),
    [],
  );

  const activateSendGuard = useCallback((guard: GroupComposerSendFocusGuard): void => {
    activeSendFocusRef.current?.dispose();
    activeSendFocusRef.current = guard;
  }, []);

  const finishSendGuard = useCallback(
    (guard: GroupComposerSendFocusGuard, stillActiveRoom: boolean): void => {
      if (activeSendFocusRef.current === guard) activeSendFocusRef.current = null;
      guard.finish({ stillActiveRoom });
    },
    [],
  );

  return useMemo<GroupComposerFocusController>(
    () => ({
      composerBoxRef,
      sendBtnRef,
      inputRef,
      flushPendingReplyFocus,
      cancelPendingReplyFocus,
      handleSendButtonMouseDown,
      captureSendGuard,
      activateSendGuard,
      finishSendGuard,
    }),
    [
      flushPendingReplyFocus,
      cancelPendingReplyFocus,
      handleSendButtonMouseDown,
      captureSendGuard,
      activateSendGuard,
      finishSendGuard,
    ],
  );
}
