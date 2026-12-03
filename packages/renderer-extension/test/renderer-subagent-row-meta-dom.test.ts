// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  SUBAGENT_ROW_META_ATTRIBUTE,
  decorateSubagentRow,
  installRendererSubagentRowMeta,
} from "../src/renderer-subagent-row-meta.js";
import {
  createSubagentThreadModelResolver,
  createSubagentThreadStatusResolver,
} from "../src/renderer-subagent-thread-model.js";

function createSubagentButton(backgroundAgent: Record<string, unknown>): {
  button: HTMLButtonElement;
  label: HTMLSpanElement;
  setBackgroundAgent(next: Record<string, unknown>): void;
} {
  const button = document.createElement("button");
  button.setAttribute("data-slot", "thread-summary-panel-item-button");

  const label = document.createElement("span");
  label.setAttribute("data-slot", "thread-summary-panel-item-label");
  label.textContent = String(backgroundAgent.displayName ?? "");
  button.append(label);

  const labelChildFiber: Record<string, unknown> = {
    memoizedProps: { backgroundAgent },
  };
  const buttonFiber: Record<string, unknown> = {
    memoizedProps: {},
    child: labelChildFiber,
  };
  Object.defineProperty(button, "__reactFiber$test", {
    value: buttonFiber,
    configurable: true,
  });

  return {
    button,
    label,
    setBackgroundAgent(next) {
      labelChildFiber.memoizedProps = { backgroundAgent: next };
    },
  };
}

describe("renderer subagent row meta DOM decoration", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    delete (window as unknown as Record<string, unknown>).__codexhostDraftPrewarmPolicyV1;
    vi.useRealTimers();
  });

  it("renders Antigravity Gemini model, effort, and terminal status transitions without getting stuck on running", async () => {
    vi.useFakeTimers();
    const { button, setBackgroundAgent } = createSubagentButton({
      conversationId: "agy-sub-1",
      displayName: "Codebase Researcher",
      status: "active",
      agentRole: "research",
    });
    document.body.append(button);

    const modelResolver = createSubagentThreadModelResolver({
      read: vi.fn().mockResolvedValue({ model: "gemini-4-neon", reasoningEffort: "xhigh" }),
      onUpdate: () => {
        decorateSubagentRow(button, modelResolver, statusResolver);
      },
    });
    const statusResolver = createSubagentThreadStatusResolver({
      read: vi.fn().mockResolvedValueOnce("running").mockResolvedValueOnce("completed"),
      onUpdate: () => {
        decorateSubagentRow(button, modelResolver, statusResolver);
      },
      maxAttempts: 1,
      retryDelayMs: 5_000,
    });

    try {
      expect(decorateSubagentRow(button, modelResolver, statusResolver)).toBe(true);
      expect(button.querySelector(`[${SUBAGENT_ROW_META_ATTRIBUTE}]`)?.textContent).toBe("进行中");

      await vi.advanceTimersByTimeAsync(0);
      expect(button.querySelector(`[${SUBAGENT_ROW_META_ATTRIBUTE}]`)?.textContent).toBe(
        "进行中 · Gemini 4 Neon · xHigh",
      );

      // Fiber transitions to terminal "done" even while cached statusResolver still had "running".
      setBackgroundAgent({
        conversationId: "agy-sub-1",
        displayName: "Codebase Researcher",
        status: "done",
        agentRole: "research",
      });
      decorateSubagentRow(button, modelResolver, statusResolver);
      expect(button.querySelector(`[${SUBAGENT_ROW_META_ATTRIBUTE}]`)?.textContent).toBe(
        "已完成 · Gemini 4 Neon · xHigh",
      );

      await vi.advanceTimersByTimeAsync(0);
      expect(button.querySelector(`[${SUBAGENT_ROW_META_ATTRIBUTE}]`)?.textContent).toBe(
        "已完成 · Gemini 4 Neon · xHigh",
      );
    } finally {
      modelResolver.dispose();
      statusResolver.dispose();
    }
  });

  it("decorates subagent buttons via installRendererSubagentRowMeta and cleans up on dispose", async () => {
    vi.useFakeTimers();
    const sendRequest = vi.fn(async (_method: string, params: { includeTurns?: boolean }) => {
      if (params.includeTurns) {
        return {
          thread: {
            id: "agy-sub-2",
            status: { type: "idle" },
            turns: [{ status: "interrupted" }],
          },
        };
      }
      return {
        thread: {
          id: "agy-sub-2",
          model: "claude-sonnet-4-6",
          reasoningEffort: "high",
        },
      };
    });
    (window as unknown as Record<string, unknown>).__codexhostDraftPrewarmPolicyV1 = {
      requestTarget: () => ({ sendRequest }),
    };

    const { button, label } = createSubagentButton({
      conversationId: "agy-sub-2",
      displayName: "Verifier",
      status: "active",
    });
    const { button: officialButton } = createSubagentButton({
      conversationId: "codex-sub-1",
      displayName: "Official subagent",
      status: "done",
    });
    document.body.append(button, officialButton);

    const ownershipClient = {
      inspectThread: vi.fn().mockImplementation(async ({ threadId }) => ({
        owner: threadId === "agy-sub-2" ? "external" : "codex",
      })),
    };
    const installed = installRendererSubagentRowMeta(document, () => ownershipClient);
    try {
      await vi.advanceTimersByTimeAsync(260);
      await vi.advanceTimersByTimeAsync(260);
      await vi.advanceTimersByTimeAsync(260);
      expect(button.querySelector(`[${SUBAGENT_ROW_META_ATTRIBUTE}]`)?.textContent).toBe(
        "已中断 · Claude Sonnet 4.6 · High",
      );
      expect(label.parentElement).toBe(button);
      expect(label.nextElementSibling?.hasAttribute(SUBAGENT_ROW_META_ATTRIBUTE)).toBe(true);
      expect(officialButton.querySelector(`[${SUBAGENT_ROW_META_ATTRIBUTE}]`)).toBeNull();
    } finally {
      installed.dispose();
    }
    expect(button.querySelector(`[${SUBAGENT_ROW_META_ATTRIBUTE}]`)).toBeNull();
  });
});
