/** Group Chat bottom-composer context & usage dock trigger + upward per-member popover. */
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import type { GroupMember, GroupRoom } from "@codexhost/shared-contracts";
import type { WorkspaceSnapshot } from "@deepseek-ai/dsh-api-workspace-controller/client";
import type { TranslateNS } from "@deepseek-ai/dsh-client-ui-slots";
import {
  IconRefreshOutlineRegular,
  MenuSurface,
  Tooltip,
  useDismissOnOutsidePointer,
  usePortalContainer,
  usePresenceExit,
} from "@deepseek-ai/dsh-client-ui-primitives";
import { MemberAvatar } from "./GroupAvatarStack.tsx";
import { resolveMemberHost, type RemotePeerSummaryLike } from "./derive.ts";
import type { GroupUsageController } from "./use-group-usage.ts";
import {
  formatGroupCredits,
  formatGroupPercent,
  formatGroupTokens,
  formatGroupUsd,
  GROUP_CONTEXT_WARN_PERCENT,
  resolveContextTone,
  resolveMemberContextPercent,
  type GroupContextTone,
} from "./usage-summary.ts";
import css from "./GroupUsagePopover.module.css";

/** Ring geometry matching Regular Chat `ContextMeter` (14px viewBox, 1.75px stroke). */
const RING_RADIUS = 5.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const PANEL_EXIT_MS = 140;
const PANEL_GAP_PX = 8;
const PANEL_MARGIN_PX = 12;
const MEASURE_STYLE: CSSProperties = { visibility: "hidden", left: 0, top: 0 };

export interface GroupUsagePopoverProps {
  readonly room: GroupRoom;
  readonly usage: GroupUsageController;
  readonly workspacesSnapshot?: Pick<WorkspaceSnapshot, "items"> | undefined;
  readonly peersByHostId?: ReadonlyMap<string, RemotePeerSummaryLike> | undefined;
  readonly harnessLabelOf: (harnessId: string) => string;
  readonly onJumpMemberThread: (member: GroupMember) => void;
  readonly t: TranslateNS<"codexhostGroups">;
}

function ContextRingIcon({
  percent,
  tone,
}: {
  readonly percent: number;
  readonly tone: GroupContextTone;
}): ReactNode {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <svg viewBox="0 0 14 14" width={14} height={14} className={css.ringSvg} aria-hidden="true">
      <circle className={css.ringTrack} cx="7" cy="7" r={RING_RADIUS} />
      <circle
        className={clsx(
          css.ringFill,
          tone === "warn" && css.ringFillWarn,
          tone === "critical" && css.ringFillCritical,
        )}
        cx="7"
        cy="7"
        r={RING_RADIUS}
        strokeDasharray={`${(RING_CIRCUMFERENCE * clamped) / 100} ${RING_CIRCUMFERENCE}`}
        transform="rotate(-90 7 7)"
      />
    </svg>
  );
}

export function CompactContextIcon({ size = 12 }: { readonly size?: number }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3 2.75h10M3 13.25h10M8 4.75v3m0 0L6.25 6M8 7.75 9.75 6M8 11.25v-3m0 0L6.25 10M8 8.25 9.75 10"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const GroupUsagePopover = memo(function GroupUsagePopover({
  room,
  usage,
  workspacesSnapshot,
  peersByHostId,
  harnessLabelOf,
  onJumpMemberThread,
  t,
}: GroupUsagePopoverProps): ReactNode {
  const {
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
  } = usage;

  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<CSSProperties | null>(null);
  const lastPositionRef = useRef<CSSProperties | null>(null);
  const { mounted, leaving } = usePresenceExit(open, PANEL_EXIT_MS);
  const portalContainer = usePortalContainer();

  const closePopover = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [room.roomId]);

  useEffect(() => {
    if (!mounted) lastPositionRef.current = null;
  }, [mounted]);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    const place = (): void => {
      const rect = rootRef.current?.getBoundingClientRect();
      const panel = panelRef.current;
      if (rect === undefined || panel === null) return;
      const width = panel.offsetWidth;
      const height = panel.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let left = rect.left + rect.width / 2 - width / 2;
      let top = rect.top - PANEL_GAP_PX - height;
      if (top < PANEL_MARGIN_PX && rect.bottom + PANEL_GAP_PX + height <= vh - PANEL_MARGIN_PX) {
        top = rect.bottom + PANEL_GAP_PX;
      }
      if (width > 0) left = Math.min(Math.max(left, PANEL_MARGIN_PX), vw - width - PANEL_MARGIN_PX);
      if (height > 0) {
        top = Math.min(Math.max(top, PANEL_MARGIN_PX), vh - height - PANEL_MARGIN_PX);
      }
      if (!Number.isFinite(left) || !Number.isFinite(top)) return;
      setPosition((current) =>
        current?.left === left && current.top === top ? current : { left, top },
      );
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    const panel = panelRef.current;
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(place) : null;
    if (observer !== null && panel !== null) observer.observe(panel);
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  if (open && position !== null) {
    lastPositionRef.current = position;
  }
  const effectivePosition = leaving ? (lastPositionRef.current ?? position) : position;

  useDismissOnOutsidePointer(rootRef, open, closePopover, panelRef);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const totalCostLabel =
    summary.totalCostUsd !== undefined
      ? formatGroupUsd(summary.totalCostUsd, summary.isCostLowerBound)
      : summary.totalCredits !== undefined
        ? `${formatGroupCredits(summary.totalCredits)} ${t("usage.creditsUnit")}`
        : null;

  const hasContext = summary.maxContextPercent !== undefined;
  const fallbackLabel = totalCostLabel === null && !hasContext ? t("usage.triggerFallback") : null;
  const triggerTooltip =
    summary.totalCostUsd !== undefined && summary.maxContextPercent !== undefined
      ? t("usage.triggerTooltipFull", {
          cost: formatGroupUsd(summary.totalCostUsd, summary.isCostLowerBound),
          maxContext: formatGroupPercent(summary.maxContextPercent),
        })
      : summary.totalCostUsd !== undefined
        ? t("usage.triggerTooltipCost", {
            cost: formatGroupUsd(summary.totalCostUsd, summary.isCostLowerBound),
          })
        : t("usage.triggerTooltipDefault");

  const handleToggle = (): void => {
    setOpen((prev) => {
      const next = !prev;
      if (next) refresh();
      return next;
    });
  };

  return (
    <span ref={rootRef} className={css.root}>
      <Tooltip
        label={triggerTooltip}
        side="top"
        align="center"
        delayMs={200}
        disabled={open}
        portal
      >
        <button
          ref={triggerRef}
          type="button"
          className={clsx(css.triggerBtn, open && css.triggerBtnOpen)}
          aria-label={triggerTooltip}
          aria-haspopup="dialog"
          aria-expanded={open}
          data-group-usage-trigger=""
          data-group-usage-tone={summary.maxContextTone}
          onClick={handleToggle}
        >
          {(totalCostLabel !== null || fallbackLabel !== null) && (
            <span className={css.triggerCost} data-group-usage-total-cost="">
              {totalCostLabel ?? fallbackLabel}
            </span>
          )}
          {summary.maxContextPercent !== undefined && (
            <span
              className={clsx(
                css.triggerContext,
                summary.maxContextTone === "warn" && css.triggerContextWarn,
                summary.maxContextTone === "critical" && css.triggerContextCritical,
              )}
              data-group-usage-max-context=""
            >
              <ContextRingIcon percent={summary.maxContextPercent} tone={summary.maxContextTone} />
              <span>{formatGroupPercent(summary.maxContextPercent)}</span>
            </span>
          )}
        </button>
      </Tooltip>

      {mounted &&
        createPortal(
          <MenuSurface
            ref={panelRef}
            className={css.panel}
            animateSide={effectivePosition !== null ? "top" : undefined}
            animateAlign="center"
            leaving={leaving}
            style={effectivePosition ?? MEASURE_STYLE}
            role="dialog"
            aria-label={t("usage.popoverTitle")}
          >
            <div
              className={css.popover}
              data-group-usage-popover=""
              onClick={(event) => event.stopPropagation()}
            >
              <div className={css.popoverHeader}>
                <div className={css.popoverTitleGroup}>
                  <span className={css.popoverTitle}>{t("usage.popoverTitle")}</span>
                </div>
                <Tooltip label={t("usage.refresh")} side="bottom" align="end">
                  <button
                    type="button"
                    className={css.refreshBtn}
                    aria-label={t("usage.refresh")}
                    disabled={loading}
                    data-group-usage-refresh=""
                    onClick={refresh}
                  >
                    <IconRefreshOutlineRegular size={13} className={clsx(loading && css.spin)} />
                  </button>
                </Tooltip>
              </div>

              <div className={css.summaryStrip} data-group-usage-summary="">
                <div className={css.summaryLeft}>
                  <span className={css.summaryLabel}>{t("usage.totalCostLabel")}</span>
                  <div className={css.summaryValueRow}>
                    <span className={css.summaryCostValue}>
                      {summary.totalCostUsd !== undefined
                        ? formatGroupUsd(summary.totalCostUsd, summary.isCostLowerBound)
                        : "—"}
                    </span>
                    {summary.totalCredits !== undefined && (
                      <span className={css.summarySecondaryValue}>
                        {formatGroupCredits(summary.totalCredits)} {t("usage.creditsUnit")}
                      </span>
                    )}
                  </div>
                  {summary.pricedMemberCount > 0 &&
                    summary.pricedMemberCount < summary.activeMemberCount && (
                      <span className={css.summaryNote}>
                        {t("usage.pricedMembersNote", {
                          priced: String(summary.pricedMemberCount),
                          total: String(summary.activeMemberCount),
                        })}
                      </span>
                    )}
                </div>
                {summary.maxContextPercent !== undefined && (
                  <div className={css.summaryRight}>
                    <span className={css.summaryLabel}>{t("usage.maxContextLabel")}</span>
                    <span
                      className={clsx(
                        css.summaryMaxValue,
                        summary.maxContextTone === "warn" && css.summaryMaxWarn,
                        summary.maxContextTone === "critical" && css.summaryMaxCritical,
                      )}
                    >
                      {formatGroupPercent(summary.maxContextPercent)}
                    </span>
                  </div>
                )}
              </div>

              {error !== null && (
                <div className={css.errorBanner} role="alert">
                  {error}
                </div>
              )}

              <div className={css.list} data-group-usage-list="">
                {members.length === 0 ? (
                  <div className={css.emptyState}>{t("usage.empty")}</div>
                ) : (
                  members.map((member) => {
                    const snapshot = snapshotsByMemberId.get(member.memberId);
                    const memberUsage = snapshot?.usage ?? null;
                    const contextPct = resolveMemberContextPercent(memberUsage);
                    const contextTone = resolveContextTone(contextPct);
                    const memberHost = resolveMemberHost(
                      member,
                      room,
                      workspacesSnapshot,
                      peersByHostId,
                    );
                    const memberOffline = memberHost.isRemote && !memberHost.online;
                    const memberBusy =
                      busyMemberIds.has(member.memberId) || snapshot?.running === true;
                    const compacting = compactingMemberIds.has(member.memberId);
                    const unsupported = snapshot?.compactSupported === false;
                    const compactDisabled =
                      compacting || memberBusy || memberOffline || unsupported;
                    const compactTooltip = memberOffline
                      ? t("usage.compactDisabledOffline")
                      : memberBusy
                        ? t("usage.compactDisabledBusy")
                        : unsupported
                          ? t("usage.compactDisabledUnsupported")
                          : t("usage.compactTooltip", { name: member.displayName });

                    const memberCostText =
                      memberUsage?.totalCostUsd !== undefined
                        ? formatGroupUsd(
                            memberUsage.totalCostUsd,
                            Boolean(memberUsage.unpricedModels?.length),
                          )
                        : memberUsage?.totalCredits !== undefined
                          ? `${formatGroupCredits(memberUsage.totalCredits)} ${t("usage.creditsUnit")}`
                          : "—";

                    const tokensText =
                      memberUsage?.contextUsedTokens !== undefined &&
                      memberUsage?.contextWindowTokens !== undefined
                        ? `${formatGroupTokens(memberUsage.contextUsedTokens)} / ${formatGroupTokens(memberUsage.contextWindowTokens)}`
                        : contextPct !== undefined
                          ? ""
                          : t("usage.contextUnavailable");

                    const rowError = memberCompactErrors.get(member.memberId) ?? snapshot?.error;

                    return (
                      <div
                        key={member.memberId}
                        className={css.memberRow}
                        data-group-usage-member={member.memberId}
                      >
                        <div className={css.memberTop}>
                          <button
                            type="button"
                            className={css.memberJumpBtn}
                            onClick={() => {
                              setOpen(false);
                              onJumpMemberThread(member);
                            }}
                          >
                            <MemberAvatar member={member} size={18} />
                            <span className={css.memberIdentity}>
                              <span className={css.memberName} title={member.displayName}>
                                {member.displayName}
                              </span>
                              <span className={css.memberHarness}>
                                {harnessLabelOf(member.harnessId)}
                              </span>
                            </span>
                          </button>
                          <span className={css.memberCost} data-group-usage-member-cost="">
                            {memberCostText}
                          </span>
                        </div>

                        <div className={css.memberBottom}>
                          <div className={css.contextBlock}>
                            <div className={css.contextMeta}>
                              <span
                                className={clsx(
                                  css.contextPercent,
                                  contextTone === "warn" && css.contextPercentWarn,
                                  contextTone === "critical" && css.contextPercentCritical,
                                )}
                                data-group-usage-member-context=""
                              >
                                {contextPct !== undefined ? formatGroupPercent(contextPct) : "—"}
                              </span>
                              {tokensText && (
                                <span className={css.contextTokens}>{tokensText}</span>
                              )}
                            </div>
                            <div className={css.contextTrack} aria-hidden="true">
                              <div
                                className={clsx(
                                  css.contextFill,
                                  contextTone === "warn" && css.contextFillWarn,
                                  contextTone === "critical" && css.contextFillCritical,
                                )}
                                style={{
                                  width: `${contextPct !== undefined ? Math.round(contextPct) : 0}%`,
                                }}
                              />
                            </div>
                          </div>

                          <Tooltip label={compactTooltip} side="top" align="end">
                            <span>
                              <button
                                type="button"
                                className={clsx(
                                  css.compactBtn,
                                  contextPct !== undefined &&
                                    contextPct >= GROUP_CONTEXT_WARN_PERCENT &&
                                    css.compactBtnRecommend,
                                )}
                                disabled={compactDisabled}
                                data-group-usage-compact={member.memberId}
                                onClick={() => compactMember(member)}
                              >
                                <CompactContextIcon size={12} />
                                <span>
                                  {compacting ? t("usage.compacting") : t("usage.compactAction")}
                                </span>
                              </button>
                            </span>
                          </Tooltip>
                        </div>

                        {rowError !== undefined && (
                          <div className={css.rowError} role="alert">
                            {rowError}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </MenuSurface>,
          portalContainer,
        )}
    </span>
  );
});
