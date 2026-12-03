import { hostThreadIdSchema } from "@codexhost/shared-contracts";

import {
  createSubagentThreadModelResolver,
  createSubagentThreadStatusResolver,
  isParentComposerModelLabel,
  isTerminalSubagentStatus,
  readRendererSubagentStatus,
  readRendererSubagentThreadModel,
  type SubagentThreadModel,
  type SubagentThreadModelResolver,
  type SubagentThreadStatus,
  type SubagentThreadStatusResolver,
} from "./renderer-subagent-thread-model.js";
import type { RendererModelClient } from "./renderer-model-client.js";

export { isParentComposerModelLabel };

export const SUBAGENT_ROW_META_ATTRIBUTE = "data-codexhost-subagent-meta";
export const SUBAGENT_ITEM_BUTTON_SELECTOR = 'button[data-slot="thread-summary-panel-item-button"]';
export const SUBAGENT_ITEM_LABEL_SELECTOR = '[data-slot="thread-summary-panel-item-label"]';

export interface SubagentRowMeta {
  displayName: string;
  spawnModel?: string;
  model?: string;
  reasoningEffort?: string;
  agentRole?: string;
  status?: string;
  conversationId?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isDomElement(value: unknown): value is Element {
  return typeof Element !== "undefined" && value instanceof Element;
}

function isHtmlElement(value: unknown): value is HTMLElement {
  return typeof HTMLElement !== "undefined" && value instanceof HTMLElement;
}

function usableModel(value: unknown): string | undefined {
  if (!nonBlank(value) || isParentComposerModelLabel(value)) return undefined;
  return value.trim();
}

export function prettySubagentStatus(status: string | undefined): string | undefined {
  switch (status?.trim()) {
    case "active":
    case "inProgress":
    case "running":
    case "working":
      return "进行中";
    case "waiting":
    case "pending":
    case "pendingInit":
    case "queued":
      return "等待中";
    case "done":
    case "completed":
    case "succeeded":
      return "已完成";
    case "failed":
    case "errored":
      return "失败";
    case "interrupted":
    case "cancelled":
    case "canceled":
      return "已中断";
    default:
      return undefined;
  }
}

export function prettySubagentEffort(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  const lower = trimmed.toLowerCase();
  if (lower === "xhigh") return "xHigh";
  if (lower === "ultra") return "超高";
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function formatGeminiModel(id: string): string {
  return id
    .split(/[-_\s]+/u)
    .filter(Boolean)
    .map((token) =>
      /^\d/u.test(token) ? token : `${token[0]?.toUpperCase() ?? ""}${token.slice(1)}`,
    )
    .join(" ");
}

function formatClaudeModel(id: string): string {
  const tokens = id.split(/[-_\s]+/u).filter(Boolean);
  if (tokens.length > 1 && /^\d{8}$/u.test(tokens[tokens.length - 1] ?? "")) {
    tokens.pop();
  }
  const formatted: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index] ?? "";
    const next = tokens[index + 1];
    if (/^\d{1,2}$/u.test(token) && next && /^\d{1,2}$/u.test(next)) {
      formatted.push(`${token}.${next}`);
      index += 1;
      continue;
    }
    if (/^\d/u.test(token)) {
      formatted.push(token);
      continue;
    }
    formatted.push(`${token[0]?.toUpperCase() ?? ""}${token.slice(1)}`);
  }
  return formatted.join(" ");
}

export function prettySubagentModel(model: string): string {
  const trimmed = model.trim();
  if (!trimmed || isParentComposerModelLabel(trimmed)) return "";
  if (trimmed.includes(" · ")) return trimmed;
  const slash = trimmed.lastIndexOf("/");
  const id = slash >= 0 ? trimmed.slice(slash + 1) : trimmed;
  const lower = id.trimStart().toLowerCase();
  if (lower.startsWith("grok")) {
    return id
      .replace(/^grok[-_]?/iu, "Grok ")
      .replace(/\s+/gu, " ")
      .trim();
  }
  if (lower.startsWith("gemini")) {
    return formatGeminiModel(id);
  }
  if (lower.startsWith("claude")) {
    return formatClaudeModel(id);
  }
  if (!lower.startsWith("gpt")) return trimmed;
  const joiner = /^gpt-\d/iu.test(id.trimStart()) ? " " : "-";
  return id
    .split(/(\s+)/u)
    .map((part) => {
      if (part.trim().length === 0) return part;
      return part
        .split("-")
        .map((token, index) => {
          if (token.toLowerCase() === "gpt") return "GPT";
          if (token.toLowerCase() === "oai") return "OAI";
          if (index > 0 && token.length > 0) {
            return `${token[0]?.toUpperCase() ?? ""}${token.slice(1)}`;
          }
          return token;
        })
        .join(joiner)
        .replace(/^GPT (?=\d)/u, "GPT-");
    })
    .join("");
}

function includesEffort(label: string, effort: string): boolean {
  return new RegExp(`(?:^|·\\s*)${effort.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}$`, "iu").test(
    label,
  );
}

export function formatSubagentRowMeta(row: SubagentRowMeta): string | undefined {
  const raw = usableModel(row.spawnModel) ?? usableModel(row.model) ?? "";
  const model = raw ? prettySubagentModel(raw) : "";
  const effort = prettySubagentEffort(row.reasoningEffort);
  const modelLine =
    model && effort && !includesEffort(model, effort) ? `${model} · ${effort}` : model || effort;
  const parts = [prettySubagentStatus(row.status), modelLine].filter(
    (value): value is string => typeof value === "string" && value.length > 0,
  );
  return parts.length > 0 ? parts.join(" · ") : undefined;
}

function contribute(
  target: Partial<SubagentRowMeta>,
  source: Record<string, unknown>,
  allowUnscopedModel = false,
): void {
  const sourceId = nonBlank(source.conversationId)
    ? source.conversationId.trim()
    : Array.isArray(source.receiverThreadIds) && nonBlank(source.receiverThreadIds[0])
      ? source.receiverThreadIds[0].trim()
      : undefined;
  if (target.conversationId && sourceId && sourceId !== target.conversationId) return;
  if (nonBlank(source.displayName) && !target.displayName) {
    target.displayName = source.displayName.trim();
  }
  if (sourceId && !target.conversationId) target.conversationId = sourceId;
  const spawn = usableModel(source.spawnModel);
  if (spawn && !target.spawnModel) target.spawnModel = spawn;
  const childModelSource =
    allowUnscopedModel ||
    source.type === "collabAgentToolCall" ||
    (target.conversationId && nonBlank(source.id) && source.id.trim() === target.conversationId);
  if (childModelSource) {
    const model =
      usableModel(source.model) ??
      usableModel(source.modelLabel) ??
      usableModel(source.latestModel) ??
      usableModel(source.resolvedModelLabel);
    if (model && !usableModel(target.model)) target.model = model;
    if (nonBlank(source.reasoningEffort) && !target.reasoningEffort) {
      target.reasoningEffort = source.reasoningEffort.trim();
    }
    if (nonBlank(source.latestReasoningEffort) && !target.reasoningEffort) {
      target.reasoningEffort = source.latestReasoningEffort.trim();
    }
  }
  if (nonBlank(source.agentRole) && !target.agentRole) {
    target.agentRole = source.agentRole.trim();
  }
  if (nonBlank(source.status) && !target.status) {
    target.status = source.status.trim();
  }
  if (isRecord(source.agentState) && nonBlank(source.agentState.status) && !target.status) {
    target.status = source.agentState.status.trim();
  }
  if (isRecord(source.agentsStates) && target.conversationId) {
    const state = source.agentsStates[target.conversationId];
    if (isRecord(state) && nonBlank(state.status) && !target.status) {
      target.status = state.status.trim();
    }
  }
}

function collabMatches(item: Record<string, unknown>, conversationId: string | undefined): boolean {
  if (item.type !== "collabAgentToolCall" || item.tool !== "spawnAgent") return false;
  if (!conversationId) return true;
  if (Array.isArray(item.receiverThreadIds) && item.receiverThreadIds.includes(conversationId)) {
    return true;
  }
  return isRecord(item.agentsStates) && conversationId in item.agentsStates;
}

function harvestFromValue(value: unknown, target: Partial<SubagentRowMeta>): void {
  if (!isRecord(value)) return;
  contribute(target, value);
  const nested: Array<{ source: Record<string, unknown> | null; allowUnscopedModel: boolean }> = [
    { source: isRecord(value.row) ? value.row : null, allowUnscopedModel: false },
    {
      source: isRecord(value.backgroundAgent) ? value.backgroundAgent : null,
      allowUnscopedModel: true,
    },
    { source: isRecord(value.item) ? value.item : null, allowUnscopedModel: false },
    {
      source:
        isRecord(value.item) && isRecord(value.item.backgroundAgent)
          ? value.item.backgroundAgent
          : null,
      allowUnscopedModel: true,
    },
    {
      source:
        isRecord(value.thread) &&
        (!target.conversationId ||
          (nonBlank(value.thread.id) && value.thread.id.trim() === target.conversationId))
          ? value.thread
          : null,
      allowUnscopedModel: false,
    },
    {
      source: isRecord(value.childConversation) ? value.childConversation : null,
      allowUnscopedModel: true,
    },
  ];
  for (const entry of nested) {
    if (entry.source) contribute(target, entry.source, entry.allowUnscopedModel);
  }
  if (!target.conversationId) return;
  const items = Array.isArray(value.items)
    ? value.items
    : Array.isArray(value.turns)
      ? value.turns.flatMap((turn) =>
          isRecord(turn) && Array.isArray(turn.items) ? turn.items : [],
        )
      : [];
  for (const item of items) {
    if (!isRecord(item)) continue;
    if (collabMatches(item, target.conversationId)) contribute(target, item, true);
  }
}

function finalizeRow(target: Partial<SubagentRowMeta>): SubagentRowMeta | null {
  if (!nonBlank(target.displayName)) return null;
  if (
    !nonBlank(target.conversationId) &&
    !nonBlank(target.spawnModel) &&
    !nonBlank(target.model) &&
    !nonBlank(target.status)
  ) {
    return null;
  }
  const spawnModel = usableModel(target.spawnModel);
  const model = usableModel(target.model);
  return {
    displayName: target.displayName.trim(),
    ...(spawnModel ? { spawnModel } : {}),
    ...(model ? { model } : {}),
    ...(nonBlank(target.reasoningEffort) ? { reasoningEffort: target.reasoningEffort.trim() } : {}),
    ...(nonBlank(target.agentRole) ? { agentRole: target.agentRole.trim() } : {}),
    ...(nonBlank(target.status) ? { status: target.status.trim() } : {}),
    ...(nonBlank(target.conversationId) ? { conversationId: target.conversationId.trim() } : {}),
  };
}

export function withResolvedThreadModel(
  row: SubagentRowMeta,
  thread: SubagentThreadModel,
): SubagentRowMeta {
  const spawn = usableModel(row.spawnModel);
  const model = spawn ?? usableModel(row.model) ?? usableModel(thread.model);
  const reasoningEffort =
    row.reasoningEffort ??
    (nonBlank(thread.reasoningEffort) ? thread.reasoningEffort.trim() : undefined);
  return {
    displayName: row.displayName,
    ...(row.conversationId ? { conversationId: row.conversationId } : {}),
    ...(row.status ? { status: row.status } : {}),
    ...(row.agentRole ? { agentRole: row.agentRole } : {}),
    ...(spawn ? { spawnModel: spawn } : {}),
    ...(model ? { model } : {}),
    ...(reasoningEffort ? { reasoningEffort } : {}),
  };
}

export function withResolvedThreadStatus(
  row: SubagentRowMeta,
  status: SubagentThreadStatus,
): SubagentRowMeta {
  return { ...row, status };
}

function resolveSubagentRow(
  row: SubagentRowMeta,
  modelResolver?: SubagentThreadModelResolver,
  statusResolver?: SubagentThreadStatusResolver,
): SubagentRowMeta {
  if (!row.conversationId) return row;
  const resolvedStatus = statusResolver?.get(row.conversationId);
  const fiberTerminal = isTerminalSubagentStatus(row.status);
  const resolvedTerminal = isTerminalSubagentStatus(resolvedStatus);
  let enriched =
    resolvedStatus && (resolvedTerminal || !fiberTerminal)
      ? withResolvedThreadStatus(row, resolvedStatus)
      : row;
  const visibleStatus = prettySubagentStatus(enriched.status);
  if (fiberTerminal && !resolvedTerminal) {
    statusResolver?.confirmTerminal?.(row.conversationId);
  } else if (!visibleStatus || visibleStatus === "进行中" || visibleStatus === "等待中") {
    statusResolver?.ensure(row.conversationId);
  }
  const resolvedModel = modelResolver?.get(row.conversationId);
  if (resolvedModel) enriched = withResolvedThreadModel(enriched, resolvedModel);
  const currentModel = usableModel(enriched.spawnModel) ?? usableModel(enriched.model);
  const modelIncludesEffort = Boolean(currentModel?.includes(" · "));
  if (!currentModel || (!enriched.reasoningEffort && !modelIncludesEffort)) {
    modelResolver?.ensure(row.conversationId);
  }
  return enriched;
}

export function subagentRowMetaFromProps(value: unknown): SubagentRowMeta | null {
  const target: Partial<SubagentRowMeta> = {};
  harvestFromValue(value, target);
  return finalizeRow(target);
}

function fiberFromElement(element: HTMLElement): Record<string, unknown> | null {
  const names = Object.getOwnPropertyNames(element).filter((name) =>
    name.startsWith("__reactFiber$"),
  );
  const name = names[0];
  if (!name) return null;
  const fiber =
    Object.getOwnPropertyDescriptor(element, name)?.value ??
    (element as unknown as Record<string, unknown>)[name];
  return isRecord(fiber) ? fiber : null;
}

function metaFromFiberProps(fiber: Record<string, unknown> | null): SubagentRowMeta | null {
  if (!fiber) return null;
  return (
    subagentRowMetaFromProps(fiber.memoizedProps) ?? subagentRowMetaFromProps(fiber.pendingProps)
  );
}

function mergeRow(
  base: SubagentRowMeta | null,
  next: SubagentRowMeta | null,
): SubagentRowMeta | null {
  if (!base) return next;
  if (!next) return base;
  if (base.conversationId && next.conversationId && base.conversationId !== next.conversationId) {
    return base;
  }
  const spawnModel = usableModel(base.spawnModel) ?? usableModel(next.spawnModel);
  const model = usableModel(base.model) ?? usableModel(next.model);
  const reasoningEffort = base.reasoningEffort ?? next.reasoningEffort;
  const agentRole = base.agentRole ?? next.agentRole;
  const status = base.status ?? next.status;
  const conversationId = base.conversationId ?? next.conversationId;
  return {
    displayName: base.displayName || next.displayName,
    ...(spawnModel ? { spawnModel } : {}),
    ...(model ? { model } : {}),
    ...(reasoningEffort ? { reasoningEffort } : {}),
    ...(agentRole ? { agentRole } : {}),
    ...(status ? { status } : {}),
    ...(conversationId ? { conversationId } : {}),
  };
}

function metaFromDescendants(start: Record<string, unknown> | null): SubagentRowMeta | null {
  if (!start || !isRecord(start.child)) return null;
  const stack: Array<Record<string, unknown>> = [start.child];
  const seen = new Set<Record<string, unknown>>();
  let found: SubagentRowMeta | null = null;
  let steps = 0;
  while (stack.length > 0 && steps < 40) {
    const fiber = stack.pop();
    if (!fiber || seen.has(fiber)) continue;
    seen.add(fiber);
    steps += 1;
    found = mergeRow(found, metaFromFiberProps(fiber));
    if (isRecord(fiber.child)) stack.push(fiber.child);
    if (isRecord(fiber.sibling)) stack.push(fiber.sibling);
  }
  return found;
}

export function subagentRowMetaFromElement(element: HTMLElement): SubagentRowMeta | null {
  let fiber = fiberFromElement(element);
  let found = metaFromDescendants(fiber);
  for (let depth = 0; fiber && depth < 12; depth += 1) {
    found = mergeRow(found, metaFromFiberProps(fiber));
    fiber = isRecord(fiber.return) ? fiber.return : null;
  }
  return found;
}

function createMetaNode(ownerDocument: Document): HTMLElement {
  const meta = ownerDocument.createElement("span");
  meta.setAttribute(SUBAGENT_ROW_META_ATTRIBUTE, "true");
  meta.style.display = "block";
  meta.style.maxWidth = "100%";
  meta.style.fontSize = "11px";
  meta.style.lineHeight = "1.35";
  meta.style.color = "var(--text-tertiary, #8a8a8a)";
  meta.style.whiteSpace = "normal";
  return meta;
}

export function decorateSubagentRow(
  element: HTMLElement,
  resolver?: SubagentThreadModelResolver,
  statusResolver?: SubagentThreadStatusResolver,
): boolean {
  const label = element.querySelector<HTMLElement>(SUBAGENT_ITEM_LABEL_SELECTOR);
  const harvested =
    subagentRowMetaFromElement(element) ?? (label ? subagentRowMetaFromElement(label) : null);
  const existing = element.querySelector<HTMLElement>(`[${SUBAGENT_ROW_META_ATTRIBUTE}]`);
  const text =
    harvested && formatSubagentRowMeta(resolveSubagentRow(harvested, resolver, statusResolver));
  if (!text) {
    existing?.remove();
    return false;
  }
  const meta = existing ?? createMetaNode(element.ownerDocument);
  if (meta.textContent !== text) meta.textContent = text;
  if (!existing) {
    if (label) label.after(meta);
    else element.append(meta);
  }
  return true;
}

export function decorateSubagentRows(
  root: ParentNode,
  isExternal: (threadId: string) => boolean,
  resolver?: SubagentThreadModelResolver,
  statusResolver?: SubagentThreadStatusResolver,
): number {
  if (typeof root.querySelectorAll !== "function") return 0;
  const buttons = root.querySelectorAll(SUBAGENT_ITEM_BUTTON_SELECTOR);
  let decorated = 0;
  for (const element of buttons) {
    if (!isHtmlElement(element)) continue;
    const label = element.querySelector<HTMLElement>(SUBAGENT_ITEM_LABEL_SELECTOR);
    const row = subagentRowMetaFromElement(element) ?? (label && subagentRowMetaFromElement(label));
    if (!row?.conversationId || !isExternal(row.conversationId)) {
      element.querySelector(`[${SUBAGENT_ROW_META_ATTRIBUTE}]`)?.remove();
      continue;
    }
    if (decorateSubagentRow(element, resolver, statusResolver)) decorated += 1;
  }
  return decorated;
}

function isOwnMetaMutation(mutations: MutationRecord[]): boolean {
  return mutations.every((mutation) => {
    const nodes = [...mutation.addedNodes, ...mutation.removedNodes];
    if (nodes.length === 0) nodes.push(mutation.target);
    return nodes.every((node) => {
      if (!isDomElement(node)) return mutation.type === "characterData";
      return (
        node.getAttribute?.(SUBAGENT_ROW_META_ATTRIBUTE) === "true" ||
        Boolean(node.closest?.(`[${SUBAGENT_ROW_META_ATTRIBUTE}]`))
      );
    });
  });
}

export function installRendererSubagentRowMeta(
  root: ParentNode,
  getClient: () => Pick<RendererModelClient, "inspectThread"> | null,
): {
  refresh(): void;
  dispose(): void;
} {
  const owner =
    root ??
    (typeof document !== "undefined" && typeof Element !== "undefined" ? document : undefined);
  if (
    !owner ||
    typeof MutationObserver === "undefined" ||
    typeof HTMLElement === "undefined" ||
    typeof document === "undefined"
  ) {
    return { refresh() {}, dispose() {} };
  }
  let disposed = false;
  let scanScheduled = false;
  let mutating = false;
  let debounce: ReturnType<typeof setTimeout> | undefined;
  const ownership = new Map<string, boolean>();
  const pending = new Set<string>();
  let client: ReturnType<typeof getClient>;
  const scan = (): void => {
    scanScheduled = false;
    if (disposed) return;
    mutating = true;
    try {
      const nextClient = getClient();
      if (client !== nextClient) {
        ownership.clear();
        pending.clear();
        client = nextClient;
      }
      decorateSubagentRows(
        owner,
        (threadId) => {
          if (!nextClient) return false;
          const id = hostThreadIdSchema.safeParse(threadId);
          if (!id.success) return false;
          const known = ownership.get(threadId);
          if (known !== undefined) return known;
          if (!pending.has(threadId)) {
            pending.add(threadId);
            void nextClient.inspectThread({ threadId: id.data }).then(
              (inspection) => {
                if (disposed || client !== nextClient) return;
                pending.delete(threadId);
                ownership.set(threadId, inspection.owner === "external");
                schedule();
              },
              () => {
                if (client === nextClient) pending.delete(threadId);
              },
            );
          }
          return false;
        },
        resolver,
        statusResolver,
      );
    } finally {
      mutating = false;
    }
  };
  const schedule = (): void => {
    if (disposed || mutating || scanScheduled) return;
    scanScheduled = true;
    if (debounce !== undefined) clearTimeout(debounce);
    debounce = setTimeout(() => {
      debounce = undefined;
      scan();
    }, 250);
  };
  const resolver = createSubagentThreadModelResolver({
    read: readRendererSubagentThreadModel,
    onUpdate: schedule,
  });
  const statusResolver = createSubagentThreadStatusResolver({
    read: readRendererSubagentStatus,
    onUpdate: schedule,
  });
  const observer = new MutationObserver((mutations) => {
    if (mutating || isOwnMetaMutation(mutations)) return;
    schedule();
  });
  observer.observe(owner, { childList: true, subtree: true });
  schedule();
  return {
    refresh() {
      resolver.refresh();
      statusResolver.refresh();
      schedule();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (debounce !== undefined) clearTimeout(debounce);
      observer.disconnect();
      resolver.dispose();
      statusResolver.dispose();
      if (isDomElement(owner) || (typeof Document !== "undefined" && owner instanceof Document)) {
        for (const meta of owner.querySelectorAll(`[${SUBAGENT_ROW_META_ATTRIBUTE}]`)) {
          meta.remove();
        }
      }
    },
  };
}
