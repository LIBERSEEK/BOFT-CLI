// @vitest-environment jsdom

import {
  $getRoot,
  $getSelection,
  $isParagraphNode,
  $isRangeSelection,
  COPY_COMMAND,
  DELETE_CHARACTER_COMMAND,
  INSERT_LINE_BREAK_COMMAND,
  KEY_ARROW_DOWN_COMMAND,
  KEY_ENTER_COMMAND,
  UNDO_COMMAND,
} from "lexical";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSnapshotStore } from "@deepseek-ai/dsh-client-store";
import { parseStoredDraft, snapshotDraft } from "../src/client/draft.ts";
import { $isCodeBlockNode } from "../src/client/input/editor/code-block.ts";
import {
  registerComposerKeymap,
  type ComposerKeymapHandlers,
} from "../src/client/input/editor/keymap.ts";
import { DraftEditorRuntime } from "../src/client/input/editor/runtime.ts";
import { TextRefNode } from "../src/client/input/editor/text-ref.ts";

type Lexicon = ReadonlyMap<"/" | "@" | "#", readonly string[]>;

function createRuntime(
  initialLexicon: Lexicon = new Map(),
  activeClaimToken: () => string | null = () => null,
) {
  const lexiconStore = createSnapshotStore<Lexicon>(initialLexicon);
  const runtime = new DraftEditorRuntime({
    onUpdate: () => {
      runtime.refreshProjection();
    },
    openReference: () => false,
    activeClaimToken,
    lexicon: () => lexiconStore.getSnapshot(),
    resolveLexicon: () => lexiconStore,
  });
  const dispose = runtime.register();
  return { runtime, lexiconStore, dispose };
}

function typeText(runtime: DraftEditorRuntime, text: string): void {
  for (const ch of text) {
    runtime.editor.update(
      () => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) selection.insertText(ch);
        else $getRoot().selectEnd().insertText(ch);
      },
      { discrete: true },
    );
  }
}

function blockKinds(runtime: DraftEditorRuntime): string[] {
  return runtime.editor.getEditorState().read(() =>
    $getRoot()
      .getChildren()
      .map((node) => ($isCodeBlockNode(node) ? `code(${node.getLanguage()})` : node.getType())),
  );
}

function makeKeyEvent(overrides: Partial<KeyboardEvent> = {}): {
  event: KeyboardEvent;
  preventDefault: ReturnType<typeof vi.fn>;
} {
  const preventDefault = vi.fn();
  const event = {
    key: "Enter",
    keyCode: 13,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    repeat: false,
    isComposing: false,
    getModifierState: () => false,
    preventDefault,
    ...overrides,
  } as unknown as KeyboardEvent;
  return { event, preventDefault };
}

describe("DraftEditorRuntime fenced code blocks", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("converts three leading backticks immediately, including after Shift+Enter line breaks", () => {
    const { runtime, dispose } = createRuntime();
    try {
      typeText(runtime, "```");
      expect(blockKinds(runtime)).toEqual(["code()"]);
      expect(runtime.projection.clipboardText).toBe("```\n```");
      expect(runtime.projection.caretInCodeBlock).toBe(true);

      typeText(runtime, "TEST");
      expect(runtime.projection.clipboardText).toBe("```\nTEST\n```");

      // Multi-line paragraph split via LineBreakNode (like Shift+Enter before ```).
      runtime.setDraft("``");
      runtime.editor.update(
        () => {
          $getRoot().selectEnd();
          runtime.editor.dispatchCommand(INSERT_LINE_BREAK_COMMAND, false);
        },
        { discrete: true },
      );
      typeText(runtime, "```");
      expect(blockKinds(runtime)).toEqual(["paragraph", "code()"]);
      typeText(runtime, "TEST");
      expect(runtime.projection.clipboardText).toBe("``\n```\nTEST\n```");
    } finally {
      dispose();
    }
  });

  it("wraps trailing same-line text into the code block and moves later lines below it", () => {
    const { runtime, dispose } = createRuntime();
    try {
      runtime.paste("hello\nworld");
      runtime.editor.update(
        () => {
          $getRoot().selectStart();
        },
        { discrete: true },
      );
      typeText(runtime, "```");
      expect(blockKinds(runtime)).toEqual(["code()", "paragraph"]);
      expect(runtime.projection.clipboardText).toBe("```\nhello\n```\nworld");
    } finally {
      dispose();
    }
  });

  it("supports undo back to literal backticks, Backspace unwrap, and skips deletion/IME triggers", () => {
    const { runtime, dispose } = createRuntime();
    const rootEl = document.createElement("div");
    rootEl.contentEditable = "true";
    document.body.append(rootEl);
    runtime.editor.setRootElement(rootEl);
    try {
      // Typing during IME composition must not convert.
      rootEl.dispatchEvent(new Event("compositionstart"));
      typeText(runtime, "```");
      expect(blockKinds(runtime)).toEqual(["paragraph"]);
      rootEl.dispatchEvent(new Event("compositionend"));

      // Backspacing 4 backticks down to 3 must not trigger conversion.
      // (jsdom lacks Selection.modify, so select the trailing char directly before DELETE_CHARACTER_COMMAND.)
      runtime.setDraft("````");
      runtime.editor.update(
        () => {
          const p = $getRoot().getFirstChild();
          if ($isParagraphNode(p)) p.getFirstChild()?.select(3, 4);
          runtime.editor.dispatchCommand(DELETE_CHARACTER_COMMAND, true);
        },
        { discrete: true },
      );
      expect(blockKinds(runtime)).toEqual(["paragraph"]);
      expect(runtime.projection.clipboardText).toBe("```");

      // Fresh conversion -> Undo returns without re-triggering.
      runtime.setDraft("");
      runtime.clearHistory();
      typeText(runtime, "```");
      expect(blockKinds(runtime)).toEqual(["code()"]);
      runtime.editor.update(
        () => {
          runtime.editor.dispatchCommand(UNDO_COMMAND, undefined);
        },
        { discrete: true },
      );
      expect(blockKinds(runtime)).toEqual(["paragraph"]);

      // Backspace at offset 0 of a code block unwraps it while preserving inner text.
      runtime.setDraft("```\nkeep\n```");
      runtime.editor.update(
        () => {
          $getRoot().getFirstChild()?.selectStart();
          runtime.editor.dispatchCommand(DELETE_CHARACTER_COMMAND, true);
        },
        { discrete: true },
      );
      expect(blockKinds(runtime)).toEqual(["paragraph"]);
      expect(runtime.projection.clipboardText).toBe("keep");

      // Backspace inside an empty code block unwraps it back to an empty paragraph.
      runtime.setDraft("```\n```");
      runtime.editor.update(
        () => {
          $getRoot().getFirstChild()?.selectStart();
          runtime.editor.dispatchCommand(DELETE_CHARACTER_COMMAND, true);
        },
        { discrete: true },
      );
      expect(blockKinds(runtime)).toEqual(["paragraph"]);
      expect(runtime.projection.clipboardText).toBe("");
    } finally {
      dispose();
      rootEl.remove();
    }
  });

  it("handles ArrowDown exit, macOS Ctrl+Return newline, Shift+Return newline, and Enter submit", () => {
    vi.stubGlobal("navigator", { platform: "MacIntel" });
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const { runtime, dispose } = createRuntime();
    const submit = vi.fn();
    const recallHistory = vi.fn(() => true);
    const handlers: ComposerKeymapHandlers = {
      arbitrate: () => "pass",
      space: () => false,
      dismissPopup: () => {},
      recallHistory,
      canSubmit: () => true,
      submit,
      intakeFiles: () => {},
      pasteText: (t) => runtime.paste(t),
    };
    const offKeymap = registerComposerKeymap(runtime.editor, handlers);
    try {
      typeText(runtime, "```");
      typeText(runtime, "line1");

      // Control+Return inside code block on macOS inserts a newline instead of submitting.
      const ctrlEnter = makeKeyEvent({ ctrlKey: true });
      let ctrlHandled = false;
      runtime.editor.update(
        () => {
          ctrlHandled = runtime.editor.dispatchCommand(KEY_ENTER_COMMAND, ctrlEnter.event);
        },
        { discrete: true },
      );
      expect(ctrlHandled).toBe(true);
      expect(ctrlEnter.preventDefault).toHaveBeenCalledTimes(1);
      expect(submit).not.toHaveBeenCalled();
      expect(runtime.projection.clipboardText).toBe("```\nline1\n\n```");

      // Shift+Return falls through to @lexical/plain-text and inserts a line break.
      const shiftEnter = makeKeyEvent({ shiftKey: true });
      runtime.editor.update(
        () => {
          runtime.editor.dispatchCommand(KEY_ENTER_COMMAND, shiftEnter.event);
        },
        { discrete: true },
      );
      expect(submit).not.toHaveBeenCalled();
      expect(runtime.projection.clipboardText).toBe("```\nline1\n\n\n```");

      // Plain Enter inside code block submits the whole conversation.
      const plainEnter = makeKeyEvent();
      expect(runtime.editor.dispatchCommand(KEY_ENTER_COMMAND, plainEnter.event)).toBe(true);
      expect(submit).toHaveBeenCalledWith(false);

      // Cmd+Enter inside code block submits accelerated.
      submit.mockClear();
      const cmdEnter = makeKeyEvent({ metaKey: true });
      expect(runtime.editor.dispatchCommand(KEY_ENTER_COMMAND, cmdEnter.event)).toBe(true);
      expect(submit).toHaveBeenCalledWith(true);

      // ArrowDown on non-last line does not exit.
      runtime.editor.update(
        () => {
          $getRoot().getFirstChild()?.selectStart();
        },
        { discrete: true },
      );
      const downMid = makeKeyEvent({ key: "ArrowDown", keyCode: 40 });
      expect(runtime.editor.dispatchCommand(KEY_ARROW_DOWN_COMMAND, downMid.event)).toBe(false);
      expect(blockKinds(runtime)).toEqual(["code()"]);

      // ArrowDown on empty last line appends a paragraph below instead of recalling history.
      const downExit = makeKeyEvent({ key: "ArrowDown", keyCode: 40 });
      let downHandled = false;
      runtime.editor.update(
        () => {
          $getRoot().getFirstChild()?.selectEnd();
          downHandled = runtime.editor.dispatchCommand(KEY_ARROW_DOWN_COMMAND, downExit.event);
        },
        { discrete: true },
      );
      expect(downHandled).toBe(true);
      expect(downExit.preventDefault).toHaveBeenCalledTimes(1);
      expect(recallHistory).not.toHaveBeenCalled();
      expect(blockKinds(runtime)).toEqual(["code()", "paragraph"]);
      expect(runtime.projection.caretInCodeBlock).toBe(false);

      // Outside a code block, Ctrl+Enter keeps accelerated submit.
      submit.mockClear();
      const ctrlOutside = makeKeyEvent({ ctrlKey: true });
      expect(runtime.editor.dispatchCommand(KEY_ENTER_COMMAND, ctrlOutside.event)).toBe(true);
      expect(submit).toHaveBeenCalledWith(true);
    } finally {
      offKeymap();
      dispose();
    }
  });

  it("round-trips fenced drafts, preserves chip offsets, and pastes safely", () => {
    const { runtime, dispose } = createRuntime();
    try {
      const cases = [
        "```\n```",
        "```ts\nconst x = 1;\n```",
        "hi\n```\nTEST\n```\nbye",
        "\n```\nTEST\n```\n",
        "```\na\n```\n```\nb\n```",
        "```\na\n```\n\n```\nb\n```",
        "````md\nhas ``` inside\n````",
      ];
      for (const sample of cases) {
        runtime.setDraft(sample);
        expect(runtime.projection.clipboardText).toBe(sample);
      }

      // Reference chip after a code block keeps valid clipboardText offset & snapshot schema.
      runtime.setDraft("```ts\ncode\n```\nsee ");
      const end = runtime.projection.detectText.length;
      runtime.insertReference(
        { start: end, end },
        {
          source: "file",
          ref: "src/index.ts",
          label: "index.ts",
          appearance: "file",
          clipboardText: "@src/index.ts",
        },
        "",
      );
      const snap = snapshotDraft(runtime.projection.clipboardText, runtime.projection.occurrences);
      expect(parseStoredDraft(snap)).toEqual(snap);
      expect(snap.references).toHaveLength(1);
      const ref = snap.references[0]!;
      expect(snap.text.slice(ref.offset, ref.offset + ref.length)).toBe("@src/index.ts");

      // restoreDraft restores both the code block and the chip identically.
      runtime.restoreDraft(snap.text, snap.references);
      expect(blockKinds(runtime)).toEqual(["code(ts)", "paragraph"]);
      expect(runtime.projection.clipboardText).toBe(snap.text);
      expect(runtime.projection.occurrences).toHaveLength(1);

      // Pasting fenced code mid-paragraph splits cleanly; pasting inside code stays literal.
      runtime.setDraft("before after");
      runtime.editor.update(
        () => {
          const p = $getRoot().getFirstChild();
          if ($isParagraphNode(p)) p.getFirstChild()?.select(7, 7);
        },
        { discrete: true },
      );
      runtime.paste("```js\n1 + 1\n```");
      expect(blockKinds(runtime)).toEqual(["paragraph", "code(js)", "paragraph"]);
      expect(runtime.projection.clipboardText).toBe("before \n```js\n1 + 1\n```\nafter");

      runtime.paste("```\nnested\n```");
      expect(blockKinds(runtime)).toEqual(["paragraph", "code(js)", "paragraph"]);
      expect(runtime.projection.clipboardText).toContain("````js\n");
    } finally {
      dispose();
    }
  });

  it("suppresses TextRefNode and claim styling inside code blocks and fences cross-block copies", () => {
    const { runtime, dispose } = createRuntime(new Map([["/", ["plan"]]]));
    const claimed = createRuntime(new Map(), () => "/plan ");
    try {
      claimed.runtime.setDraft("```\n/plan arg\n```");
      const claimStyles = claimed.runtime.editor.getEditorState().read(() =>
        $getRoot()
          .getAllTextNodes()
          .map((n) => n.getStyle()),
      );
      expect(claimStyles).toEqual([""]);

      runtime.refreshLexiconSubscription();
      runtime.setDraft("```\n/plan @src/app.ts\n```\nrun /plan");
      const info = runtime.editor.getEditorState().read(() => {
        const blocks = $getRoot().getChildren();
        const codeBlock = blocks[0]!;
        const prose = blocks[1]!;
        const codeRefs = $isCodeBlockNode(codeBlock)
          ? codeBlock.getAllTextNodes().filter((n) => n instanceof TextRefNode)
          : [];
        const proseRefs = $isParagraphNode(prose)
          ? prose.getAllTextNodes().filter((n) => n instanceof TextRefNode)
          : [];
        return { codeRefs: codeRefs.length, proseRefs: proseRefs.length };
      });
      expect(info.codeRefs).toBe(0);
      expect(info.proseRefs).toBe(1);

      // Selection strictly inside one code block copies plain code without fences.
      const innerSetData = vi.fn();
      runtime.editor.update(
        () => {
          const codeBlock = $getRoot().getFirstChild();
          if ($isCodeBlockNode(codeBlock)) codeBlock.select(0, codeBlock.getChildrenSize());
          runtime.editor.dispatchCommand(COPY_COMMAND, {
            clipboardData: { setData: innerSetData },
            preventDefault: vi.fn(),
          } as unknown as ClipboardEvent);
        },
        { discrete: true },
      );
      expect(innerSetData).toHaveBeenCalledWith("text/plain", "/plan @src/app.ts");

      // Selection across both blocks -> COPY_COMMAND writes fenced Markdown.
      const setData = vi.fn();
      const preventDefault = vi.fn();
      runtime.editor.update(
        () => {
          $getRoot().select(0, $getRoot().getChildrenSize());
          runtime.editor.dispatchCommand(COPY_COMMAND, {
            clipboardData: { setData },
            preventDefault,
          } as unknown as ClipboardEvent);
        },
        { discrete: true },
      );
      expect(preventDefault).toHaveBeenCalledTimes(1);
      expect(setData).toHaveBeenCalledWith("text/plain", "```\n/plan @src/app.ts\n```\nrun /plan");
    } finally {
      claimed.dispose();
      dispose();
    }
  });
});
