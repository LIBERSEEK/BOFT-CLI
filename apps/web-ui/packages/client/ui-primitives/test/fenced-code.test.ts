// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fenceForCodeBody,
  fencedCodeClose,
  fencedCodeOpen,
  parseFencedCodeBlocks,
  trimCodeAdjacentNewlines,
} from "../src/fenced-code.ts";
import { projectUserText } from "../src/user-text.tsx";

describe("fenced-code parser and formatter", () => {
  it.each([
    { code: "", language: "", expected: "```\n```" },
    { code: "TEST", language: "", expected: "```\nTEST\n```" },
    { code: "a\nb", language: "ts", expected: "```ts\na\nb\n```" },
    { code: "a\n", language: "", expected: "```\na\n\n```" },
    { code: "\n", language: "", expected: "```\n\n\n```" },
    { code: "has ``` inside", language: "md", expected: "````md\nhas ``` inside\n````" },
  ])("round-trips fenced code body ($expected)", ({ code, language, expected }) => {
    const fence = fenceForCodeBody(code);
    const serialized = `${fencedCodeOpen(language, fence)}${code}${fencedCodeClose(code, fence)}`;
    expect(serialized).toBe(expected);
    const parts = parseFencedCodeBlocks(serialized);
    expect(parts).toEqual([
      { kind: "code", language, code, fence, start: 0, end: serialized.length },
    ]);
  });

  it("keeps unclosed fences as plain text and partitions contiguous ranges", () => {
    const unclosed = "before\n```ts\nconst x = 1;";
    expect(parseFencedCodeBlocks(unclosed)).toEqual([
      { kind: "text", text: unclosed, start: 0, end: unclosed.length },
    ]);

    const mixed = "hi\n```\nA\n```\n```\nB\n```\nbye";
    const parts = parseFencedCodeBlocks(mixed);
    expect(parts.map((p) => p.kind)).toEqual(["text", "code", "text", "code", "text"]);
    expect(parts.map((p) => mixed.slice(p.start, p.end)).join("")).toBe(mixed);
    expect(trimCodeAdjacentNewlines("\n", true, true)).toBeNull();
    expect(trimCodeAdjacentNewlines("\n\n", true, true)).toEqual({ text: "", leadingTrimmed: 1 });
  });
});

describe("projectUserText fenced code rendering", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("renders recessed code blocks only when fencedCode is enabled and keeps inner tokens literal", () => {
    const text =
      "看下 @src/app.ts\n```ts\nconst url = 'https://example.com'; // /plan @foo/bar.ts\n```\n谢谢";

    act(() => {
      root.render(
        createElement(
          "div",
          null,
          projectUserText(text, [], ["plan"], "skill", undefined, true, false),
        ),
      );
    });
    expect(container.querySelector("[data-user-code-block]")).toBeNull();

    act(() => {
      root.render(
        createElement(
          "div",
          null,
          projectUserText(text, [], ["plan"], "skill", undefined, true, true),
        ),
      );
    });
    const block = container.querySelector("[data-user-code-block]");
    expect(block).not.toBeNull();
    expect(block?.getAttribute("data-language")).toBe("ts");
    expect(block?.querySelector("code")?.textContent).toBe(
      "const url = 'https://example.com'; // /plan @foo/bar.ts",
    );
    expect(block?.querySelector("a, [data-ref-chip]")).toBeNull();
    // Outside prose keeps its file reference chip.
    expect(container.querySelectorAll("[data-ref-chip='file']").length).toBe(1);
  });
});
