#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { lstat, readdir } from "node:fs/promises";
import path from "node:path";

function run(command, arguments_) {
  return execFileSync(command, arguments_, { encoding: "utf8" }).trim();
}

async function walkFiles(root, current = root) {
  const entries = await readdir(current, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(current, entry.name);
    const metadata = await lstat(absolute);
    if (metadata.isDirectory()) files.push(...(await walkFiles(root, absolute)));
    else if (metadata.isFile()) files.push(absolute);
  }
  return files;
}

export async function verifyUniversalApp(appPath) {
  if (process.platform !== "darwin") throw new Error("universal app verification requires macOS");
  const machOFiles = [];
  for (const filePath of await walkFiles(appPath)) {
    if (!run("/usr/bin/file", ["-b", filePath]).startsWith("Mach-O ")) continue;
    const architectures = new Set(run("/usr/bin/lipo", ["-archs", filePath]).split(/\s+/u));
    if (!architectures.has("arm64") || !architectures.has("x86_64")) {
      throw new Error(
        `${path.relative(appPath, filePath)} is missing a required architecture (found ${[...architectures].join(" ")})`,
      );
    }
    machOFiles.push(filePath);
  }
  if (machOFiles.length === 0) throw new Error("app contains no Mach-O files");
  return { machOCount: machOFiles.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    if (process.argv.length !== 3) {
      throw new Error("usage: verify-macos-universal.mjs <app-path>");
    }
    const result = await verifyUniversalApp(process.argv[2]);
    console.log(`Verified ${result.machOCount} Mach-O files contain arm64 and x86_64.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
