import { createReadStream } from "node:fs";
import path from "node:path";
import { readdir, stat } from "node:fs/promises";

import { sessionImportTitle } from "@codexhost/harness-adapter/session-import";

import { resolveClaudeConfigRoot } from "./claude-sdk.js";

const CLAUDE_NATIVE_TITLE_MAX_LENGTH = 120;
const CLAUDE_TITLE_RECORD = /"(?:ai-title|custom-title|summary)"/u;

function projectDirectoryName(cwd: string): string {
  return cwd.replace(/[^A-Za-z0-9]/gu, "-");
}

function configDirectory(environment: NodeJS.ProcessEnv): string {
  return resolveClaudeConfigRoot(environment);
}

async function existingFile(file: string): Promise<boolean> {
  try {
    return (await stat(file)).isFile();
  } catch {
    return false;
  }
}

interface ClaudeTranscriptInput {
  cwd: string;
  environment: NodeJS.ProcessEnv;
  sessionId: string;
}

async function findTranscriptFile(
  input: ClaudeTranscriptInput,
  relativePath: string,
): Promise<string | null> {
  const projectsDirectory = path.join(configDirectory(input.environment), "projects");
  const expected = path.join(projectsDirectory, projectDirectoryName(input.cwd), relativePath);
  if (await existingFile(expected)) return expected;

  let projects: string[];
  try {
    projects = await readdir(projectsDirectory);
  } catch {
    return null;
  }
  for (const project of projects) {
    const candidate = path.join(projectsDirectory, project, relativePath);
    if (await existingFile(candidate)) return candidate;
  }
  return null;
}

export function findClaudeTranscript(input: ClaudeTranscriptInput): Promise<string | null> {
  return findTranscriptFile(input, input.sessionId + ".jsonl");
}

async function* transcriptLines(transcript: string): AsyncGenerator<string> {
  const stream = createReadStream(transcript, { encoding: "utf8" });
  let pending = "";
  try {
    for await (const chunk of stream) {
      const contents = chunk as string;
      let start = 0;
      let newline: number;
      // Split only on LF: Unicode line separators are valid inside JSON strings.
      while ((newline = contents.indexOf("\n", start)) !== -1) {
        const line = pending + contents.slice(start, newline);
        pending = "";
        yield line;
        start = newline + 1;
      }
      pending += contents.slice(start);
    }
    if (pending.length > 0) yield pending;
  } finally {
    stream.destroy();
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads all persisted records in append order and uses the last record for each UUID. */
async function parseTranscriptRecords(transcript: string, sessionId: string): Promise<unknown[]> {
  const messages = new Map<string, Record<string, unknown>>();
  for await (const line of transcriptLines(transcript)) {
    if (line.trim().length === 0) continue;
    let entry: unknown;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    if (
      !isRecord(entry) ||
      (entry.type !== "user" && entry.type !== "assistant" && entry.type !== "attachment") ||
      typeof entry.uuid !== "string" ||
      (entry.type !== "attachment" && !isRecord(entry.message))
    ) {
      continue;
    }
    messages.set(entry.uuid, { ...entry, session_id: sessionId });
  }
  return [...messages.values()];
}

/** The native SDK follows one parentUuid branch, which may omit earlier messages. */
export async function readClaudeTranscript(
  input: ClaudeTranscriptInput,
): Promise<unknown[] | null> {
  const transcript = await findClaudeTranscript(input);
  return transcript ? parseTranscriptRecords(transcript, input.sessionId) : null;
}

/** Attachment records may redirect the SDK's parentUuid chain past Subagent messages. */
export async function readClaudeSubagentTranscript(
  input: ClaudeTranscriptInput & { nativeSubagentId: string },
): Promise<unknown[] | null> {
  if (
    [input.sessionId, input.nativeSubagentId].some(
      (id) => !id || id === "." || id === ".." || /[/\\:]/u.test(id),
    )
  )
    return null;
  const transcript = await findTranscriptFile(
    input,
    path.join(input.sessionId, "subagents", "agent-" + input.nativeSubagentId + ".jsonl"),
  );
  return transcript ? parseTranscriptRecords(transcript, input.sessionId) : null;
}

/** Normalizes a title Claude Code persisted for its own Session. */
export function normalizeClaudeNativeTitle(value: unknown): string | null {
  return sessionImportTitle(value, CLAUDE_NATIVE_TITLE_MAX_LENGTH);
}

/**
 * Reads the title Claude Code persisted into the Session transcript. A native `custom-title`
 * wins over the generator's `ai-title`, which wins over a legacy `summary` record; within each
 * kind the last record wins, like Session import. A missing or unreadable transcript, or a
 * record stamped for another Session, contributes nothing: the title is only ever read from
 * what Claude Code wrote, never derived from message text.
 */
export async function readClaudeNativeTitle(input: {
  cwd: string;
  environment: NodeJS.ProcessEnv;
  sessionId: string;
}): Promise<string | null> {
  let transcript: string | null;
  try {
    transcript = await findClaudeTranscript(input);
  } catch {
    return null;
  }
  if (!transcript) return null;
  let customTitle: string | null = null;
  let generatedTitle: string | null = null;
  try {
    for await (const line of transcriptLines(transcript)) {
      if (!CLAUDE_TITLE_RECORD.test(line)) continue;
      let entry: unknown;
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      if (!isRecord(entry) || entry.isSidechain === true) continue;
      if (typeof entry.sessionId === "string" && entry.sessionId !== input.sessionId) continue;
      if (entry.type === "custom-title") {
        customTitle = normalizeClaudeNativeTitle(entry.customTitle);
      } else if (entry.type === "ai-title") {
        generatedTitle = normalizeClaudeNativeTitle(entry.aiTitle);
      } else if (entry.type === "summary") {
        generatedTitle = normalizeClaudeNativeTitle(entry.summary) ?? generatedTitle;
      }
    }
  } catch {
    return null;
  }
  return customTitle ?? generatedTitle;
}
