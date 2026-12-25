import { lift } from "prosemirror-commands";
import { Fragment, Slice, type Node as PMNode } from "prosemirror-model";
import {
  Selection,
  TextSelection,
  type Command,
  type EditorState,
  type Transaction,
} from "prosemirror-state";
import { inlineText } from "./span-map.ts";

/** Lift a `list_item` at `itemDepth` out of its enclosing bullet or ordered list. */
function liftListItemOut(
  state: EditorState,
  dispatch: ((tr: Transaction) => void) | undefined,
  itemDepth: number,
): boolean {
  const { $from } = state.selection;
  const listDepth = itemDepth - 1;
  if (listDepth < 1) return false;
  const list = $from.node(listDepth);
  if (list.type.name !== "bullet_list" && list.type.name !== "ordered_list") return false;

  const itemIndex = $from.index(listDepth);
  const item = list.child(itemIndex);
  let itemOffset = 0;
  for (let i = 0; i < itemIndex; i++) itemOffset += list.child(i).nodeSize;

  const replacements: PMNode[] = [];
  let beforeSize = 0;
  if (itemIndex > 0) {
    const beforeList = list.copy(list.content.cut(0, itemOffset));
    replacements.push(beforeList);
    beforeSize = beforeList.nodeSize;
  }
  item.forEach((child) => {
    replacements.push(child);
  });
  if (itemIndex < list.childCount - 1) {
    const afterContent = list.content.cut(itemOffset + item.nodeSize);
    const afterAttrs =
      list.type.name === "ordered_list"
        ? { order: itemIndex === 0 ? list.attrs.order : 1 }
        : list.attrs;
    replacements.push(list.type.create(afterAttrs, afterContent));
  }

  if (dispatch) {
    const listStart = $from.before(listDepth);
    const listEnd = $from.after(listDepth);
    const tr = state.tr.replaceWith(listStart, listEnd, Fragment.fromArray(replacements));
    const caretPos = listStart + beforeSize + 1;
    tr.setSelection(TextSelection.create(tr.doc, Math.min(caretPos, tr.doc.content.size)));
    dispatch(tr.scrollIntoView());
  }
  return true;
}

/** Insert a newline matching the active block: literal `\n` inside code blocks, `hard_break` elsewhere. */
export const insertLineBreak: Command = (state, dispatch) => {
  const { $from } = state.selection;
  if ($from.parent.type.spec.code) {
    dispatch?.(state.tr.insertText("\n").scrollIntoView());
    return true;
  }
  const hardBreak = state.schema.nodes.hard_break;
  if (!hardBreak) return false;
  dispatch?.(state.tr.replaceSelectionWith(hardBreak.create()).scrollIntoView());
  return true;
};

/** Unwrap heading, empty code block, list item, or blockquote on Backspace at block start. */
export const unwrapMarkdownBlockOnBackspace: Command = (state, dispatch) => {
  const { selection } = state;
  if (!selection.empty) return false;
  const { $from } = selection;
  if ($from.parentOffset !== 0) return false;

  const paragraph = state.schema.nodes.paragraph;
  if (!paragraph) return false;
  const parent = $from.parent;

  if (parent.type.name === "heading") {
    dispatch?.(state.tr.setBlockType($from.before(), $from.after(), paragraph).scrollIntoView());
    return true;
  }

  if (parent.type.name === "code_block") {
    if (dispatch) {
      const blockStart = $from.before();
      const blockEnd = $from.after();
      const converted = paragraph.create(null, inlineText(parent.textContent));
      const tr = state.tr.replaceWith(blockStart, blockEnd, converted);
      tr.setSelection(TextSelection.create(tr.doc, blockStart + 1));
      dispatch(tr.scrollIntoView());
    }
    return true;
  }

  if ($from.depth >= 2 && $from.index($from.depth - 1) === 0) {
    const container = $from.node($from.depth - 1);
    if (container.type.name === "list_item") {
      return liftListItemOut(state, dispatch, $from.depth - 1);
    }
    if (container.type.name === "blockquote") {
      return lift(state, dispatch);
    }
  }

  return false;
};

/** Convert the document's leading block into a top-level paragraph, preserving remaining blocks. */
export function normalizeLeadingBlockToParagraph(tr: Transaction): void {
  const paragraph = tr.doc.type.schema.nodes.paragraph;
  if (!paragraph) return;
  let guard = 0;
  while (guard++ < 32) {
    const first = tr.doc.firstChild;
    if (!first || first.type.name === "paragraph") return;
    if (first.type.name === "heading" || first.type.name === "code_block") {
      tr.setNodeMarkup(0, paragraph);
      return;
    }
    if (first.type.name === "blockquote") {
      const inner = first.child(0);
      const replacements =
        first.childCount > 1 ? [inner, first.copy(first.content.cut(inner.nodeSize))] : [inner];
      tr.replaceWith(0, first.nodeSize, Fragment.fromArray(replacements));
      continue;
    }
    if (first.type.name === "bullet_list" || first.type.name === "ordered_list") {
      const item = first.child(0);
      const replacements: PMNode[] = [];
      item.forEach((child) => {
        replacements.push(child);
      });
      if (first.childCount > 1) {
        replacements.push(first.type.create(first.attrs, first.content.cut(item.nodeSize)));
      }
      tr.replaceWith(0, first.nodeSize, Fragment.fromArray(replacements));
      continue;
    }
    return;
  }
}

/** Split a list item on plain Enter (e.g. touch keyboards), or exit the list on an empty item. */
export const splitMarkdownListItem: Command = (state, dispatch) => {
  const { $from, $to } = state.selection;
  if (!$from.sameParent($to) || $from.depth < 2) return false;
  const itemDepth = $from.depth - 1;
  const item = $from.node(itemDepth);
  if (item.type.name !== "list_item" || $from.parent.type.name !== "paragraph") return false;

  if (item.childCount === 1 && $from.parent.content.size === 0) {
    return liftListItemOut(state, dispatch, itemDepth);
  }
  if ($from.index(itemDepth) !== 0) return false;

  if (dispatch) {
    const tr = state.tr.deleteSelection();
    tr.split(tr.selection.from, 2);
    dispatch(tr.scrollIntoView());
  }
  return true;
};

function insertedTrailingBacktick(tr: Transaction): boolean {
  let matched = false;
  for (const step of tr.steps) {
    const slice = (step as { readonly slice?: unknown }).slice;
    if (!(slice instanceof Slice) || slice.content.size === 0) continue;
    const text = slice.content.textBetween(0, slice.content.size, "\n");
    if (text.endsWith("`")) matched = true;
    else if (text.length > 0) matched = false;
  }
  return matched;
}

/**
 * Convert three leading backticks typed at the start of a paragraph (or right after a
 * `hard_break`) into a `code_block`. Trailing text on the same logical line moves into
 * the code block as plain text, while lines after a following `hard_break` stay below it.
 */
export function tryConvertTripleBacktick(
  state: EditorState,
  originTr: Transaction,
): Transaction | null {
  if (!insertedTrailingBacktick(originTr)) return null;
  const { selection } = state;
  if (!selection.empty) return null;

  const { $from } = selection;
  const paragraph = $from.parent;
  if (paragraph.type.name !== "paragraph") return null;

  const codeBlockType = state.schema.nodes.code_block;
  const paragraphType = state.schema.nodes.paragraph;
  if (!codeBlockType || !paragraphType) return null;

  const caretOffset = $from.parentOffset;
  let prevBreakIndex = -1;
  let nextBreakIndex = -1;
  let beforeCaret = "";
  let sameLineTail = "";
  let nonTextBeforeCaret = false;
  let seenCaret = false;

  const children: PMNode[] = [];
  paragraph.forEach((child, offset, index) => {
    children.push(child);
    const endOffset = offset + child.nodeSize;
    if (!seenCaret) {
      if (child.type.name === "hard_break") {
        if (endOffset <= caretOffset) {
          prevBreakIndex = index;
          beforeCaret = "";
          nonTextBeforeCaret = false;
          return;
        }
        seenCaret = true;
        nextBreakIndex = index;
        return;
      }
      if (endOffset < caretOffset) {
        if (child.isText) beforeCaret += child.text ?? "";
        else nonTextBeforeCaret = true;
        return;
      }
      if (offset <= caretOffset && caretOffset <= endOffset) {
        seenCaret = true;
        if (child.isText) {
          const splitAt = caretOffset - offset;
          const text = child.text ?? "";
          beforeCaret += text.slice(0, splitAt);
          sameLineTail += text.slice(splitAt);
        } else {
          nonTextBeforeCaret = true;
        }
        return;
      }
    } else if (nextBreakIndex === -1) {
      if (child.type.name === "hard_break") {
        nextBreakIndex = index;
      } else if (child.isText) {
        sameLineTail += child.text ?? "";
      } else if (child.type.name === "reference_chip") {
        sameLineTail += String(child.attrs.clipboardText ?? "");
      } else {
        sameLineTail += child.textContent;
      }
    }
  });

  if (nonTextBeforeCaret || beforeCaret !== "```") return null;
  // Guard against splitting a 4+ backtick run when editing mid-sequence.
  if (sameLineTail.startsWith("`")) return null;

  const blocks: PMNode[] = [];
  let codeBlockOffset = 0;
  if (prevBreakIndex !== -1) {
    const beforeParagraph = paragraphType.create(null, children.slice(0, prevBreakIndex));
    blocks.push(beforeParagraph);
    codeBlockOffset = beforeParagraph.nodeSize;
  }
  const codeBlock = codeBlockType.create(
    { language: "" },
    sameLineTail ? state.schema.text(sameLineTail) : undefined,
  );
  blocks.push(codeBlock);
  if (nextBreakIndex !== -1) {
    blocks.push(paragraphType.create(null, children.slice(nextBreakIndex + 1)));
  }

  const fragment = Fragment.fromArray(blocks);
  const parentDepth = $from.depth - 1;
  const container = $from.node(parentDepth);
  const indexInContainer = $from.index(parentDepth);
  if (!container.canReplace(indexInContainer, indexInContainer + 1, fragment)) return null;

  const replaceStart = $from.before();
  const replaceEnd = $from.after();
  const tr = state.tr.replaceWith(replaceStart, replaceEnd, fragment);
  tr.setSelection(TextSelection.create(tr.doc, replaceStart + codeBlockOffset + 1));
  return tr.scrollIntoView();
}

/**
 * Exit a `code_block` downward on unmodified ArrowDown when the caret is on an empty
 * last line or at the very end of the block, appending a paragraph if it is the last block.
 */
export const exitCodeBlockDown: Command = (state, dispatch) => {
  const { selection } = state;
  if (!selection.empty) return false;
  const { $from } = selection;
  const parent = $from.parent;
  if (parent.type.name !== "code_block") return false;

  const text = parent.textContent;
  const afterCaret = text.slice($from.parentOffset);
  if (afterCaret.includes("\n")) return false;
  const lastLineEmpty = text.length === 0 || text.endsWith("\n");
  if (!lastLineEmpty && afterCaret.length > 0) return false;

  const parentDepth = $from.depth - 1;
  const container = $from.node(parentDepth);
  const indexInContainer = $from.index(parentDepth);
  const afterPos = $from.after();

  if (indexInContainer + 1 < container.childCount) {
    if (dispatch) {
      const target = Selection.near(state.doc.resolve(afterPos), 1);
      dispatch(state.tr.setSelection(target).scrollIntoView());
    }
    return true;
  }

  const paragraph = state.schema.nodes.paragraph;
  if (
    !paragraph ||
    !container.canReplaceWith(container.childCount, container.childCount, paragraph)
  ) {
    return false;
  }
  if (dispatch) {
    const tr = state.tr.insert(afterPos, paragraph.create());
    tr.setSelection(TextSelection.create(tr.doc, afterPos + 1));
    dispatch(tr.scrollIntoView());
  }
  return true;
};
