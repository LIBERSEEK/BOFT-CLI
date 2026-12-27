/** Render Group Chat user-sent message text with @mention chips and compact fenced code cards. */
import { memo, useMemo, type ReactNode } from "react";
import clsx from "clsx";
import {
  GROUP_MEMBER_MENTION_ALL_TARGET,
  splitGroupMentionSegments,
} from "@codexhost/shared-contracts/group-chat";
import { parseFencedCodeBlocks } from "@deepseek-ai/dsh-client-ui-primitives";
import css from "./GroupUserMessageBody.module.css";

function trimBlockBreakAroundCode(text: string, prevIsCode: boolean, nextIsCode: boolean): string {
  let result = text;
  if (prevIsCode && nextIsCode && /^(?:\r?\n){1,2}$/u.test(result)) return "";
  if (prevIsCode) result = result.replace(/^(?:\r?\n){1,2}/u, "");
  if (nextIsCode) result = result.replace(/(?:\r?\n){1,2}$/u, "");
  return result;
}

export interface GroupUserMessageBodyProps {
  readonly text: string;
  readonly mentionChipClassName: string;
  readonly mentionChipAllClassName: string;
}

function renderMentionSegments(
  text: string,
  mentionChipClassName: string,
  mentionChipAllClassName: string,
  keyPrefix = "",
): ReactNode {
  const segments = splitGroupMentionSegments(text);
  return segments.map((segment, index) =>
    segment.kind === "mention" ? (
      <span
        key={`${keyPrefix}${index}`}
        className={clsx(
          mentionChipClassName,
          segment.target.toLowerCase() === GROUP_MEMBER_MENTION_ALL_TARGET &&
            mentionChipAllClassName,
        )}
        data-group-mention={segment.target}
      >
        @{segment.label}
      </span>
    ) : (
      <span key={`${keyPrefix}${index}`}>{segment.text}</span>
    ),
  );
}

export const GroupUserMessageBody = memo(function GroupUserMessageBody({
  text,
  mentionChipClassName,
  mentionChipAllClassName,
}: GroupUserMessageBodyProps): ReactNode {
  const parts = useMemo(() => parseFencedCodeBlocks(text), [text]);
  const hasCodeBlock = useMemo(() => parts.some((part) => part.kind === "code"), [parts]);

  if (!hasCodeBlock) {
    return (
      <div data-group-msg-body="">
        {renderMentionSegments(text, mentionChipClassName, mentionChipAllClassName)}
      </div>
    );
  }

  const nodes: ReactNode[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i]!;
    if (part.kind === "code") {
      nodes.push(
        <div
          key={`c${part.start}`}
          className={css.codeBlock}
          data-user-code-block=""
          data-language={part.language || undefined}
        >
          {part.language !== "" && <div className={css.codeLang}>{part.language}</div>}
          <pre className={css.codePre}>
            <code className={css.codeContent}>{part.code}</code>
          </pre>
        </div>,
      );
      continue;
    }
    const prevIsCode = i > 0 && parts[i - 1]?.kind === "code";
    const nextIsCode = i < parts.length - 1 && parts[i + 1]?.kind === "code";
    const trimmed = trimBlockBreakAroundCode(part.text, prevIsCode, nextIsCode);
    if (trimmed === "") continue;
    nodes.push(
      <div key={`p${part.start}`} className={css.proseBlock}>
        {renderMentionSegments(
          trimmed,
          mentionChipClassName,
          mentionChipAllClassName,
          `p${part.start}:`,
        )}
      </div>,
    );
  }
  return <div data-group-msg-body="">{nodes}</div>;
});
