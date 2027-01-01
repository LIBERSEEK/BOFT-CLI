import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  AppIconController,
  isMacOsTemplateMenuBarIcon,
  normalizeAppIcon,
  normalizeMenuBarIcon,
  resolveDockIconFilename,
  resolveEffectiveMenuBarIcon,
  resolveTrayIconFilename,
} from "../../src/main/core/app-icon.js";
import {
  DEFAULT_APP_ICON,
  DEFAULT_MENU_BAR_ICON,
  SHELL_APP_ICON_FILE,
} from "../../src/shared/contracts.js";

describe("desktop-shell app icon controller", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("normalizes app and menu bar presets with BOFT default and maps dock/tray icon filenames", () => {
    expect(DEFAULT_APP_ICON).toBe("boft");
    expect(normalizeAppIcon("boft")).toBe("boft");
    expect(normalizeAppIcon("obsidian")).toBe("obsidian");
    expect(normalizeAppIcon("otter-wave")).toBe("otter-wave");
    expect(normalizeAppIcon(" OTTER-MIDNIGHT ")).toBe("otter-midnight");
    expect(normalizeAppIcon("bogus")).toBe(DEFAULT_APP_ICON);

    expect(resolveDockIconFilename("boft")).toBe("dock.png");
    expect(resolveDockIconFilename("obsidian")).toBe("dock-obsidian.png");
    expect(resolveDockIconFilename("otter-white")).toBe("dock-otter-white.png");
    expect(resolveDockIconFilename("otter-wave")).toBe("dock-otter-wave.png");
    expect(resolveDockIconFilename("otter-midnight")).toBe("dock-otter-midnight.png");

    // macOS menu bar: BOFT and Classic use native monochrome templates, while Otter shows full-color original
    expect(resolveTrayIconFilename("boft", true, "follow")).toBe("tray-macos.png");
    expect(isMacOsTemplateMenuBarIcon("boft", "follow")).toBe(true);
    expect(resolveTrayIconFilename("obsidian", true, "follow")).toBe("tray-macos-obsidian.png");
    expect(isMacOsTemplateMenuBarIcon("obsidian", "follow")).toBe(true);
    expect(resolveTrayIconFilename("otter-wave", true, "follow")).toBe("tray-otter-wave.png");
    expect(isMacOsTemplateMenuBarIcon("otter-wave", "follow")).toBe(false);
    expect(resolveTrayIconFilename("otter-midnight", true, "boft")).toBe("tray-macos.png");
    expect(isMacOsTemplateMenuBarIcon("otter-midnight", "boft")).toBe(true);
    expect(resolveTrayIconFilename("otter-midnight", true, "obsidian")).toBe(
      "tray-macos-obsidian.png",
    );
    expect(isMacOsTemplateMenuBarIcon("otter-midnight", "obsidian")).toBe(true);
    expect(resolveTrayIconFilename("boft", true, "otter")).toBe("tray-otter-white.png");
    expect(isMacOsTemplateMenuBarIcon("boft", "otter")).toBe(false);
    expect(resolveEffectiveMenuBarIcon("otter-wave", "otter")).toBe("otter-white");
    expect(normalizeMenuBarIcon(" BOFT ")).toBe("boft");
    expect(normalizeMenuBarIcon(" OBSIDIAN ")).toBe("obsidian");
    expect(normalizeMenuBarIcon("invalid")).toBe(DEFAULT_MENU_BAR_ICON);

    // Non-macOS uses per-variant tray icons
    expect(resolveTrayIconFilename("boft", false, "follow")).toBe("tray.png");
    expect(resolveTrayIconFilename("obsidian", false, "follow")).toBe("tray-obsidian.png");
    expect(resolveTrayIconFilename("otter-white", false, "follow")).toBe("tray-otter-white.png");
    expect(resolveTrayIconFilename("otter-wave", false, "follow")).toBe("tray-otter-wave.png");
    expect(resolveTrayIconFilename("otter-midnight", false, "boft")).toBe("tray.png");
    expect(resolveTrayIconFilename("otter-midnight", false, "obsidian")).toBe("tray-obsidian.png");
    expect(resolveTrayIconFilename("boft", false, "otter")).toBe("tray-otter-white.png");
  });

  it("persists and reloads app icon and menu bar icon choices", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "codexhost-app-icon-"));
    tempDirs.push(dir);

    const initial = AppIconController.load(dir);
    expect(initial.getIcon()).toBe(DEFAULT_APP_ICON);
    expect(initial.getMenuBarIcon()).toBe(DEFAULT_MENU_BAR_ICON);

    const updated = initial.commit("otter-wave", "obsidian");
    expect(updated.changed).toBe(true);
    expect(updated.state.icon).toBe("otter-wave");
    expect(updated.state.menuBarIcon).toBe("obsidian");
    initial.persistIfChanged(dir);

    const saved = JSON.parse(fs.readFileSync(path.join(dir, SHELL_APP_ICON_FILE), "utf8")) as {
      icon?: string;
      menuBarIcon?: string;
    };
    expect(saved).toEqual({ icon: "otter-wave", menuBarIcon: "obsidian" });

    const reloaded = AppIconController.load(dir);
    expect(reloaded.getIcon()).toBe("otter-wave");
    expect(reloaded.getMenuBarIcon()).toBe("obsidian");

    const unchanged = reloaded.commit("otter-wave", "obsidian");
    expect(unchanged.changed).toBe(false);
  });
});
