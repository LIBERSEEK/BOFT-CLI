import {
  createUsageStatisticsPage,
  type RendererUsageStatisticsHostsProvider,
  type RendererUsageStatisticsRequest,
} from "../console/pages/usage-statistics.js";
import type { AnnualReportShareTransport } from "../console/annual-report/dialog.js";
import { consoleMessages } from "../console/messages.js";
import { createRemoteConnectionsPage } from "./remote-connections-page.js";
import { createMobileWebPage, type RendererMobileWebClient } from "./mobile-web-page.js";
import { createUpdatesSettingsPage } from "./updates-page.js";
import type { RendererUpdatePageCache } from "./update-cache.js";
import type { RemoteConnectionsControl } from "../remote-connections-control.js";
import type {
  ReleaseAnnouncementAcknowledgeParams,
  ReleaseAnnouncementGetParams,
  ReleaseAnnouncementGetResult,
  UpdateCancelRestartWhenIdleResult,
  UpdateCheckParams,
  UpdateCheckResult,
  UpdatePreferences,
  UpdatePreferencesSetParams,
  UpdateReleaseHistoryParams,
  UpdateReleaseHistoryResult,
  UpdateRestartWhenIdleParams,
  UpdateRestartWhenIdleResult,
  UpdateStartParams,
  UpdateStartResult,
  UpdateStatusResult,
  WebConnectDevicesRequestParams,
  WebConnectDevicesRequestResult,
  WebOpenParams,
} from "@codexhost/shared-contracts";
import type {
  UpdateRecoveryDismissResult,
  UpdateRecoverySnapshot,
} from "../renderer-update-client.js";

import {
  createRendererSettingsPageRegistry,
  type RendererSettingsPageDefinition,
  type RendererSettingsPageMountContext,
  type RendererSettingsPageRegistry,
} from "./core.js";
import { createRendererColoredBrandMark } from "../renderer-brand-mark.js";
import { createRendererSettingsIcon } from "./icons.js";
import { runBoundedRendererUpdateRequest } from "./update-request.js";
import {
  DEFAULT_RENDERER_SETTINGS_MESSAGES,
  type RendererSettingsMessages,
} from "./localization.js";
import {
  createConnectionsSettingsPage,
  type RendererConnectionDiagnostics,
} from "./connections-page.js";
import {
  createSessionImportSettingsPage,
  type RendererSessionImportClient,
  type RendererImportedThreadOpener,
} from "./session-import-page.js";
import { createAppearanceSettingsPage } from "./appearance-page.js";
import {
  createDesktopExtensionsSettingsPage,
  type RendererDesktopExtensionsClient,
} from "./desktop-extensions-page.js";
import type { RendererSettingsPluginPagesSource } from "./desktop-extension-settings-pages.js";
import type { LoadedSessionsClient } from "./loaded-sessions-table.js";
import {
  createAccountsSettingsPage,
  type AccountsSettingsPageOptions,
  type RendererCodexAccountClient,
} from "./accounts-page.js";
import { createDelegationSettingsPage, type RendererDelegationClient } from "./delegation-page.js";
import {
  createHarnessSchedulesPage,
  type HarnessSchedulesPageOptions,
} from "./harness-schedules-page.js";

export type {
  RendererConnectionAgentSnapshot,
  RendererConnectionCodexSnapshot,
  RendererConnectionDiagnostics,
  RendererConnectionHostSnapshot,
  RendererConnectionSnapshot,
} from "./connections-page.js";

import {
  CODEXHOST_GITHUB_REPOSITORY_URL,
  createGitHubStarControl,
  type GitHubStarClient,
} from "./github-star-control.js";

export { CODEXHOST_GITHUB_REPOSITORY_URL };
export const CODEXHOST_RELEASES_URL = `${CODEXHOST_GITHUB_REPOSITORY_URL}/releases`;
export const CODEXHOST_RELEASES_LATEST_URL = `${CODEXHOST_RELEASES_URL}/latest`;
export const CODEXHOST_ISSUES_URL = `${CODEXHOST_GITHUB_REPOSITORY_URL}/issues`;
export const CODEXHOST_NPM_MANUAL_UPDATE_COMMAND = "npm install -g @liberseek/boft-cli@latest";

export const DEFAULT_RENDERER_SETTINGS_PAGE_IDS = [
  "connections",
  "desktop-extensions",
  "mobile-web",
  "remote-connections",
  "accounts",
  "delegation",
  "session-import",
  "usage-statistics",
  "appearance",
  "updates",
  "about",
] as const;

export const RENDERER_SETTINGS_NAV_SECTIONS = [
  { id: "agents", pageIds: ["connections", "desktop-extensions"] },
  { id: "access", pageIds: ["accounts", "remote-connections", "mobile-web"] },
  { id: "activity", pageIds: ["session-import", "usage-statistics", "harness-schedules"] },
  { id: "general", pageIds: ["appearance", "updates"] },
  { id: "other", pageIds: ["about"] },
] as const;

export type RendererSettingsNavSectionId = (typeof RENDERER_SETTINGS_NAV_SECTIONS)[number]["id"];

export function rendererSettingsNavSectionLabel(
  sectionId: RendererSettingsNavSectionId,
  messages: RendererSettingsMessages,
): string {
  if (sectionId === "agents") return messages.agentsSection;
  if (sectionId === "access") return messages.accessSection;
  if (sectionId === "activity") return messages.activitySection;
  if (sectionId === "general") return messages.generalSection;
  return messages.otherSection;
}

export type DefaultRendererSettingsPageId = (typeof DEFAULT_RENDERER_SETTINGS_PAGE_IDS)[number];

/** Maps removed settings page IDs to their current host page for deep-link compatibility. */
export function resolveLegacyRendererSettingsPageId(pageId: string): string {
  return pageId === "sponsor" ? "about" : pageId;
}

export interface RendererUpdateClient extends GitHubStarClient {
  checkUpdate(params?: UpdateCheckParams): Promise<UpdateCheckResult | null>;
  listReleaseHistory?(params?: UpdateReleaseHistoryParams): Promise<UpdateReleaseHistoryResult>;
  startUpdate(params?: UpdateStartParams): Promise<UpdateStartResult>;
  readUpdateStatus(): Promise<UpdateStatusResult>;
  restartWhenIdle?(params?: UpdateRestartWhenIdleParams): Promise<UpdateRestartWhenIdleResult>;
  cancelRestartWhenIdle?(): Promise<UpdateCancelRestartWhenIdleResult>;
  readUpdateRecovery?(): Promise<UpdateRecoverySnapshot | null>;
  dismissUpdateRecovery?(): Promise<UpdateRecoveryDismissResult>;
  readUpdatePreferences?(): Promise<UpdatePreferences>;
  setUpdatePreferences?(params: UpdatePreferencesSetParams): Promise<UpdatePreferences>;
  getReleaseAnnouncement?(
    params?: ReleaseAnnouncementGetParams,
  ): Promise<ReleaseAnnouncementGetResult | null>;
  acknowledgeReleaseAnnouncement?(params: ReleaseAnnouncementAcknowledgeParams): Promise<void>;
  /** Opens the local codexhost console; absent on Hosts that cannot. */
  openConsole?(): Promise<unknown>;
  openWeb?(input?: WebOpenParams): Promise<unknown>;
  requestWebConnectDevices?(
    input: WebConnectDevicesRequestParams,
  ): Promise<WebConnectDevicesRequestResult>;
  /** Opens or brings forward the CodexHost desktop window; local Host only. */
  openDesktopShell?(): Promise<unknown>;
  openExternalUrl?(url: string): Promise<void>;
}

function consoleSection(
  document: Document,
  messages: RendererSettingsMessages,
  client: RendererUpdateClient | null,
): HTMLElement | null {
  if (!client?.openConsole) return null;
  const openConsole = client.openConsole.bind(client);
  const row = document.createElement("div");
  row.className = "settings-about-link-row settings-about-link-row--action";
  const text = document.createElement("div");
  text.className = "settings-about-link-row__text";
  const title = document.createElement("span");
  title.className = "settings-about-link-row__title";
  title.textContent = messages.aboutConsoleTitle;
  const copy = document.createElement("p");
  copy.className = "settings-about-link-row__desc";
  copy.textContent = messages.aboutConsole;
  const status = document.createElement("p");
  status.className = "settings-update-error";
  status.setAttribute("role", "status");
  status.hidden = true;
  text.append(title, copy, status);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "settings-command-button settings-command-button--secondary";
  button.textContent = messages.aboutConsoleOpen;
  button.addEventListener("click", () => {
    button.disabled = true;
    button.textContent = messages.aboutConsoleOpening;
    status.hidden = true;
    void openConsole()
      .catch((error: unknown) => {
        status.textContent = `${messages.aboutConsoleFailed}: ${error instanceof Error ? error.message : String(error)}`;
        status.hidden = false;
      })
      .finally(() => {
        button.disabled = false;
        button.textContent = messages.aboutConsoleOpen;
      });
  });
  row.append(text, button);
  return row;
}

function createAboutLinkRow(
  document: Document,
  options: {
    title: string;
    description: string;
    href: string;
    meta?: string;
  },
): HTMLElement {
  const link = document.createElement("a");
  link.className = "settings-about-link-row settings-about-link-row--interactive";
  link.href = options.href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  const text = document.createElement("div");
  text.className = "settings-about-link-row__text";
  const title = document.createElement("span");
  title.className = "settings-about-link-row__title";
  title.textContent = options.title;
  const desc = document.createElement("span");
  desc.className = "settings-about-link-row__desc";
  desc.textContent = options.description;
  text.append(title, desc);
  const trailing = document.createElement("span");
  trailing.className = "settings-about-link-row__trailing";
  if (options.meta) {
    const code = document.createElement("code");
    code.textContent = options.meta;
    trailing.append(code);
  }
  trailing.append(createRendererSettingsIcon("external-link", 14));
  link.append(text, trailing);
  return link;
}

function aboutPage(
  messages: RendererSettingsMessages,
  getClient: () => RendererUpdateClient | null = () => null,
): RendererSettingsPageDefinition {
  return Object.freeze({
    id: "about",
    label: messages.pageLabels.about,
    icon: "about",
    mount(context: RendererSettingsPageMountContext) {
      const document = context.content.ownerDocument;
      const page = document.createElement("div");
      page.className = "settings-about-page";

      const header = document.createElement("header");
      header.className = "settings-about-header";
      const headerCopy = document.createElement("div");
      const heading = document.createElement("h1");
      heading.className = "settings-section-label";
      heading.textContent = messages.pageLabels.about;
      const description = document.createElement("p");
      description.className = "settings-page-description";
      description.textContent = messages.aboutDescription;
      headerCopy.append(heading, description);
      header.append(headerCopy);

      const panel = document.createElement("section");
      panel.className = "settings-about-panel";

      const brand = document.createElement("div");
      brand.className = "settings-about-brand";
      const mark = document.createElement("span");
      mark.className = "settings-about-brand__mark";
      mark.append(createRendererColoredBrandMark(document, 28));
      const brandMeta = document.createElement("div");
      brandMeta.className = "settings-about-brand__meta";
      const titleRow = document.createElement("div");
      titleRow.className = "settings-about-brand__title-row";
      const product = document.createElement("strong");
      product.className = "settings-about-product";
      product.textContent = "BOFT CLI";
      const versionBadge = document.createElement("span");
      versionBadge.className = "settings-version-pill";
      versionBadge.hidden = true;
      titleRow.append(product, versionBadge);
      const tagline = document.createElement("p");
      tagline.className = "settings-about-tagline";
      tagline.textContent = messages.aboutTagline;
      brandMeta.append(titleRow, tagline);
      const client = getClient();
      const brandActions = createGitHubStarControl(
        document,
        messages,
        client,
        context.signal,
        true,
      );
      brand.append(mark, brandMeta, brandActions);

      const introduction = document.createElement("div");
      introduction.className = "settings-about-copy";
      for (const paragraphText of messages.aboutParagraphs) {
        const paragraph = document.createElement("p");
        paragraph.textContent = paragraphText;
        introduction.append(paragraph);
      }
      const starCallout = document.createElement("p");
      starCallout.className = "settings-about-star-callout";
      const starCalloutWrap = document.createElement("span");
      starCalloutWrap.style.display = "inline-flex";
      starCalloutWrap.style.alignItems = "center";
      starCalloutWrap.style.flex = "none";
      starCalloutWrap.setAttribute("aria-hidden", "true");
      starCalloutWrap.append(createRendererSettingsIcon("star-filled", 14));
      const starCalloutText = document.createElement("span");
      starCalloutText.textContent = messages.aboutStarCallout;
      starCallout.append(starCalloutWrap, starCalloutText);
      panel.append(brand, introduction, starCallout);

      const linksGroup = document.createElement("section");
      linksGroup.className = "settings-about-links-section";
      const linksTitle = document.createElement("h2");
      linksTitle.className = "settings-about-links-title";
      linksTitle.textContent = messages.aboutLinksTitle;
      const linksCard = document.createElement("div");
      linksCard.className = "settings-about-links-card";
      linksCard.append(
        createAboutLinkRow(document, {
          title: messages.aboutRepository,
          description: messages.aboutRepositoryDescription,
          href: CODEXHOST_GITHUB_REPOSITORY_URL,
          meta: "LIBERSEEK/BOFT-CLI",
        }),
        createAboutLinkRow(document, {
          title: messages.aboutReleases,
          description: messages.aboutReleasesDescription,
          href: CODEXHOST_RELEASES_URL,
        }),
        createAboutLinkRow(document, {
          title: messages.aboutIssues,
          description: messages.aboutIssuesDescription,
          href: CODEXHOST_ISSUES_URL,
        }),
      );
      const consoleEntry = consoleSection(document, messages, client);
      if (consoleEntry) linksCard.append(consoleEntry);
      linksGroup.append(linksTitle, linksCard);

      page.append(header, panel, linksGroup);
      context.content.append(page);

      if (client) {
        void runBoundedRendererUpdateRequest(() => client.checkUpdate(), context.signal)
          .then((result) => {
            if (context.signal.aborted || !result?.currentVersion) return;
            versionBadge.textContent = `v${result.currentVersion}`;
            versionBadge.hidden = false;
          })
          .catch(() => {
            // Version badge is optional enhancement on About.
          });
      }
      return undefined;
    },
  });
}

function updatesPage(
  messages: RendererSettingsMessages,
  getClient: () => RendererUpdateClient | null,
  updateCache?: RendererUpdatePageCache,
): RendererSettingsPageDefinition {
  return createUpdatesSettingsPage(
    messages,
    getClient,
    {
      releasesUrl: CODEXHOST_RELEASES_URL,
      releasesLatestUrl: CODEXHOST_RELEASES_LATEST_URL,
      npmManualCommand: CODEXHOST_NPM_MANUAL_UPDATE_COMMAND,
    },
    updateCache,
  );
}

export function createDefaultRendererSettingsPages(
  messages: RendererSettingsMessages = DEFAULT_RENDERER_SETTINGS_MESSAGES,
  getUpdateClient: () => RendererUpdateClient | null = () => null,
  getDiagnostics: () => RendererConnectionDiagnostics | null = () => null,
  getAccountClient: () => RendererCodexAccountClient | null = () => null,
  getSessionImportClient: (hostId?: string) => RendererSessionImportClient | null = () => null,
  openImportedThread: RendererImportedThreadOpener | null = () =>
    Promise.reject(new Error("Imported Thread navigation is unavailable")),
  getLoadedSessionsClient: () => LoadedSessionsClient | null = () => null,
  getRemoteConnections: () => RemoteConnectionsControl | null = () => null,
  requestUsageStatistics: RendererUsageStatisticsRequest = () =>
    Promise.reject(new Error("Local Host connection is unavailable")),
  usageStatisticsHosts?: RendererUsageStatisticsHostsProvider,
  harnessSchedules?: HarnessSchedulesPageOptions,
  getDesktopExtensionsClient: () => RendererDesktopExtensionsClient | null = () => null,
  pluginPages?: RendererSettingsPluginPagesSource,
  getDelegationClient: () => RendererDelegationClient | null = () => null,
  getMobileWebClient: () => RendererMobileWebClient | null = getUpdateClient,
  accountsOptions?: AccountsSettingsPageOptions,
  updateCache?: RendererUpdatePageCache,
  annualReportShareTransport?: AnnualReportShareTransport,
): readonly RendererSettingsPageDefinition[] {
  return Object.freeze([
    createConnectionsSettingsPage(messages, getDiagnostics, undefined, getRemoteConnections, () => {
      const client = getUpdateClient();
      return client?.openExternalUrl?.bind(client);
    }),
    createDesktopExtensionsSettingsPage(messages, getDesktopExtensionsClient, pluginPages),
    createMobileWebPage(messages, getMobileWebClient),
    createRemoteConnectionsPage(messages, getRemoteConnections),
    createAccountsSettingsPage(messages, getAccountClient, getDiagnostics, accountsOptions),
    createDelegationSettingsPage(messages, getDiagnostics, getDelegationClient),
    ...(harnessSchedules ? [createHarnessSchedulesPage(messages, harnessSchedules)] : []),
    createSessionImportSettingsPage(
      messages,
      getSessionImportClient,
      openImportedThread,
      getDiagnostics,
    ),
    createUsageStatisticsPage(
      consoleMessages(messages.locale),
      requestUsageStatistics,
      messages.locale,
      usageStatisticsHosts,
      annualReportShareTransport,
    ),
    createAppearanceSettingsPage(messages, getLoadedSessionsClient, () => {
      const client = getUpdateClient();
      return client?.openDesktopShell?.bind(client);
    }),
    updatesPage(messages, getUpdateClient, updateCache),
    aboutPage(messages, getUpdateClient),
  ]);
}

export function createDefaultRendererSettingsRegistry(
  messages: RendererSettingsMessages = DEFAULT_RENDERER_SETTINGS_MESSAGES,
  getUpdateClient: () => RendererUpdateClient | null = () => null,
  getDiagnostics: () => RendererConnectionDiagnostics | null = () => null,
  getAccountClient: () => RendererCodexAccountClient | null = () => null,
  getSessionImportClient: (hostId?: string) => RendererSessionImportClient | null = () => null,
  openImportedThread?: RendererImportedThreadOpener,
  requestUsageStatistics?: RendererUsageStatisticsRequest,
  usageStatisticsHosts?: RendererUsageStatisticsHostsProvider,
  getDesktopExtensionsClient?: () => RendererDesktopExtensionsClient | null,
  getDelegationClient?: () => RendererDelegationClient | null,
): RendererSettingsPageRegistry {
  return createRendererSettingsPageRegistry(
    createDefaultRendererSettingsPages(
      messages,
      getUpdateClient,
      getDiagnostics,
      getAccountClient,
      getSessionImportClient,
      openImportedThread,
      undefined,
      undefined,
      requestUsageStatistics,
      usageStatisticsHosts,
      undefined,
      getDesktopExtensionsClient,
      undefined,
      getDelegationClient,
    ),
  );
}

export type { AccountsSettingsPageOptions, RendererCodexAccountClient } from "./accounts-page.js";
export type { RendererDelegationClient } from "./delegation-page.js";
export type { RendererDesktopExtensionsClient } from "./desktop-extensions-page.js";
