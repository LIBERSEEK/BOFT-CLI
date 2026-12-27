/** Shared Group Chat usage polling, summary aggregation, and member compaction controller. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GroupMember, GroupMemberUsageSnapshot, GroupRoom } from "@codexhost/shared-contracts";
import type { SessionListState } from "@deepseek-ai/dsh-api-session-controller/client";
import type { SessionStatusSnapshot } from "@deepseek-ai/dsh-client-ui-session/client";
import type { TranslateNS } from "@deepseek-ai/dsh-client-ui-slots";
import { groupsApi } from "./api.ts";
import { deriveMemberRuntimeStatus, visibleRoomMembers } from "./derive.ts";
import { summarizeGroupUsage, type GroupUsageSummary } from "./usage-summary.ts";

export interface GroupUsageController {
  readonly members: readonly GroupMember[];
  readonly snapshotsByMemberId: ReadonlyMap<string, GroupMemberUsageSnapshot>;
  readonly summary: GroupUsageSummary;
  readonly loading: boolean;
  readonly error: string | null;
  readonly compactingMemberIds: ReadonlySet<string>;
  readonly memberCompactErrors: ReadonlyMap<string, string>;
  readonly busyMemberIds: ReadonlySet<string>;
  readonly refresh: () => void;
  readonly compactMember: (member: GroupMember) => void;
}

export interface UseGroupUsageInput {
  readonly room: GroupRoom | undefined;
  readonly sessionList: SessionListState;
  readonly sessionStatuses: SessionStatusSnapshot;
  readonly onNotice?: ((message: string) => void) | undefined;
  readonly t: TranslateNS<"codexhostGroups">;
}

const EMPTY_MEMBERS: readonly GroupMember[] = [];

export function useGroupUsage({
  room,
  sessionList,
  sessionStatuses,
  onNotice,
  t,
}: UseGroupUsageInput): GroupUsageController {
  const roomId = room?.roomId;
  const lastSeq = room?.lastSeq ?? 0;

  const [snapshotsByMemberId, setSnapshotsByMemberId] = useState<
    ReadonlyMap<string, GroupMemberUsageSnapshot>
  >(() => new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [compactingMemberIds, setCompactingMemberIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [memberCompactErrors, setMemberCompactErrors] = useState<ReadonlyMap<string, string>>(
    () => new Map(),
  );

  const activeRoomIdRef = useRef<string | undefined>(roomId);
  activeRoomIdRef.current = roomId;
  const prevRoomIdRef = useRef<string | undefined>(roomId);
  const reqSeqRef = useRef(0);
  const compactingRef = useRef<Set<string>>(new Set());
  const prevBusyMemberIdsRef = useRef<ReadonlySet<string> | null>(null);
  const usageRefreshTimerRef = useRef<number | undefined>(undefined);
  const translateRef = useRef(t);
  translateRef.current = t;
  const onNoticeRef = useRef(onNotice);
  onNoticeRef.current = onNotice;

  useEffect(() => {
    if (prevRoomIdRef.current === roomId) return;
    prevRoomIdRef.current = roomId;
    reqSeqRef.current += 1;
    setSnapshotsByMemberId(new Map());
    setError(null);
    setLoading(false);
    compactingRef.current.clear();
    setCompactingMemberIds(new Set());
    setMemberCompactErrors(new Map());
    prevBusyMemberIdsRef.current = null;
  }, [roomId]);

  const members = useMemo<readonly GroupMember[]>(
    () => (room === undefined ? EMPTY_MEMBERS : visibleRoomMembers(room)),
    [room],
  );

  const busyMemberIds = useMemo(() => {
    const busy = new Set<string>();
    for (const member of members) {
      const runtime = deriveMemberRuntimeStatus(member, sessionList, sessionStatuses);
      if (runtime.status === "running" || runtime.status === "needs-you") {
        busy.add(member.memberId);
      }
    }
    return busy;
  }, [members, sessionList, sessionStatuses]);

  const refresh = useCallback((): void => {
    if (roomId === undefined) return;
    const targetRoomId = roomId;
    const seq = ++reqSeqRef.current;
    setLoading(true);
    void groupsApi
      .inspectUsage({ roomId: targetRoomId })
      .then((res) => {
        if (reqSeqRef.current !== seq || activeRoomIdRef.current !== targetRoomId) return;
        const next = new Map<string, GroupMemberUsageSnapshot>();
        for (const entry of res.members) {
          next.set(entry.memberId, entry);
        }
        setSnapshotsByMemberId(next);
        setError(null);
      })
      .catch((err: unknown) => {
        if (reqSeqRef.current !== seq || activeRoomIdRef.current !== targetRoomId) return;
        const message = err instanceof Error ? err.message : String(err);
        setError(message);
      })
      .finally(() => {
        if (reqSeqRef.current === seq && activeRoomIdRef.current === targetRoomId) {
          setLoading(false);
        }
      });
  }, [roomId]);

  const memberIdentitySignature = members.map((m) => `${m.memberId}:${m.threadId}`).join("|");
  useEffect(() => {
    refresh();
  }, [refresh, memberIdentitySignature]);

  // One inspection covers the room. Keep it pending across unrelated renders
  // and members starting work, even when the busy set is rebuilt.
  const scheduleUsageRefresh = useCallback(
    (delay: number) => {
      window.clearTimeout(usageRefreshTimerRef.current);
      usageRefreshTimerRef.current = window.setTimeout(refresh, delay);
    },
    [refresh],
  );
  useEffect(() => () => window.clearTimeout(usageRefreshTimerRef.current), [roomId]);
  useEffect(() => {
    if (roomId !== undefined && lastSeq > 0) scheduleUsageRefresh(700);
  }, [roomId, lastSeq, scheduleUsageRefresh]);
  useEffect(() => {
    const prev = prevBusyMemberIdsRef.current;
    prevBusyMemberIdsRef.current = busyMemberIds;
    if (prev && [...prev].some((id) => !busyMemberIds.has(id))) {
      scheduleUsageRefresh(600);
    }
  }, [busyMemberIds, scheduleUsageRefresh]);

  const summary = useMemo(
    () => summarizeGroupUsage(members, snapshotsByMemberId),
    [members, snapshotsByMemberId],
  );

  const compactMember = useCallback(
    (member: GroupMember): void => {
      if (roomId === undefined) return;
      const targetRoomId = roomId;
      if (compactingRef.current.has(member.memberId)) return;
      compactingRef.current.add(member.memberId);
      setCompactingMemberIds(new Set(compactingRef.current));
      setMemberCompactErrors((prev) => {
        if (!prev.has(member.memberId)) return prev;
        const next = new Map(prev);
        next.delete(member.memberId);
        return next;
      });
      void groupsApi
        .compactMember({ roomId: targetRoomId, memberId: member.memberId })
        .then(() => {
          if (activeRoomIdRef.current !== targetRoomId) return;
          onNoticeRef.current?.(
            translateRef.current("usage.compactStarted", { name: member.displayName }),
          );
          refresh();
        })
        .catch((err: unknown) => {
          if (activeRoomIdRef.current !== targetRoomId) return;
          const message = err instanceof Error ? err.message : String(err);
          setMemberCompactErrors((prev) => {
            const next = new Map(prev);
            next.set(member.memberId, message);
            return next;
          });
          onNoticeRef.current?.(
            translateRef.current("usage.compactFailed", {
              name: member.displayName,
              message,
            }),
          );
        })
        .finally(() => {
          if (activeRoomIdRef.current !== targetRoomId) return;
          compactingRef.current.delete(member.memberId);
          setCompactingMemberIds(new Set(compactingRef.current));
        });
    },
    [roomId, refresh],
  );

  return useMemo(
    () => ({
      members,
      snapshotsByMemberId,
      summary,
      loading,
      error,
      compactingMemberIds,
      memberCompactErrors,
      busyMemberIds,
      refresh,
      compactMember,
    }),
    [
      members,
      snapshotsByMemberId,
      summary,
      loading,
      error,
      compactingMemberIds,
      memberCompactErrors,
      busyMemberIds,
      refresh,
      compactMember,
    ],
  );
}
