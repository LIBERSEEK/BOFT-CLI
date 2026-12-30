import fs from "node:fs";
import path from "node:path";

import {
  DEFAULT_APP_ICON,
  DEFAULT_MENU_BAR_ICON,
  SHELL_APP_ICON_FILE,
  type AppIconPreset,
  type AppIconStatePayload,
  type MenuBarIconPreset,
} from "../../shared/contracts.js";
import { writeJsonAtomicSync } from "./fs-atomic.js";

/** BOFT CLI uses a single icon; normalize legacy/otter presets back to default. */
export function normalizeAppIcon(_value: unknown): AppIconPreset {
  return DEFAULT_APP_ICON;
}

/** BOFT CLI uses a single menu bar icon; normalize legacy/otter presets back to default. */
export function normalizeMenuBarIcon(_value: unknown): MenuBarIconPreset {
  return DEFAULT_MENU_BAR_ICON;
}

export function resolveDockIconFilename(icon: AppIconPreset): string {
  switch (icon) {
    case "otter-white":
      return "dock-otter-white.png";
    case "otter-wave":
      return "dock-otter-wave.png";
    case "otter-midnight":
      return "dock-otter-midnight.png";
    default:
      return "dock.png";
  }
}

export function resolveDockIconPath(iconsDir: string, icon: AppIconPreset): string | null {
  const candidates =
    icon === DEFAULT_APP_ICON
      ? [resolveDockIconFilename(DEFAULT_APP_ICON)]
      : [resolveDockIconFilename(icon), resolveDockIconFilename(DEFAULT_APP_ICON)];
  for (const filename of candidates) {
    const candidate = path.join(iconsDir, filename);
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch {
      // ignore fs errors
    }
  }
  return null;
}

export function resolveEffectiveMenuBarIcon(
  icon: AppIconPreset,
  menuBarIcon: MenuBarIconPreset = DEFAULT_MENU_BAR_ICON,
): AppIconPreset {
  if (menuBarIcon === "obsidian") return "obsidian";
  if (menuBarIcon === "otter") return "otter-white";
  return icon;
}

export function isMacOsTemplateMenuBarIcon(
  icon: AppIconPreset,
  menuBarIcon: MenuBarIconPreset = DEFAULT_MENU_BAR_ICON,
): boolean {
  return resolveEffectiveMenuBarIcon(icon, menuBarIcon) === "obsidian";
}

export function resolveTrayIconFilename(
  icon: AppIconPreset,
  isMac: boolean,
  menuBarIcon: MenuBarIconPreset = DEFAULT_MENU_BAR_ICON,
): string {
  const effective = resolveEffectiveMenuBarIcon(icon, menuBarIcon);
  if (isMac && effective === "obsidian") {
    return "tray-macos.png";
  }
  switch (effective) {
    case "otter-white":
      return "tray-otter-white.png";
    case "otter-wave":
      return "tray-otter-wave.png";
    case "otter-midnight":
      return "tray-otter-midnight.png";
    default:
      return "tray.png";
  }
}

export function persistAppIcon(
  dataDir: string,
  icon: AppIconPreset,
  menuBarIcon: MenuBarIconPreset = DEFAULT_MENU_BAR_ICON,
): string {
  const filePath = path.join(dataDir, SHELL_APP_ICON_FILE);
  writeJsonAtomicSync(filePath, { icon, menuBarIcon }, 0o600);
  return filePath;
}

export class AppIconController {
  private icon: AppIconPreset;
  private menuBarIcon: MenuBarIconPreset;
  private revision = 0;
  private lastPersisted: { icon: AppIconPreset; menuBarIcon: MenuBarIconPreset } | null;

  private constructor(
    icon: AppIconPreset,
    menuBarIcon: MenuBarIconPreset,
    persisted: { icon: AppIconPreset; menuBarIcon: MenuBarIconPreset } | null,
  ) {
    this.icon = icon;
    this.menuBarIcon = menuBarIcon;
    this.lastPersisted = persisted;
  }

  static load(dataDir: string): AppIconController {
    const filePath = path.join(dataDir, SHELL_APP_ICON_FILE);
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
        icon?: unknown;
        menuBarIcon?: unknown;
      };
      if (typeof raw?.icon === "string" || typeof raw?.menuBarIcon === "string") {
        const icon = normalizeAppIcon(raw.icon);
        const menuBarIcon = normalizeMenuBarIcon(raw.menuBarIcon);
        return new AppIconController(icon, menuBarIcon, { icon, menuBarIcon });
      }
    } catch {
      // ignore missing or corrupt file
    }
    return new AppIconController(DEFAULT_APP_ICON, DEFAULT_MENU_BAR_ICON, {
      icon: DEFAULT_APP_ICON,
      menuBarIcon: DEFAULT_MENU_BAR_ICON,
    });
  }

  getState(): AppIconStatePayload {
    return {
      icon: this.icon,
      menuBarIcon: this.menuBarIcon,
      revision: this.revision,
    };
  }

  getIcon(): AppIconPreset {
    return this.icon;
  }

  getMenuBarIcon(): MenuBarIconPreset {
    return this.menuBarIcon;
  }

  commit(
    icon: AppIconPreset,
    menuBarIcon: MenuBarIconPreset = this.menuBarIcon,
  ): { state: AppIconStatePayload; changed: boolean } {
    const nextIcon = normalizeAppIcon(icon);
    const nextMenuBarIcon = normalizeMenuBarIcon(menuBarIcon);
    if (nextIcon === this.icon && nextMenuBarIcon === this.menuBarIcon) {
      return { state: this.getState(), changed: false };
    }
    this.icon = nextIcon;
    this.menuBarIcon = nextMenuBarIcon;
    this.revision += 1;
    return { state: this.getState(), changed: true };
  }

  persistIfChanged(dataDir: string): void {
    if (
      this.lastPersisted?.icon === this.icon &&
      this.lastPersisted?.menuBarIcon === this.menuBarIcon
    ) {
      return;
    }
    try {
      persistAppIcon(dataDir, this.icon, this.menuBarIcon);
      this.lastPersisted = { icon: this.icon, menuBarIcon: this.menuBarIcon };
    } catch (error) {
      console.error("CodexHost: could not save desktop shell app icon setting:", error);
    }
  }
}
