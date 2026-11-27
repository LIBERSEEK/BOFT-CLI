import { describe, expect, it, vi } from "vitest";

import {
  formatSubagentRowMeta,
  installRendererSubagentRowMeta,
  isParentComposerModelLabel,
  prettySubagentEffort,
  prettySubagentModel,
  prettySubagentStatus,
  subagentRowMetaFromProps,
  withResolvedThreadModel,
} from "../src/renderer-subagent-row-meta.js";
import {
  createSubagentThreadModelResolver,
  createSubagentThreadStatusResolver,
  isParentComposerModelLabel as isThreadParentComposerModelLabel,
  subagentStatusFromReadResult,
  subagentThreadModelFromReadResult,
} from "../src/renderer-subagent-thread-model.js";

describe("renderer subagent row meta", () => {
  it("formats status, model, and effort for an existing row", () => {
    expect(prettySubagentStatus("running")).toBe("进行中");
    expect(prettySubagentStatus("completed")).toBe("已完成");
    expect(prettySubagentModel("grok-4.6")).toBe("Grok 4.6");
    expect(
      formatSubagentRowMeta({
        displayName: "Inspect implementation",
        status: "completed",
        model: "grok-4.6",
        reasoningEffort: "high",
      }),
    ).toBe("已完成 · Grok 4.6 · High");
  });

  it("reads collab item model and status from Fiber props", () => {
    expect(
      subagentRowMetaFromProps({
        displayName: "Inspect implementation",
        conversationId: "child-1",
        item: {
          type: "collabAgentToolCall",
          tool: "spawnAgent",
          model: "Grok 4.6",
          reasoningEffort: "high",
          receiverThreadIds: ["child-1"],
          agentsStates: { "child-1": { status: "completed", message: "done" } },
        },
      }),
    ).toEqual({
      displayName: "Inspect implementation",
      conversationId: "child-1",
      model: "Grok 4.6",
      reasoningEffort: "high",
      status: "completed",
    });
  });

  it("ignores the parent Composer brand Model on official rows", () => {
    expect(isParentComposerModelLabel("BANK OF TOKEN · Grok 4.5")).toBe(true);
    expect(isParentComposerModelLabel("Grok 4.6 · High")).toBe(false);
    expect(prettySubagentModel("BANK OF TOKEN · Grok 4.5")).toBe("");
    expect(
      formatSubagentRowMeta({
        displayName: "List repo root files",
        status: "completed",
        model: "BANK OF TOKEN · Grok 4.5",
        reasoningEffort: "high",
      }),
    ).toBe("已完成 · High");
    expect(
      subagentRowMetaFromProps({
        displayName: "List repo root files",
        conversationId: "child-1",
        model: "BANK OF TOKEN · Grok 4.5",
        thread: { id: "parent-thread", model: "BANK OF TOKEN · Grok 4.5" },
        item: {
          type: "collabAgentToolCall",
          tool: "spawnAgent",
          model: "Grok 4.6",
          reasoningEffort: "high",
          receiverThreadIds: ["child-1"],
          agentsStates: { "child-1": { status: "completed", message: "done" } },
        },
      }),
    ).toEqual({
      displayName: "List repo root files",
      conversationId: "child-1",
      model: "Grok 4.6",
      reasoningEffort: "high",
      status: "completed",
    });
    expect(
      formatSubagentRowMeta({
        displayName: "List repo root files",
        status: "completed",
        model: "Grok 4.6",
        reasoningEffort: "high",
      }),
    ).toBe("已完成 · Grok 4.6 · High");
  });

  it("fills missing model from the exact child Thread", () => {
    const row = withResolvedThreadModel(
      { displayName: "Explore", conversationId: "child-1", status: "running" },
      { model: "gpt-5.3-codex", reasoningEffort: "xhigh" },
    );
    expect(row).toMatchObject({
      model: "gpt-5.3-codex",
      reasoningEffort: "xhigh",
    });
    expect(
      withResolvedThreadModel(
        {
          displayName: "Explore",
          conversationId: "child-1",
          status: "completed",
          model: "BANK OF TOKEN · Grok 4.5",
        },
        { model: "Grok 4.6", reasoningEffort: "high" },
      ),
    ).toMatchObject({
      model: "Grok 4.6",
      reasoningEffort: "high",
    });
    expect(
      subagentThreadModelFromReadResult(
        { thread: { id: "child-1", model: "gpt-5.3-codex", reasoningEffort: "xhigh" } },
        "child-1",
      ),
    ).toEqual({ model: "gpt-5.3-codex", reasoningEffort: "xhigh" });
    expect(
      subagentThreadModelFromReadResult(
        { thread: { id: "child-1", model: "grok-4.6", reasoningEffort: "high" } },
        "child-1",
      ),
    ).toEqual({ model: "grok-4.6", reasoningEffort: "high" });
    expect(
      subagentThreadModelFromReadResult(
        {
          thread: {
            id: "child-1",
            latestModel: "BANK OF TOKEN · Grok 4.5",
            model: "grok-4.6",
            reasoningEffort: "high",
          },
        },
        "child-1",
      ),
    ).toEqual({ model: "grok-4.6", reasoningEffort: "high" });
    expect(
      formatSubagentRowMeta({
        displayName: "List repo root files",
        status: "completed",
        agentRole: "explore",
        model: "grok-4.6",
        reasoningEffort: "high",
      }),
    ).toBe("已完成 · Grok 4.6 · High");
    expect(
      formatSubagentRowMeta({
        displayName: "List repo root files",
        status: "completed",
        agentRole: "explore",
      }),
    ).toBe("已完成");
  });

  it("recognizes Gemini and Claude child model labels and formats kebab-case slugs", () => {
    expect(isParentComposerModelLabel).toBe(isThreadParentComposerModelLabel);
    expect(isParentComposerModelLabel("Gemini 4 Neon · xHigh")).toBe(false);
    expect(isParentComposerModelLabel("Gemini 2.5 Pro · High")).toBe(false);
    expect(isParentComposerModelLabel("Claude Sonnet 4.6 · High")).toBe(false);
    expect(isParentComposerModelLabel("google/gemini-2.5-pro · High")).toBe(false);
    expect(isParentComposerModelLabel("Antigravity · Gemini 4 Neon")).toBe(true);

    expect(prettySubagentModel("gemini-4-neon")).toBe("Gemini 4 Neon");
    expect(prettySubagentModel("gemini-2.5-pro")).toBe("Gemini 2.5 Pro");
    expect(prettySubagentModel("gemini-3-flash")).toBe("Gemini 3 Flash");
    expect(prettySubagentModel("google/gemini-2.5-flash-lite")).toBe("Gemini 2.5 Flash Lite");
    expect(prettySubagentModel("Gemini 4 Neon · xHigh")).toBe("Gemini 4 Neon · xHigh");

    expect(prettySubagentModel("claude-sonnet-4-6")).toBe("Claude Sonnet 4.6");
    expect(prettySubagentModel("claude-opus-4-6")).toBe("Claude Opus 4.6");
    expect(prettySubagentModel("claude-3-7-sonnet-20250219")).toBe("Claude 3.7 Sonnet");
    expect(prettySubagentModel("anthropic/claude-opus-4-6")).toBe("Claude Opus 4.6");
    expect(prettySubagentModel("gpt-5.3-codex")).toBe("GPT-5.3 Codex");

    expect(prettySubagentEffort("xhigh")).toBe("xHigh");
    expect(prettySubagentEffort("high")).toBe("High");
    expect(prettySubagentStatus("inProgress")).toBe("进行中");
    expect(prettySubagentStatus("queued")).toBe("等待中");
    expect(prettySubagentStatus("succeeded")).toBe("已完成");
    expect(prettySubagentStatus("failed")).toBe("失败");
    expect(prettySubagentStatus("cancelled")).toBe("已中断");

    expect(
      formatSubagentRowMeta({
        displayName: "Inspect Antigravity panel",
        status: "active",
        model: "gemini-4-neon",
        reasoningEffort: "xhigh",
      }),
    ).toBe("进行中 · Gemini 4 Neon · xHigh");
    expect(
      formatSubagentRowMeta({
        displayName: "Inspect Antigravity panel",
        status: "completed",
        model: "Gemini 4 Neon · xHigh",
        reasoningEffort: "xhigh",
      }),
    ).toBe("已完成 · Gemini 4 Neon · xHigh");
    expect(
      formatSubagentRowMeta({
        displayName: "Review diff",
        status: "waiting",
        model: "claude-sonnet-4-6",
        reasoningEffort: "high",
      }),
    ).toBe("等待中 · Claude Sonnet 4.6 · High");
  });

  it("extracts Antigravity / Gemini child model and status from Fiber props and thread/read", () => {
    expect(
      subagentRowMetaFromProps({
        backgroundAgent: {
          conversationId: "agy-child-1",
          displayName: "Codebase Researcher",
          status: "active",
          model: "Gemini 4 Neon · xHigh",
          agentRole: "research",
        },
      }),
    ).toEqual({
      conversationId: "agy-child-1",
      displayName: "Codebase Researcher",
      status: "active",
      model: "Gemini 4 Neon · xHigh",
      agentRole: "research",
    });

    expect(
      subagentThreadModelFromReadResult(
        {
          thread: {
            id: "agy-child-1",
            resolvedModelLabel: "Gemini 4 Neon · xHigh",
          },
        },
        "agy-child-1",
      ),
    ).toEqual({ model: "Gemini 4 Neon · xHigh" });

    expect(
      subagentThreadModelFromReadResult(
        {
          thread: {
            id: "agy-child-2",
            model: "claude-opus-4-6",
            reasoningEffort: "high",
          },
        },
        "agy-child-2",
      ),
    ).toEqual({ model: "claude-opus-4-6", reasoningEffort: "high" });

    expect(
      subagentStatusFromReadResult(
        {
          thread: {
            id: "agy-child-1",
            status: { type: "idle" },
            turns: [{ status: "completed" }],
          },
        },
        "agy-child-1",
      ),
    ).toBe("completed");

    expect(
      subagentStatusFromReadResult(
        {
          thread: {
            id: "agy-child-1",
            status: { type: "systemError" },
            turns: [],
          },
        },
        "agy-child-1",
      ),
    ).toBe("failed");
  });

  it("retries partial model snapshots and confirms terminal status without noisy polling", async () => {
    vi.useFakeTimers();
    try {
      const modelUpdates = vi.fn();
      const readModel = vi
        .fn()
        .mockResolvedValueOnce({ model: "gemini-4-neon" })
        .mockResolvedValueOnce({ model: "gemini-4-neon", reasoningEffort: "xhigh" });
      const modelResolver = createSubagentThreadModelResolver({
        read: readModel,
        onUpdate: modelUpdates,
        retryDelayMs: 500,
      });

      modelResolver.ensure("child-1");
      await vi.advanceTimersByTimeAsync(0);
      expect(modelResolver.get("child-1")).toEqual({ model: "gemini-4-neon" });
      expect(modelUpdates).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(500);
      expect(modelResolver.get("child-1")).toEqual({
        model: "gemini-4-neon",
        reasoningEffort: "xhigh",
      });
      expect(modelUpdates).toHaveBeenCalledTimes(2);
      modelResolver.dispose();

      const statusUpdates = vi.fn();
      const readStatus = vi
        .fn()
        .mockResolvedValueOnce("running")
        .mockResolvedValueOnce("running")
        .mockResolvedValueOnce("failed");
      const statusResolver = createSubagentThreadStatusResolver({
        read: readStatus,
        onUpdate: statusUpdates,
        maxAttempts: 2,
        retryDelayMs: 1_000,
      });

      statusResolver.ensure("child-2");
      await vi.advanceTimersByTimeAsync(0);
      expect(statusResolver.get("child-2")).toBe("running");
      expect(statusUpdates).toHaveBeenCalledTimes(1);

      // Re-calling ensure while retry timer is pending does not burn extra attempts.
      statusResolver.ensure("child-2");
      expect(readStatus).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(1_000);
      expect(readStatus).toHaveBeenCalledTimes(2);
      // Unchanged status does not trigger redundant onUpdate.
      expect(statusUpdates).toHaveBeenCalledTimes(1);

      // Fiber transitions to terminal ("done") -> confirmTerminal runs once to catch failed/interrupted.
      statusResolver.confirmTerminal?.("child-2");
      await vi.advanceTimersByTimeAsync(0);
      expect(statusResolver.get("child-2")).toBe("failed");
      expect(statusUpdates).toHaveBeenCalledTimes(2);
      statusResolver.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not scan DOM when Element is unavailable", () => {
    const installed = installRendererSubagentRowMeta();
    installed.refresh();
    installed.dispose();
  });
});
