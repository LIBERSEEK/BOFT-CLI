/**
 * Reusable ProseMirror-backed Markdown text editor for secondary composers (such as Group Chat)
 * that want live triple-backtick code blocks, Markdown paste rendering, block unwrap/exit keys,
 * and exact UTF-16 offset mapping into serialized Markdown text without SessionInputShell coupling.
 */
import { parseFencedCodeBlocks } from "@deepseek-ai/dsh-client-ui-primitives";
import { baseKeymap, chainCommands } from "prosemirror-commands";
import {
  closeHistory,
  history,
  isHistoryTransaction,
  redo,
  undo,
  undoNoScroll,
} from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import { Fragment, Slice, type Node as PMNode } from "prosemirror-model";
import {
  AllSelection,
  EditorState,
  NodeSelection,
  Selection,
  TextSelection,
  type Transaction,
} from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import {
  DEFAULT_PASTE_MARKDOWN_MODE,
  type PasteMarkdownMode,
} from "../../../submission-settings.ts";
import { registerCapsLockComposition } from "./ime-caps-lock.ts";
import {
  looksLikeMarkdown,
  mapMarkdownOffsetToPmPos,
  mapPmPosToMarkdownOffset,
  parseMarkdownToDoc,
  serializeDocToMarkdownWithMap,
  serializePlainDocWithMap,
  serializeSliceToText,
  type MarkdownOffsetSegment,
} from "./markdown-codec.ts";
import {
  exitCodeBlockDown,
  insertLineBreak,
  splitMarkdownListItem,
  tryConvertTripleBacktick,
  unwrapMarkdownBlockOnBackspace,
} from "./markdown-commands.ts";
import { composerSchema as schema, hasRichMarkdown } from "./schema.ts";
import { cleanText, inlineText } from "./span-map.ts";
import composerMarkdownCss from "./composer-markdown.module.css";

const HISTORY_MERGE_DELAY_MS = 1000;
const PLAIN_PASTE_CHORD_WINDOW_MS = 300;

export const composerMarkdownSurfaceClassName: string = composerMarkdownCss.surface;

export interface MarkdownEditorSelection {
  readonly start: number;
  readonly end: number;
  readonly inCode: boolean;
  readonly inCodeBlock: boolean;
}

export interface MarkdownEditorKeyDownContext {
  readonly composing: boolean;
  readonly selection: MarkdownEditorSelection;
}

export interface MarkdownComposerEditorOptions {
  readonly initialText?: string;
  readonly editable?: boolean;
  readonly pasteMarkdownMode?: () => PasteMarkdownMode;
  readonly onChange?: (text: string, selection: MarkdownEditorSelection) => void;
  readonly onSelectionChange?: (selection: MarkdownEditorSelection) => void;
  readonly onKeyDown?: (event: KeyboardEvent, context: MarkdownEditorKeyDownContext) => boolean;
  readonly onPaste?: (event: ClipboardEvent) => boolean;
  readonly onCompositionStart?: (event: CompositionEvent) => void;
  readonly onCompositionEnd?: (event: CompositionEvent) => void;
  readonly onFocus?: (event: FocusEvent) => void;
  readonly onBlur?: (event: FocusEvent) => void;
}

interface MarkdownProjection {
  readonly text: string;
  readonly segments: readonly MarkdownOffsetSegment[];
  readonly selection: MarkdownEditorSelection;
  readonly rich: boolean;
}

function eventBelongsToRoot(root: HTMLElement, target: EventTarget | null): boolean {
  if (!(target instanceof globalThis.Node)) return true;
  for (let node: globalThis.Node | null = target; node && node !== root; node = node.parentNode) {
    if (node instanceof HTMLElement && node.contentEditable === "false") return false;
  }
  return target === root || root.contains(target);
}

function isFocusedElement(dom: HTMLElement): boolean {
  const root = dom.getRootNode();
  if (typeof ShadowRoot !== "undefined" && root instanceof ShadowRoot) {
    return root.activeElement === dom;
  }
  return dom.ownerDocument.activeElement === dom;
}

function blocksFromDraft(draft: string): PMNode[] {
  const clean = cleanText(draft);
  const parts = parseFencedCodeBlocks(clean);
  if (!parts.some((part) => part.kind === "code")) {
    return clean
      .split("\n")
      .map((line) => schema.node("paragraph", null, line ? schema.text(line) : undefined));
  }
  const blocks: PMNode[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i]!;
    if (part.kind === "code") {
      blocks.push(
        schema.node(
          "code_block",
          { language: part.language },
          part.code ? schema.text(part.code) : undefined,
        ),
      );
      continue;
    }
    const prevIsCode = i > 0 && parts[i - 1]!.kind === "code";
    const nextIsCode = i + 1 < parts.length && parts[i + 1]!.kind === "code";
    let sliceStart = 0;
    let sliceEnd = part.text.length;
    if (prevIsCode && nextIsCode && (part.text === "\n\n" || part.text === "\n")) {
      continue;
    }
    if (prevIsCode) {
      if (part.text.startsWith("\n\n")) sliceStart = 2;
      else if (part.text.startsWith("\n")) sliceStart = 1;
    }
    if (nextIsCode && sliceEnd > sliceStart) {
      if (part.text.slice(sliceStart, sliceEnd).endsWith("\n\n")) sliceEnd -= 2;
      else if (part.text.charCodeAt(sliceEnd - 1) === 10) sliceEnd -= 1;
    }
    const text = part.text.slice(sliceStart, sliceEnd);
    blocks.push(schema.node("paragraph", null, inlineText(text)));
  }
  return blocks.length > 0 ? blocks : [schema.node("paragraph")];
}

function projectState(state: EditorState): MarkdownProjection {
  const { doc, selection } = state;
  const rich = hasRichMarkdown(doc);
  const { text, segments } = rich
    ? serializeDocToMarkdownWithMap(doc)
    : serializePlainDocWithMap(doc);
  const { $from, $to } = selection;
  const start =
    selection instanceof AllSelection
      ? 0
      : mapPmPosToMarkdownOffset(segments, $from.pos, text.length);
  const end =
    selection instanceof AllSelection
      ? text.length
      : mapPmPosToMarkdownOffset(segments, $to.pos, text.length);
  const inCodeBlock = $from.parent.type.spec.code === true && $to.parent.type.spec.code === true;
  const inInlineCode =
    selection.empty &&
    ($from.marks().some((mark) => mark.type.spec.code === true) ||
      (state.storedMarks?.some((mark) => mark.type.spec.code === true) ?? false));
  const inCode =
    $from.parent.type.spec.code === true || $to.parent.type.spec.code === true || inInlineCode;
  return {
    text,
    segments,
    selection: { start, end, inCode, inCodeBlock },
    rich,
  };
}

function createPlugins() {
  return [
    history({ newGroupDelay: HISTORY_MERGE_DELAY_MS }),
    keymap({
      ...baseKeymap,
      Backspace: chainCommands(unwrapMarkdownBlockOnBackspace, baseKeymap.Backspace!),
      Enter: chainCommands(splitMarkdownListItem, baseKeymap.Enter!),
      "Mod-z": undo,
      "Shift-Mod-z": redo,
      "Mod-y": redo,
      "Shift-Enter": insertLineBreak,
    }),
  ];
}

export class MarkdownComposerEditor {
  private state: EditorState;
  private view?: EditorView;
  private detach?: () => void;
  private editable: boolean;
  private domComposing = false;
  private composingUntil = 0;
  private plainPasteUntil = 0;
  private closeNext = false;
  private projected: MarkdownProjection;

  constructor(private options: MarkdownComposerEditorOptions = {}) {
    this.editable = options.editable ?? true;
    const initialDoc =
      options.initialText !== undefined && options.initialText.length > 0
        ? schema.node("doc", null, blocksFromDraft(options.initialText))
        : undefined;
    this.state = EditorState.create({
      schema,
      ...(initialDoc ? { doc: initialDoc } : {}),
      plugins: createPlugins(),
    });
    this.projected = projectState(this.state);
  }

  updateOptions(options: MarkdownComposerEditorOptions): void {
    this.options = options;
  }

  mount(root: HTMLElement): void {
    this.unmount();
    let handledKeydown: KeyboardEvent | null = null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !this.view || !eventBelongsToRoot(root, event.target)) return;
      if (this.keydown(this.view, event) && !event.defaultPrevented) {
        handledKeydown = event;
      }
    };
    // Register before EditorView so Safari/WKWebView's 200ms post-compositionend
    // Enter guard in prosemirror-view cannot bypass Enter-to-send or Shift+Enter.
    root.addEventListener("keydown", onKeyDown);
    this.view = new EditorView(
      { mount: root },
      {
        state: this.state,
        editable: () => this.editable,
        dispatchTransaction: (tr) => this.apply(tr, true),
        clipboardTextSerializer: (slice) => serializeSliceToText(schema, slice),
        transformPastedText: cleanText,
        handleTextInput: (view, from, to, text) => {
          if (!this.editable) return true;
          const clean = cleanText(text);
          if (clean === text) return false;
          const inCode = view.state.doc.resolve(from).parent.type.spec.code === true;
          const nodes = inCode ? (clean ? [schema.text(clean)] : []) : inlineText(clean);
          view.dispatch(view.state.tr.replaceWith(from, to, nodes));
          return true;
        },
        handleDOMEvents: {
          keydown: (_, event) => {
            if (handledKeydown === event) {
              handledKeydown = null;
              return true;
            }
            return false;
          },
          paste: (_, event) => {
            if (this.options.onPaste?.(event)) return true;
            if (!this.editable) {
              event.preventDefault();
              return true;
            }
            const text = event.clipboardData?.getData("text/plain") ?? "";
            if (!text) return false;
            event.preventDefault();
            this.paste(text);
            return true;
          },
          focus: (_, event) => {
            this.options.onFocus?.(event);
            return false;
          },
          blur: (_, event) => {
            this.options.onBlur?.(event);
            return false;
          },
        },
      },
    );
    this.syncSurfaceAttrs();
    const releaseCapsLock = registerCapsLockComposition(root);
    const onCompStart = (event: CompositionEvent) => {
      this.domComposing = true;
      root.setAttribute("data-composer-composing", "");
      this.options.onCompositionStart?.(event);
    };
    const onCompEnd = (event: CompositionEvent) => {
      this.domComposing = false;
      this.composingUntil = Date.now() + 10;
      root.removeAttribute("data-composer-composing");
      if (this.editable) this.flushDOM();
      this.options.onCompositionEnd?.(event);
    };
    root.addEventListener("compositionstart", onCompStart);
    root.addEventListener("compositionend", onCompEnd);
    this.detach = () => {
      releaseCapsLock();
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("compositionstart", onCompStart);
      root.removeEventListener("compositionend", onCompEnd);
      root.removeAttribute("data-composer-composing");
    };
  }

  unmount(): void {
    if (!this.view) return;
    if (this.editable) this.flushDOM();
    this.detach?.();
    this.detach = undefined;
    this.view.dom.removeAttribute("data-composer-markdown");
    this.view.destroy();
    this.view = undefined;
    this.domComposing = false;
    this.composingUntil = 0;
    this.plainPasteUntil = 0;
  }

  destroy(): void {
    this.unmount();
  }

  getDom(): HTMLElement | null {
    return this.view?.dom ?? null;
  }

  getText(): string {
    return this.projected.text;
  }

  getSelection(): MarkdownEditorSelection {
    return this.projected.selection;
  }

  hasRichMarkdown(): boolean {
    return this.projected.rich;
  }

  isComposing(): boolean {
    return (this.view?.composing ?? false) || this.domComposing;
  }

  setEditable(editable: boolean): void {
    if (this.editable === editable) return;
    const dom = this.view?.dom ?? null;
    const wasFocused = dom !== null && isFocusedElement(dom);
    this.editable = editable;
    this.view?.setProps({ editable: () => this.editable });
    if (wasFocused && dom !== null && !isFocusedElement(dom)) {
      dom.focus({ preventScroll: true });
    }
  }

  flush(): void {
    if (this.editable) this.flushDOM();
  }

  private flushDOM(): void {
    const view = this.view as
      (EditorView & { domObserver?: { forceFlush?: (always: boolean) => void } }) | undefined;
    view?.domObserver?.forceFlush?.(true);
  }

  private syncSurfaceAttrs(): void {
    const dom = this.view?.dom;
    if (!dom) return;
    if (this.projected.rich) dom.setAttribute("data-composer-markdown", "");
    else dom.removeAttribute("data-composer-markdown");
  }

  private apply(
    tr: Transaction | null,
    native = false,
    options?: { readonly silent?: boolean; readonly independent?: boolean },
  ): boolean {
    if (!tr) return false;
    if (native && !this.editable && tr.docChanged) return false;
    const independent = options?.independent === true;
    if (tr.docChanged) {
      if (independent || this.closeNext) closeHistory(tr);
      this.closeNext = independent;
    }
    this.state = this.state.apply(tr);
    let docChanged = tr.docChanged;
    if (native && tr.docChanged && !this.isComposing() && !isHistoryTransaction(tr)) {
      const converted = tryConvertTripleBacktick(this.state, tr);
      if (converted) {
        closeHistory(converted);
        this.closeNext = true;
        this.state = this.state.apply(converted);
        docChanged = true;
      }
    }
    const changed = docChanged || tr.selectionSet;
    if (changed) this.projected = projectState(this.state);
    this.view?.updateState(this.state);
    if (docChanged) this.syncSurfaceAttrs();
    if (!options?.silent) {
      if (docChanged) {
        this.options.onChange?.(this.projected.text, this.projected.selection);
      } else if (tr.selectionSet) {
        this.options.onSelectionChange?.(this.projected.selection);
      }
    }
    return true;
  }

  private keydown(view: EditorView, event: KeyboardEvent): boolean {
    if (
      event.shiftKey &&
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      event.key.toLowerCase() === "v"
    ) {
      this.plainPasteUntil = Date.now() + PLAIN_PASTE_CHORD_WINDOW_MS;
    }
    // Safari may deliver the closing key after compositionend.
    // oxlint-disable-next-line typescript/no-deprecated
    const composing =
      event.isComposing ||
      event.keyCode === 229 ||
      this.domComposing ||
      Date.now() < this.composingUntil;
    if (
      !composing &&
      this.editable &&
      [
        "Enter",
        " ",
        "Tab",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Escape",
        "Backspace",
      ].includes(event.key)
    ) {
      this.flushDOM();
    }
    if (
      !composing &&
      this.editable &&
      event.key === "Enter" &&
      event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.shiftKey &&
      /Mac|iPod|iPhone|iPad/u.test(navigator.platform) &&
      this.projected.selection.inCodeBlock
    ) {
      event.preventDefault();
      insertLineBreak(view.state, (tr) => this.apply(tr, true));
      return true;
    }
    if (
      this.options.onKeyDown?.(event, {
        composing,
        selection: this.projected.selection,
      })
    ) {
      return true;
    }
    if (!this.editable || composing) return false;
    if (
      event.key === "ArrowDown" &&
      !event.shiftKey &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      (exitCodeBlockDown(view.state, (tr) => this.apply(tr, true)) || this.exitBlockBelow(view))
    ) {
      event.preventDefault();
      return true;
    }
    if (
      event.key === "Enter" &&
      event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.getModifierState("AltGraph") &&
      insertLineBreak(view.state, (tr) => this.apply(tr, true))
    ) {
      event.preventDefault();
      return true;
    }
    return false;
  }

  /** ArrowDown at the end of a trailing non-paragraph block continues in a new paragraph below. */
  private exitBlockBelow(view: EditorView): boolean {
    const { state } = view;
    const last = state.doc.lastChild;
    if (!last || last.type.name === "paragraph") return false;
    const end = Selection.atEnd(state.doc);
    if (state.selection.from !== end.from || state.selection.to !== end.to) return false;
    const at = state.doc.content.size;
    const tr = state.tr.insert(at, schema.node("paragraph"));
    tr.setSelection(TextSelection.create(tr.doc, at + 1));
    this.apply(tr.scrollIntoView(), true);
    return true;
  }

  focus(placement?: "end"): void {
    if (placement === "end") {
      this.apply(this.state.tr.setSelection(Selection.atEnd(this.state.doc)), false, {
        silent: true,
      });
    }
    if (!this.view) return;
    if (this.editable) {
      this.view.focus();
    } else {
      this.view.dom.focus({ preventScroll: true });
    }
  }

  setDraft(
    text: string,
    options?: {
      readonly silent?: boolean;
      readonly resetHistory?: boolean;
      readonly undoable?: boolean;
    },
  ): void {
    const clean = cleanText(text);
    const samePlain = clean === this.projected.text && !this.projected.rich;
    if (samePlain) {
      if (options?.resetHistory) this.clearHistory();
      return;
    }
    const blocks = blocksFromDraft(clean);
    const undoable = options?.undoable === true;
    const tr = this.state.tr.replaceWith(0, this.state.doc.content.size, blocks);
    tr.setSelection(Selection.atEnd(tr.doc));
    this.apply(tr.setMeta("addToHistory", undoable), false, {
      silent: options?.silent,
      independent: undoable,
    });
    if (options?.resetHistory) this.clearHistory();
  }

  setSelection(start: number, end: number): void {
    const docSize = this.state.doc.content.size;
    const safeStart = Math.max(0, Math.min(start, this.projected.text.length));
    const safeEnd = Math.max(safeStart, Math.min(end, this.projected.text.length));
    const pmFrom = mapMarkdownOffsetToPmPos(this.projected.segments, safeStart, docSize);
    const pmTo = mapMarkdownOffsetToPmPos(this.projected.segments, safeEnd, docSize);
    const selection = TextSelection.create(this.state.doc, pmFrom, pmTo);
    if (selection.from === this.state.selection.from && selection.to === this.state.selection.to) {
      return;
    }
    this.apply(this.state.tr.setSelection(selection), false, { silent: true });
  }

  replaceRange(
    start: number,
    end: number,
    text: string,
    options?: { readonly silent?: boolean; readonly undoable?: boolean },
  ): boolean {
    if (this.editable) this.flushDOM();
    const current = this.projected;
    const clean = cleanText(text);
    const safeStart = Math.max(0, Math.min(start, current.text.length));
    const safeEnd = Math.max(safeStart, Math.min(end, current.text.length));
    const docSize = this.state.doc.content.size;
    const pmFrom = mapMarkdownOffsetToPmPos(current.segments, safeStart, docSize);
    const pmTo = mapMarkdownOffsetToPmPos(current.segments, safeEnd, docSize);
    const $from = this.state.doc.resolve(pmFrom);
    const $to = this.state.doc.resolve(pmTo);
    const exactInBlock =
      pmFrom <= pmTo &&
      $from.sameParent($to) &&
      mapPmPosToMarkdownOffset(current.segments, pmFrom, current.text.length) === safeStart &&
      mapPmPosToMarkdownOffset(current.segments, pmTo, current.text.length) === safeEnd;
    const undoable = options?.undoable !== false;

    if (exactInBlock) {
      const inCodeBlock = $from.parent.type.spec.code === true;
      const nodes = inCodeBlock ? (clean ? [schema.text(clean)] : []) : inlineText(clean);
      const tr = this.state.tr.replaceWith(pmFrom, pmTo, Fragment.fromArray(nodes));
      const caretPos = tr.mapping.map(pmTo, 0);
      tr.setSelection(TextSelection.near(tr.doc.resolve(caretPos), -1));
      if (!undoable) tr.setMeta("addToHistory", false);
      return this.apply(tr.scrollIntoView(), false, {
        silent: options?.silent,
        independent: undoable,
      });
    }

    const nextText = `${current.text.slice(0, safeStart)}${clean}${current.text.slice(safeEnd)}`;
    this.setDraft(nextText, { silent: options?.silent, undoable });
    this.setSelection(safeStart + clean.length, safeStart + clean.length);
    return true;
  }

  paste(text: string, options?: { readonly plain?: boolean }): void {
    if (!this.editable) return;
    this.flushDOM();
    const clean = cleanText(text);
    if (!clean) return;
    const forcePlain = options?.plain === true || Date.now() < this.plainPasteUntil;
    this.plainPasteUntil = 0;
    const mode = this.options.pasteMarkdownMode?.() ?? DEFAULT_PASTE_MARKDOWN_MODE;
    const inCodeBlock = this.state.selection.$from.parent.type.spec.code === true;
    if (!forcePlain && !inCodeBlock && mode === "rendered" && looksLikeMarkdown(clean)) {
      const parsed = parseMarkdownToDoc(schema, clean);
      const isSingleLineBlock =
        !clean.includes("\n") &&
        parsed.firstChild?.type.name !== "paragraph" &&
        this.state.selection.$from.parent.content.size > 0;
      if (!isSingleLineBlock && hasRichMarkdown(parsed)) {
        const trailingParagraph = parsed.lastChild?.type.name !== "paragraph";
        const content = trailingParagraph
          ? parsed.content.append(Fragment.from(schema.node("paragraph")))
          : parsed.content;
        const openStart = parsed.firstChild?.type.name === "paragraph" ? 1 : 0;
        const slice = new Slice(content, openStart, 1);
        this.apply(this.state.tr.replaceSelection(slice).scrollIntoView(), false, {
          independent: true,
        });
        return;
      }
    }
    this.insertPlainSelection(clean);
  }

  private insertPlainSelection(clean: string): void {
    const sel = this.state.selection;
    if (sel instanceof AllSelection) {
      const block = schema.node("paragraph", null, inlineText(clean));
      const tr = this.state.tr.replaceWith(0, this.state.doc.content.size, [block]);
      const pos = Math.min(1 + block.content.size, tr.doc.content.size);
      tr.setSelection(TextSelection.create(tr.doc, pos));
      this.apply(tr.scrollIntoView(), false, { independent: true });
      return;
    }
    if (sel instanceof NodeSelection && sel.node.isBlock && sel.node.isLeaf) {
      const block = schema.node("paragraph", null, inlineText(clean));
      const tr = this.state.tr.replaceSelectionWith(block);
      const pos = Math.min(sel.from + 1 + block.content.size, tr.doc.content.size);
      tr.setSelection(TextSelection.create(tr.doc, pos));
      this.apply(tr.scrollIntoView(), false, { independent: true });
      return;
    }
    const inCodeBlock = sel.$from.parent.type.spec.code === true;
    const nodes = inCodeBlock ? (clean ? [schema.text(clean)] : []) : inlineText(clean);
    if (nodes.length === 0) {
      const del = this.state.tr.deleteSelection();
      this.apply(del.scrollIntoView(), false, { independent: true });
      return;
    }
    const replaceTr = this.state.tr.replaceWith(sel.from, sel.to, Fragment.fromArray(nodes));
    const end = replaceTr.mapping.map(sel.to, 0);
    replaceTr.setSelection(TextSelection.near(replaceTr.doc.resolve(end), -1));
    this.apply(replaceTr.scrollIntoView(), false, { independent: true });
  }

  undo(): boolean {
    if (this.editable) this.flushDOM();
    return undoNoScroll(this.state, (tr) => this.apply(tr));
  }

  clearHistory(): void {
    const { doc, selection } = this.state;
    this.state = EditorState.create({ doc, selection, plugins: createPlugins() });
    this.closeNext = false;
    this.view?.updateState(this.state);
  }
}
