export interface SubagentThreadModel {
  model?: string;
  reasoningEffort?: string;
}

export interface RendererThreadRequestTarget {
  sendRequest(method: string, params: unknown): Promise<unknown> | unknown;
}

export type SubagentThreadStatus = "waiting" | "running" | "completed" | "failed" | "interrupted";

export interface SubagentThreadStatusResolver {
  get(threadId: string): SubagentThreadStatus | undefined;
  ensure(threadId: string): void;
  confirmTerminal?(threadId: string): void;
  refresh(): void;
  dispose(): void;
}

export interface SubagentThreadModelResolver {
  get(threadId: string): SubagentThreadModel | undefined;
  ensure(threadId: string): void;
  refresh(): void;
  dispose(): void;
}

interface RendererSubagentModelWindow {
  __codexhostDraftPrewarmPolicyV1?: {
    requestTarget?: () => unknown;
  };
}

export interface CreateSubagentThreadModelResolverOptions {
  read(threadId: string): Promise<SubagentThreadModel | null>;
  onUpdate(): void;
  maxAttempts?: number;
  retryDelayMs?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function threadFromReadResult(
  value: unknown,
  expectedThreadId?: string,
): Record<string, unknown> | null {
  if (!isRecord(value)) return null;
  const directThread = isRecord(value.thread) ? value.thread : null;
  const nestedThread =
    isRecord(value.result) && isRecord(value.result.thread) ? value.result.thread : null;
  const thread = directThread ?? nestedThread;
  if (!thread) return null;
  if (expectedThreadId && (!nonBlank(thread.id) || thread.id.trim() !== expectedThreadId)) {
    return null;
  }
  return thread;
}

export function rendererThreadRequestTarget(): RendererThreadRequestTarget | null {
  if (typeof window === "undefined") return null;
  const policy = (window as unknown as RendererSubagentModelWindow).__codexhostDraftPrewarmPolicyV1;
  if (typeof policy?.requestTarget !== "function") return null;
  try {
    const target = policy.requestTarget();
    return isRecord(target) && typeof target.sendRequest === "function"
      ? (target as unknown as RendererThreadRequestTarget)
      : null;
  } catch {
    return null;
  }
}

/** Parent Composer labels look like "BANK OF TOKEN · Grok 4.5", not a child Model id. */
export function isParentComposerModelLabel(model: string | undefined): boolean {
  const trimmed = model?.trim();
  if (!trimmed) return false;
  const head = trimmed.includes(" · ") ? (trimmed.split(" · ")[0]?.trim() ?? "") : trimmed;
  if (!head) return false;
  const slash = head.lastIndexOf("/");
  const modelHead = slash >= 0 ? head.slice(slash + 1) : head;
  if (/^(grok|gpt|o\d|claude|codex|gemini)/i.test(modelHead)) return false;
  return trimmed.includes(" · ");
}

export function isTerminalSubagentStatus(status: string | undefined): boolean {
  switch (status?.trim()) {
    case "done":
    case "completed":
    case "succeeded":
    case "failed":
    case "errored":
    case "interrupted":
    case "cancelled":
    case "canceled":
      return true;
    default:
      return false;
  }
}

function usableThreadModel(value: unknown): string | undefined {
  if (!nonBlank(value) || isParentComposerModelLabel(value)) return undefined;
  return value.trim();
}

export function subagentThreadModelFromReadResult(
  value: unknown,
  expectedThreadId?: string,
): SubagentThreadModel | null {
  const thread = threadFromReadResult(value, expectedThreadId);
  if (!thread) return null;
  const model =
    usableThreadModel(thread.spawnModel) ??
    usableThreadModel(thread.model) ??
    usableThreadModel(thread.modelLabel) ??
    usableThreadModel(thread.latestModel) ??
    usableThreadModel(thread.resolvedModelLabel);
  const reasoningEffort =
    usableThreadModel(thread.reasoningEffort) ?? usableThreadModel(thread.latestReasoningEffort);
  if (!model && !reasoningEffort) return null;
  return {
    ...(model ? { model } : {}),
    ...(reasoningEffort ? { reasoningEffort } : {}),
  };
}

export async function readSubagentThreadModelFromTarget(
  target: RendererThreadRequestTarget,
  threadId: string,
): Promise<SubagentThreadModel | null> {
  const result = await target.sendRequest("thread/read", {
    threadId,
    includeTurns: false,
  });
  return subagentThreadModelFromReadResult(result, threadId);
}

export async function readRendererSubagentThreadModel(
  threadId: string,
): Promise<SubagentThreadModel | null> {
  const target = rendererThreadRequestTarget();
  if (!target) return null;
  return readSubagentThreadModelFromTarget(target, threadId);
}

export function subagentStatusFromReadResult(
  value: unknown,
  expectedThreadId: string,
): SubagentThreadStatus | null {
  const thread = threadFromReadResult(value, expectedThreadId);
  if (!thread) return null;
  const threadStatus =
    isRecord(thread.status) && nonBlank(thread.status.type)
      ? thread.status.type.trim()
      : nonBlank(thread.status)
        ? thread.status.trim()
        : undefined;
  if (threadStatus === "systemError" || threadStatus === "failed" || threadStatus === "errored") {
    return "failed";
  }
  if (
    threadStatus === "interrupted" ||
    threadStatus === "cancelled" ||
    threadStatus === "canceled"
  ) {
    return "interrupted";
  }
  const turns = Array.isArray(thread.turns) ? thread.turns : [];
  const lastTurn = [...turns].reverse().find(isRecord);
  const turnStatus = lastTurn && nonBlank(lastTurn.status) ? lastTurn.status.trim() : undefined;
  if (turnStatus === "completed" || turnStatus === "succeeded" || turnStatus === "done") {
    return "completed";
  }
  if (turnStatus === "failed" || turnStatus === "errored") return "failed";
  if (turnStatus === "interrupted" || turnStatus === "cancelled" || turnStatus === "canceled") {
    return "interrupted";
  }
  if (
    turnStatus === "inProgress" ||
    turnStatus === "running" ||
    turnStatus === "active" ||
    turnStatus === "working"
  ) {
    return "running";
  }
  if (turnStatus === "pending" || turnStatus === "queued" || turnStatus === "waiting") {
    return "waiting";
  }
  if (threadStatus === "completed" || threadStatus === "done") return "completed";
  if (threadStatus === "active" || threadStatus === "running" || threadStatus === "working") {
    return "running";
  }
  if (threadStatus === "waiting" || threadStatus === "pending") return "waiting";
  return null;
}

export async function readRendererSubagentStatus(
  threadId: string,
): Promise<SubagentThreadStatus | null> {
  const target = rendererThreadRequestTarget();
  if (!target) return null;
  const result = await target.sendRequest("thread/read", {
    threadId,
    includeTurns: true,
  });
  return subagentStatusFromReadResult(result, threadId);
}

function isCompleteThreadModel(model: SubagentThreadModel | undefined): boolean {
  return Boolean(model?.model && (model.reasoningEffort || model.model.includes(" · ")));
}

export function createSubagentThreadModelResolver(
  options: CreateSubagentThreadModelResolverOptions,
): SubagentThreadModelResolver {
  const models = new Map<string, SubagentThreadModel>();
  const pending = new Set<string>();
  const attempts = new Map<string, number>();
  const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const maxAttempts = options.maxAttempts ?? 3;
  const retryDelayMs = options.retryDelayMs ?? 1_000;
  let disposed = false;

  const scheduleRetry = (threadId: string, attempt: number): void => {
    if (disposed || attempt >= maxAttempts || retryTimers.has(threadId)) return;
    retryTimers.set(
      threadId,
      setTimeout(() => {
        retryTimers.delete(threadId);
        ensure(threadId);
      }, retryDelayMs),
    );
  };

  const ensure = (threadId: string): void => {
    if (
      disposed ||
      !threadId ||
      isCompleteThreadModel(models.get(threadId)) ||
      pending.has(threadId) ||
      retryTimers.has(threadId)
    ) {
      return;
    }
    const attempt = (attempts.get(threadId) ?? 0) + 1;
    if (attempt > maxAttempts) return;
    attempts.set(threadId, attempt);
    pending.add(threadId);
    void options
      .read(threadId)
      .then(
        (snapshot) => {
          if (disposed) return;
          if (snapshot) {
            const existing = models.get(threadId);
            const nextModel = snapshot.model ?? existing?.model;
            const nextReasoningEffort = snapshot.reasoningEffort ?? existing?.reasoningEffort;
            const merged: SubagentThreadModel = {
              ...(nextModel ? { model: nextModel } : {}),
              ...(nextReasoningEffort ? { reasoningEffort: nextReasoningEffort } : {}),
            };
            const changed =
              merged.model !== existing?.model ||
              merged.reasoningEffort !== existing?.reasoningEffort;
            models.set(threadId, merged);
            if (isCompleteThreadModel(merged)) {
              attempts.delete(threadId);
            } else {
              scheduleRetry(threadId, attempt);
            }
            if (changed) options.onUpdate();
            return;
          }
          scheduleRetry(threadId, attempt);
        },
        () => {
          scheduleRetry(threadId, attempt);
        },
      )
      .finally(() => {
        pending.delete(threadId);
      });
  };

  return {
    get(threadId) {
      return models.get(threadId);
    },
    ensure,
    refresh() {
      if (disposed) return;
      for (const threadId of new Set([...attempts.keys(), ...models.keys()])) {
        if (
          isCompleteThreadModel(models.get(threadId)) ||
          pending.has(threadId) ||
          retryTimers.has(threadId)
        ) {
          continue;
        }
        attempts.delete(threadId);
        ensure(threadId);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const timer of retryTimers.values()) clearTimeout(timer);
      retryTimers.clear();
      pending.clear();
      attempts.clear();
      models.clear();
    },
  };
}

export function createSubagentThreadStatusResolver(options: {
  read(threadId: string): Promise<SubagentThreadStatus | null>;
  onUpdate(): void;
  maxAttempts?: number;
  retryDelayMs?: number;
}): SubagentThreadStatusResolver {
  const statuses = new Map<string, SubagentThreadStatus>();
  const pending = new Set<string>();
  const attempts = new Map<string, number>();
  const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const terminalConfirmed = new Set<string>();
  const maxAttempts = options.maxAttempts ?? 3;
  const retryDelayMs = options.retryDelayMs ?? 1_500;
  let disposed = false;

  const clearRetryTimer = (threadId: string): void => {
    const timer = retryTimers.get(threadId);
    if (timer !== undefined) {
      clearTimeout(timer);
      retryTimers.delete(threadId);
    }
  };

  const scheduleRetry = (threadId: string, attempt: number): void => {
    if (disposed || attempt >= maxAttempts || retryTimers.has(threadId)) return;
    retryTimers.set(
      threadId,
      setTimeout(() => {
        retryTimers.delete(threadId);
        ensure(threadId);
      }, retryDelayMs),
    );
  };

  const runRead = (threadId: string, attempt: number, allowRetry: boolean): void => {
    pending.add(threadId);
    void options
      .read(threadId)
      .then((status) => {
        if (disposed) return;
        if (!status) {
          if (allowRetry) scheduleRetry(threadId, attempt);
          return;
        }
        const previous = statuses.get(threadId);
        statuses.set(threadId, status);
        if (isTerminalSubagentStatus(status)) {
          attempts.delete(threadId);
          clearRetryTimer(threadId);
        } else if (allowRetry) {
          scheduleRetry(threadId, attempt);
        }
        if (status !== previous) options.onUpdate();
      })
      .catch(() => {
        if (allowRetry) scheduleRetry(threadId, attempt);
      })
      .finally(() => {
        pending.delete(threadId);
      });
  };

  const ensure = (threadId: string): void => {
    const current = statuses.get(threadId);
    if (
      disposed ||
      !threadId ||
      pending.has(threadId) ||
      retryTimers.has(threadId) ||
      isTerminalSubagentStatus(current)
    ) {
      return;
    }
    const attempt = (attempts.get(threadId) ?? 0) + 1;
    if (attempt > maxAttempts) return;
    attempts.set(threadId, attempt);
    runRead(threadId, attempt, true);
  };

  const confirmTerminal = (threadId: string): void => {
    const current = statuses.get(threadId);
    if (
      disposed ||
      !threadId ||
      pending.has(threadId) ||
      terminalConfirmed.has(threadId) ||
      isTerminalSubagentStatus(current)
    ) {
      return;
    }
    terminalConfirmed.add(threadId);
    clearRetryTimer(threadId);
    runRead(threadId, maxAttempts, false);
  };

  return {
    get(threadId) {
      return statuses.get(threadId);
    },
    ensure,
    confirmTerminal,
    refresh() {
      if (disposed) return;
      for (const threadId of new Set([...statuses.keys(), ...attempts.keys()])) {
        const status = statuses.get(threadId);
        if (
          isTerminalSubagentStatus(status) ||
          pending.has(threadId) ||
          retryTimers.has(threadId)
        ) {
          continue;
        }
        attempts.delete(threadId);
        terminalConfirmed.delete(threadId);
        ensure(threadId);
      }
    },
    dispose() {
      disposed = true;
      for (const timer of retryTimers.values()) clearTimeout(timer);
      retryTimers.clear();
      statuses.clear();
      attempts.clear();
      terminalConfirmed.clear();
      pending.clear();
    },
  };
}
