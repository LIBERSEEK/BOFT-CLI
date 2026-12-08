/**
 * CodeBlockNode: lightweight fenced Markdown block bar for the Lexical composer.
 * Keeps standard raw inner text content so Lexical selection, empty checks, and
 * intra-block plain copy behave normally; `projection.ts` wraps the node with
 * backtick fences in `clipboardText` for submission and draft persistence.
 */
import type {
  EditorConfig,
  LexicalEditor,
  LexicalNode,
  NodeKey,
  ParagraphNode,
  Point,
  RangeSelection,
  RootNode,
  SerializedElementNode,
  Spread,
} from "lexical";
import {
  $addUpdateTag,
  $createLineBreakNode,
  $createParagraphNode,
  $createRangeSelectionFromDom,
  $createTextNode,
  $getRoot,
  $getSelection,
  $hasUpdateTag,
  $isElementNode,
  $isLineBreakNode,
  $isParagraphNode,
  $isRangeSelection,
  $isTextNode,
  COMMAND_PRIORITY_HIGH,
  COMMAND_PRIORITY_LOW,
  COPY_COMMAND,
  CUT_COMMAND,
  CUT_TAG,
  DELETE_CHARACTER_COMMAND,
  DELETE_LINE_COMMAND,
  DELETE_WORD_COMMAND,
  ElementNode,
  HISTORIC_TAG,
  HISTORY_MERGE_TAG,
  HISTORY_PUSH_TAG,
  PASTE_TAG,
  REMOVE_TEXT_COMMAND,
  TextNode,
} from "lexical";
import { mergeRegister } from "@lexical/utils";
import {
  fenceForCodeBody,
  fencedCodeClose,
  fencedCodeOpen,
  parseFencedCodeBlocks,
  trimCodeAdjacentNewlines,
  type FencedCodePart,
} from "@deepseek-ai/dsh-client-ui-primitives";
import type { DraftReference } from "../../contract/draft-editor.ts";
import { $isReferenceChipNode, ReferenceChipNode } from "./chip-node.tsx";
import css from "./composer-editor.module.css";

/** Update tag suppressing the automatic line-start triple-backtick conversion. */
export const CODE_BLOCK_SKIP_TRIGGER_TAG = "composer-code-block-skip-trigger";

export type SerializedCodeBlockNode = Spread<
  {
    language: string;
  },
  SerializedElementNode
>;

function sanitizeLanguage(language: string): string {
  return language.replace(/[\r\n`]/gu, "").trim();
}

/** Recessed rounded block element representing one fenced Markdown code block. */
export class CodeBlockNode extends ElementNode {
  __language: string;

  static override getType(): string {
    return "composer-code-block";
  }

  static override clone(node: CodeBlockNode): CodeBlockNode {
    return new CodeBlockNode(node.__language, node.__key);
  }

  static override importJSON(json: SerializedCodeBlockNode): CodeBlockNode {
    return $createCodeBlockNode(json.language);
  }

  constructor(language = "", key?: NodeKey) {
    super(key);
    this.__language = sanitizeLanguage(language);
  }

  override exportJSON(): SerializedCodeBlockNode {
    return {
      ...super.exportJSON(),
      type: "composer-code-block",
      version: 1,
      language: this.__language,
    };
  }

  getLanguage(): string {
    return this.getLatest().__language;
  }

  setLanguage(language: string): this {
    const writable = this.getWritable();
    writable.__language = sanitizeLanguage(language);
    return writable;
  }

  override createDOM(_config: EditorConfig): HTMLElement {
    const el = document.createElement("div");
    el.className = css.codeBlock ?? "";
    el.setAttribute("data-composer-code-block", "");
    el.setAttribute("spellcheck", "false");
    if (this.__language !== "") el.setAttribute("data-language", this.__language);
    return el;
  }

  override updateDOM(prevNode: CodeBlockNode, dom: HTMLElement): boolean {
    if (prevNode.__language !== this.__language) {
      if (this.__language === "") dom.removeAttribute("data-language");
      else dom.setAttribute("data-language", this.__language);
    }
    return false;
  }

  override canMergeWhenEmpty(): boolean {
    return false;
  }

  override collapseAtStart(): boolean {
    const paragraph = $createParagraphNode();
    for (const child of this.getChildren()) {
      paragraph.append(child);
    }
    this.replace(paragraph);
    paragraph.selectStart();
    return true;
  }

  override insertNewAfter(_selection: RangeSelection, restoreSelection = true): ParagraphNode {
    const paragraph = $createParagraphNode();
    this.insertAfter(paragraph);
    if (restoreSelection) paragraph.selectStart();
    return paragraph;
  }
}

export function $createCodeBlockNode(language = ""): CodeBlockNode {
  return new CodeBlockNode(language);
}

export function $isCodeBlockNode(node: LexicalNode | null | undefined): node is CodeBlockNode {
  return node instanceof CodeBlockNode;
}

/** Return the enclosing CodeBlockNode for `node` (or `node` itself), if any. */
export function $findEnclosingCodeBlock(
  node: LexicalNode | null | undefined,
): CodeBlockNode | null {
  let current = node ?? null;
  while (current !== null) {
    if ($isCodeBlockNode(current)) return current;
    current = current.getParent();
  }
  return null;
}

/** Whether the active Lexical range selection resides inside a CodeBlockNode. */
export function $isSelectionInCodeBlock(): boolean {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return false;
  return (
    $findEnclosingCodeBlock(selection.anchor.getNode()) !== null &&
    $findEnclosingCodeBlock(selection.focus.getNode()) !== null
  );
}

/** Populate `block` with plain text and LineBreakNodes for `\n`. */
export function $populateCodeBlock(block: CodeBlockNode, code: string): void {
  if (code === "") return;
  const lines = code.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (line !== "") block.append($createTextNode(line));
    if (i < lines.length - 1) block.append($createLineBreakNode());
  }
}

/** Convert an inline node to plain code-safe content (`TextNode` or `LineBreakNode`). */
function $toCodeChild(node: LexicalNode): LexicalNode {
  if ($isLineBreakNode(node)) return node;
  if ($isTextNode(node) && node.isSimpleText()) return node;
  const plain = $createTextNode(node.getTextContent());
  node.remove();
  return plain;
}

/**
 * Resolve the collapsed anchor point inside `paragraph` to `(childIndex, textOffset)`.
 * For element points `textOffset` is `0` and `childIndex` is `anchor.offset`.
 */
function resolveAnchorInParagraph(
  paragraph: ParagraphNode,
  kids: readonly LexicalNode[],
  anchor: Point,
): { readonly index: number; readonly textOffset: number; readonly inText: boolean } | null {
  if (anchor.type === "element") {
    if (anchor.key !== paragraph.getKey()) return null;
    return { index: anchor.offset, textOffset: 0, inText: false };
  }
  const node = anchor.getNode();
  if (node.getParent()?.getKey() !== paragraph.getKey()) return null;
  const index = kids.findIndex((kid) => kid.getKey() === node.getKey());
  if (index === -1) return null;
  return { index, textOffset: anchor.offset, inText: true };
}

function $tryConvertTripleBacktick(paragraph: ParagraphNode, isComposing: () => boolean): void {
  if (
    !paragraph.isAttached() ||
    isComposing() ||
    $hasUpdateTag(HISTORIC_TAG) ||
    $hasUpdateTag(PASTE_TAG) ||
    $hasUpdateTag(CUT_TAG) ||
    $hasUpdateTag(HISTORY_MERGE_TAG) ||
    $hasUpdateTag(CODE_BLOCK_SKIP_TRIGGER_TAG)
  ) {
    return;
  }
  const selection = $getSelection();
  if (!$isRangeSelection(selection) || !selection.isCollapsed()) return;

  const kids = paragraph.getChildren();
  const pos = resolveAnchorInParagraph(paragraph, kids, selection.anchor);
  if (pos === null) return;

  // Locate the current logical line bounded by LineBreakNodes inside this paragraph.
  let lineStart = pos.inText ? pos.index : Math.max(0, pos.index - 1);
  if (!pos.inText && pos.index === 0) return;
  if (!pos.inText && $isLineBreakNode(kids[lineStart])) return;
  while (lineStart > 0 && !$isLineBreakNode(kids[lineStart - 1])) {
    lineStart -= 1;
  }
  let lineEnd = pos.index;
  while (lineEnd < kids.length && !$isLineBreakNode(kids[lineEnd])) {
    lineEnd += 1;
  }

  let beforeCaret = "";
  for (let i = lineStart; i < pos.index; i += 1) {
    const kid = kids[i]!;
    if (!$isTextNode(kid)) return;
    beforeCaret += kid.getTextContent();
  }
  let remainderText = "";
  let afterAnchorStart = pos.index;
  if (pos.inText) {
    const anchorNode = kids[pos.index]!;
    if (!$isTextNode(anchorNode)) return;
    const raw = anchorNode.getTextContent();
    beforeCaret += raw.slice(0, pos.textOffset);
    remainderText = raw.slice(pos.textOffset);
    afterAnchorStart = pos.index + 1;
  }

  if (beforeCaret !== "```") return;

  // Guard against splitting a 4+ backtick run when editing mid-sequence.
  if (remainderText.startsWith("`")) return;
  if (remainderText === "" && afterAnchorStart < lineEnd) {
    const nextKid = kids[afterAnchorStart];
    if ($isTextNode(nextKid) && nextKid.getTextContent().startsWith("`")) return;
  }

  $addUpdateTag(HISTORY_PUSH_TAG);

  const hasBeforeLine = lineStart > 0;
  const hasAfterLine = lineEnd < kids.length;
  const sameLineTail: LexicalNode[] = [];
  if (remainderText !== "") sameLineTail.push($createTextNode(remainderText));
  for (let i = afterAnchorStart; i < lineEnd; i += 1) {
    sameLineTail.push($toCodeChild(kids[i]!));
  }
  const afterLineNodes = hasAfterLine ? kids.slice(lineEnd + 1) : [];

  const codeBlock = $createCodeBlockNode("");
  for (const child of sameLineTail) {
    codeBlock.append(child);
  }

  if (hasBeforeLine) {
    // Drop the separating LineBreakNode before ` ``` ` and the consumed fence text nodes.
    for (let i = lineStart - 1; i < afterAnchorStart; i += 1) {
      const kid = kids[i];
      if (kid?.isAttached()) kid.remove();
    }
    if (hasAfterLine) {
      const trailingBreak = kids[lineEnd];
      if (trailingBreak?.isAttached()) trailingBreak.remove();
    }
    paragraph.insertAfter(codeBlock);
  } else {
    paragraph.replace(codeBlock);
  }

  if (hasAfterLine) {
    const trailing = $createParagraphNode();
    for (const node of afterLineNodes) {
      trailing.append(node);
    }
    codeBlock.insertAfter(trailing);
  }

  codeBlock.selectStart();
}

function liveSelection(editor: LexicalEditor): RangeSelection | null {
  const domSelection = editor.getRootElement()?.ownerDocument.getSelection() ?? null;
  if (domSelection !== null && domSelection.rangeCount > 0) {
    const mapped = $createRangeSelectionFromDom(domSelection, editor);
    if (mapped !== null) return mapped;
  }
  const current = $getSelection();
  return $isRangeSelection(current) ? current : null;
}

function isPointOnLastLine(block: CodeBlockNode, point: Point): boolean {
  const kids = block.getChildren();
  if (kids.length === 0) return true;
  if (point.type === "element") {
    if (point.key !== block.getKey()) return false;
    for (let i = point.offset; i < kids.length; i += 1) {
      if ($isLineBreakNode(kids[i])) return false;
    }
    return true;
  }
  const node = point.getNode();
  if (node.getParent()?.getKey() !== block.getKey()) return false;
  const index = kids.findIndex((kid) => kid.getKey() === node.getKey());
  if (index === -1) return false;
  for (let i = index + 1; i < kids.length; i += 1) {
    if ($isLineBreakNode(kids[i])) return false;
  }
  return true;
}

function isPointAtEndOfBlock(block: CodeBlockNode, point: Point): boolean {
  const kids = block.getChildren();
  if (kids.length === 0) return true;
  if (point.type === "element") {
    return point.key === block.getKey() && point.offset >= kids.length;
  }
  const last = kids[kids.length - 1]!;
  return (
    $isTextNode(last) && point.key === last.getKey() && point.offset >= last.getTextContentSize()
  );
}

/**
 * Exit a CodeBlockNode downward on unmodified ArrowDown when the caret is on an
 * empty last line or at the end of the code block, appending a ParagraphNode if
 * the code block is the last block in the document.
 */
export function $exitCodeBlockDown(editor: LexicalEditor): boolean {
  const selection = liveSelection(editor);
  if (selection === null || !selection.isCollapsed()) return false;
  const point = selection.focus;
  const block = $findEnclosingCodeBlock(point.getNode());
  if (block === null) return false;
  if (!isPointOnLastLine(block, point)) return false;

  const last = block.getLastChild();
  const lastLineEmpty = last === null || $isLineBreakNode(last);
  if (!lastLineEmpty && !isPointAtEndOfBlock(block, point)) return false;

  const next = block.getNextSibling();
  if ($isElementNode(next)) {
    next.selectStart();
    return true;
  }
  const paragraph = $createParagraphNode();
  block.insertAfter(paragraph);
  paragraph.selectStart();
  return true;
}

function mergeContiguousTextParts(parts: readonly FencedCodePart[]): FencedCodePart[] {
  const merged: FencedCodePart[] = [];
  for (const part of parts) {
    const prev = merged[merged.length - 1];
    if (part.kind === "text" && prev?.kind === "text") {
      merged[merged.length - 1] = {
        kind: "text",
        text: prev.text + part.text,
        start: prev.start,
        end: part.end,
      };
    } else {
      merged.push(part);
    }
  }
  return merged;
}

/** Build Lexical blocks inside `root` from plain Markdown text plus ordered reference occurrences. */
export function $appendFencedDraft(
  root: RootNode,
  text: string,
  occurrences: readonly DraftReference[] = [],
  sanitize: (value: string) => string = (value) => value,
): void {
  const rawParts = parseFencedCodeBlocks(text);
  const parts =
    occurrences.length === 0
      ? rawParts
      : mergeContiguousTextParts(
          rawParts.map((part) => {
            if (part.kind !== "code") return part;
            const overlapsChip = occurrences.some(
              (occ) => occ.offset < part.end && occ.offset + occ.length > part.start,
            );
            return overlapsChip
              ? {
                  kind: "text",
                  text: text.slice(part.start, part.end),
                  start: part.start,
                  end: part.end,
                }
              : part;
          }),
        );

  let occIndex = 0;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i]!;
    if (part.kind === "code") {
      const block = $createCodeBlockNode(part.language);
      $populateCodeBlock(block, sanitize(part.code));
      root.append(block);
      continue;
    }
    const prevIsCode = i > 0 && parts[i - 1]?.kind === "code";
    const nextIsCode = i < parts.length - 1 && parts[i + 1]?.kind === "code";
    const trimmed = trimCodeAdjacentNewlines(part.text, prevIsCode, nextIsCode);
    if (trimmed === null) continue;

    const sliceStart = part.start + trimmed.leadingTrimmed;
    const sliceEnd = sliceStart + trimmed.text.length;
    let paragraph = $createParagraphNode();
    root.append(paragraph);

    const appendLines = (chunk: string): void => {
      const lines = sanitize(chunk).split("\n");
      for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
        const line = lines[lineIdx]!;
        if (line !== "") paragraph.append($createTextNode(line));
        if (lineIdx < lines.length - 1) {
          paragraph = $createParagraphNode();
          root.append(paragraph);
        }
      }
    };

    let cursor = sliceStart;
    while (occIndex < occurrences.length) {
      const occ = occurrences[occIndex]!;
      if (occ.offset >= sliceEnd) break;
      if (occ.offset >= cursor) {
        appendLines(text.slice(cursor, occ.offset));
        paragraph.append(
          new ReferenceChipNode(
            {
              source: occ.source,
              ref: occ.ref,
              label: occ.label,
              ...(occ.appearance === undefined ? {} : { appearance: occ.appearance }),
              clipboardText: occ.clipboardText,
            },
            occ.invalid === true,
          ),
        );
        cursor = occ.offset + occ.length;
      }
      occIndex += 1;
    }
    appendLines(text.slice(cursor, sliceEnd));
  }

  if (root.getChildrenSize() === 0) {
    root.append($createParagraphNode());
  }
}

/**
 * Insert pasted text containing one or more closed fenced code blocks at the
 * current selection. Returns `false` when the text has no code blocks or the
 * caret is already inside a CodeBlockNode so callers keep plain-text paste.
 */
export function $insertFencedText(clean: string): boolean {
  if (!clean.includes("```")) return false;
  const parts = parseFencedCodeBlocks(clean);
  if (!parts.some((part) => part.kind === "code")) return false;

  const current = $getSelection();
  let selection: RangeSelection;
  if ($isRangeSelection(current)) {
    selection = current;
  } else {
    const root = $getRoot();
    if (root.getChildrenSize() === 0) root.append($createParagraphNode());
    selection = root.selectEnd();
  }
  if ($findEnclosingCodeBlock(selection.anchor.getNode()) !== null) return false;
  if (!selection.isCollapsed()) selection.removeText();

  const anchor = selection.anchor;
  const topBlock = anchor.getNode().getTopLevelElement();
  if (!$isParagraphNode(topBlock)) return false;

  const kids = topBlock.getChildren();
  const pos = resolveAnchorInParagraph(topBlock, kids, anchor);
  if (pos === null) return false;

  const beforeNodes: LexicalNode[] = kids.slice(0, pos.index);
  const afterNodes: LexicalNode[] = [];
  if (pos.inText) {
    const anchorNode = kids[pos.index]!;
    if ($isTextNode(anchorNode)) {
      const raw = anchorNode.getTextContent();
      const head = raw.slice(0, pos.textOffset);
      const tail = raw.slice(pos.textOffset);
      if (head !== "") beforeNodes.push($createTextNode(head));
      if (tail !== "") afterNodes.push($createTextNode(tail));
      anchorNode.remove();
      for (let i = pos.index + 1; i < kids.length; i += 1) afterNodes.push(kids[i]!);
    }
  } else {
    for (let i = pos.index; i < kids.length; i += 1) afterNodes.push(kids[i]!);
  }

  const pastedBlocks: (ParagraphNode | CodeBlockNode)[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i]!;
    if (part.kind === "code") {
      const block = $createCodeBlockNode(part.language);
      $populateCodeBlock(block, part.code);
      pastedBlocks.push(block);
      continue;
    }
    const prevIsCode = i > 0 && parts[i - 1]?.kind === "code";
    const nextIsCode = i < parts.length - 1 && parts[i + 1]?.kind === "code";
    const trimmed = trimCodeAdjacentNewlines(part.text, prevIsCode, nextIsCode);
    if (trimmed === null) continue;
    for (const line of trimmed.text.split("\n")) {
      const p = $createParagraphNode();
      if (line !== "") p.append($createTextNode(line));
      pastedBlocks.push(p);
    }
  }
  if (pastedBlocks.length === 0) return false;

  // Rebuild topBlock cleanly around the pasted block list.
  for (const kid of topBlock.getChildren()) kid.remove();
  for (const node of beforeNodes) topBlock.append(node);

  const first = pastedBlocks[0]!;
  let cursorBlock: ParagraphNode | CodeBlockNode;
  let startIdx = 1;
  if ($isParagraphNode(first)) {
    for (const child of first.getChildren()) topBlock.append(child);
    cursorBlock = topBlock;
  } else if (beforeNodes.length === 0) {
    topBlock.replace(first);
    cursorBlock = first;
  } else {
    topBlock.insertAfter(first);
    cursorBlock = first;
  }

  for (let i = startIdx; i < pastedBlocks.length; i += 1) {
    const next = pastedBlocks[i]!;
    cursorBlock.insertAfter(next);
    cursorBlock = next;
  }

  if (afterNodes.length > 0) {
    if ($isParagraphNode(cursorBlock)) {
      const caretOffset = cursorBlock.getChildrenSize();
      for (const node of afterNodes) cursorBlock.append(node);
      cursorBlock.select(caretOffset, caretOffset);
    } else {
      const trailing = $createParagraphNode();
      for (const node of afterNodes) trailing.append(node);
      cursorBlock.insertAfter(trailing);
      cursorBlock.selectEnd();
    }
  } else {
    cursorBlock.selectEnd();
  }
  return true;
}

function serializeCrossBlockSelection(selection: RangeSelection): string | null {
  const root = $getRoot();
  const rootKids = root.getChildren();
  if (rootKids.length === 0) return null;

  const backward = selection.isBackward();
  const rawStart = backward ? selection.focus : selection.anchor;
  const rawEnd = backward ? selection.anchor : selection.focus;

  let startIdx: number;
  let startPoint: Point | null;
  if (rawStart.type === "element" && rawStart.key === root.getKey()) {
    startIdx = Math.min(rawStart.offset, rootKids.length - 1);
    startPoint = null;
  } else {
    const top = rawStart.getNode().getTopLevelElement();
    if (top === null) return null;
    startIdx = rootKids.findIndex((b) => b.getKey() === top.getKey());
    startPoint = rawStart;
  }

  let endIdx: number;
  let endPoint: Point | null;
  if (rawEnd.type === "element" && rawEnd.key === root.getKey()) {
    if (rawEnd.offset <= 0) return null;
    endIdx = Math.min(rawEnd.offset - 1, rootKids.length - 1);
    endPoint = null;
  } else {
    const top = rawEnd.getNode().getTopLevelElement();
    if (top === null) return null;
    endIdx = rootKids.findIndex((b) => b.getKey() === top.getKey());
    endPoint = rawEnd;
  }

  if (startIdx === -1 || endIdx === -1 || startIdx >= endIdx) return null;

  let hasCodeBlock = false;
  for (let i = startIdx; i <= endIdx; i += 1) {
    if ($isCodeBlockNode(rootKids[i])) {
      hasCodeBlock = true;
      break;
    }
  }
  if (!hasCodeBlock) return null;

  const sliceElement = (block: ElementNode, from: Point | null, to: Point | null): string => {
    const kids = block.getChildren();
    const resolveOffset = (point: Point): number => {
      let total = 0;
      if (point.type === "element") {
        for (let i = 0; i < Math.min(point.offset, kids.length); i += 1) {
          total += kids[i]!.getTextContent().length;
        }
        return total;
      }
      for (const kid of kids) {
        if (kid.getKey() === point.key) return total + point.offset;
        total += kid.getTextContent().length;
      }
      return total;
    };
    const full = block.getTextContent();
    const s = from === null ? 0 : resolveOffset(from);
    const e = to === null ? full.length : resolveOffset(to);
    return full.slice(s, e);
  };

  const chunks: string[] = [];
  for (let i = startIdx; i <= endIdx; i += 1) {
    const block = rootKids[i]!;
    if (!$isElementNode(block)) continue;
    const body = sliceElement(
      block,
      i === startIdx ? startPoint : null,
      i === endIdx ? endPoint : null,
    );
    if ($isCodeBlockNode(block)) {
      const fence = fenceForCodeBody(body);
      chunks.push(
        `${fencedCodeOpen(block.getLanguage(), fence)}${body}${fencedCodeClose(body, fence)}`,
      );
    } else {
      chunks.push(body);
    }
  }
  return chunks.join("\n");
}

function writeClipboardPlain(event: ClipboardEvent | KeyboardEvent | null, text: string): boolean {
  if (event === null || !("clipboardData" in event) || event.clipboardData === null) return false;
  event.preventDefault();
  event.clipboardData.setData("text/plain", text);
  return true;
}

/**
 * Register line-start triple-backtick conversion, plain-text-only invariant inside
 * CodeBlockNodes, deletion skip tags, and cross-block fenced copy/cut serialization.
 */
export function registerCodeBlocks(editor: LexicalEditor, isComposing: () => boolean): () => void {
  const skipTrigger = (): false => {
    $addUpdateTag(CODE_BLOCK_SKIP_TRIGGER_TAG);
    return false;
  };
  return mergeRegister(
    editor.registerCommand(DELETE_CHARACTER_COMMAND, skipTrigger, COMMAND_PRIORITY_HIGH),
    editor.registerCommand(DELETE_WORD_COMMAND, skipTrigger, COMMAND_PRIORITY_HIGH),
    editor.registerCommand(DELETE_LINE_COMMAND, skipTrigger, COMMAND_PRIORITY_HIGH),
    editor.registerCommand(REMOVE_TEXT_COMMAND, skipTrigger, COMMAND_PRIORITY_HIGH),
    editor.registerNodeTransform(TextNode, (node) => {
      const parent = node.getParent();
      if ($isParagraphNode(parent)) {
        $tryConvertTripleBacktick(parent, isComposing);
      }
    }),
    editor.registerNodeTransform(CodeBlockNode, (block) => {
      for (const child of block.getChildren()) {
        if ($isReferenceChipNode(child)) {
          child.replace($createTextNode(child.getTextContent()));
        }
      }
    }),
    editor.registerCommand(
      COPY_COMMAND,
      (event) => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection) || selection.isCollapsed()) return false;
        const serialized = serializeCrossBlockSelection(selection);
        if (serialized === null) return false;
        return writeClipboardPlain(event as ClipboardEvent, serialized);
      },
      COMMAND_PRIORITY_LOW,
    ),
    editor.registerCommand(
      CUT_COMMAND,
      (event) => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection) || selection.isCollapsed()) return false;
        const serialized = serializeCrossBlockSelection(selection);
        if (serialized === null) return false;
        if (!writeClipboardPlain(event as ClipboardEvent, serialized)) return false;
        $addUpdateTag(CUT_TAG);
        selection.removeText();
        return true;
      },
      COMMAND_PRIORITY_LOW,
    ),
  );
}
