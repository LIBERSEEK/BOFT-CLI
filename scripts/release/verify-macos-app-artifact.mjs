#!/usr/bin/env node
import { lstat, readlink } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

export async function verifyMacosAppArtifact(appPath) {
  const executablePath = path.join(appPath, "Contents", "MacOS", "codexhost");
  const launcherLinkPath = path.join(appPath, "Contents", "MacOS", "boft");
  const executable = await lstat(executablePath).catch((error) => {
    throw new Error(`main executable is missing: ${executablePath}`, { cause: error });
  });
  if (!executable.isFile() || (executable.mode & 0o111) === 0) {
    throw new Error(`main executable is missing execute permission: ${executablePath}`);
  }

  const launcherLink = await lstat(launcherLinkPath).catch((error) => {
    throw new Error(`launcher symlink is missing: ${launcherLinkPath}`, { cause: error });
  });
  if (!launcherLink.isSymbolicLink() || (await readlink(launcherLinkPath)) !== "codexhost") {
    throw new Error(`launcher must remain a symlink to codexhost: ${launcherLinkPath}`);
  }
  return { executablePath, launcherLinkPath };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) {
      throw new Error("usage: verify-macos-app-artifact.mjs <app-path>");
    }
    await verifyMacosAppArtifact(process.argv[2]);
    console.log("Verified macOS app executable permission and launcher symlink.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
