#!/usr/bin/env node
import { execFileSync, spawn } from "node:child_process";
import { lstat, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const backgroundPath = path.join(scriptDirectory, "assets", "installer-background.png");

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function run(command, arguments_) {
  return execFileSync(command, arguments_, { encoding: "utf8" }).trim();
}

function runCreateDmg(arguments_) {
  return new Promise((resolve, reject) => {
    const child = spawn("create-dmg", arguments_, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      stdout += chunk;
      process.stdout.write(chunk);
    });
    child.stderr.setEncoding("utf8").on("data", (chunk) => {
      stderr += chunk;
      process.stderr.write(chunk);
    });
    child.on("error", reject);
    child.on("close", (code, signal) => {
      resolve({ code, signal, stdout, stderr });
    });
  });
}

async function existingIntermediateImages(outputDirectory, dmgName) {
  const prefix = `rw.`;
  const suffix = `.${dmgName}`;
  const entries = await readdir(outputDirectory, { withFileTypes: true });
  return entries
    .filter(
      (entry) => entry.isFile() && entry.name.startsWith(prefix) && entry.name.endsWith(suffix),
    )
    .map((entry) => path.join(outputDirectory, entry.name));
}

async function detachMountedImage(mountDirectory) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      run("/usr/bin/hdiutil", ["detach", mountDirectory]);
      return;
    } catch {
      await wait(1_000);
    }
  }
  try {
    run("/usr/bin/hdiutil", ["detach", "-force", mountDirectory]);
    return;
  } catch (error) {
    throw new Error(`could not detach create-dmg volume ${mountDirectory}`, {
      cause: error,
    });
  }
}

async function finishCreateDmgFailure({ result, outputDirectory, dmgName, dmgPath }) {
  const intermediates = await existingIntermediateImages(outputDirectory, dmgName);
  if (intermediates.length !== 1) {
    throw new Error(
      `create-dmg failed with status ${result.code ?? result.signal}, and left ${intermediates.length} usable intermediate images`,
    );
  }

  const mountDirectory = /^Mount dir:\s+(.+)$/mu.exec(result.stdout)?.[1]?.trim();
  if (mountDirectory) await detachMountedImage(mountDirectory);

  run("/usr/bin/hdiutil", [
    "convert",
    intermediates[0],
    "-format",
    "UDZO",
    "-imagekey",
    "zlib-level=9",
    "-o",
    dmgPath,
  ]);
  await rm(intermediates[0], { force: true });
}

export async function createMacosDmg({ appPath, dmgPath }) {
  if (process.platform !== "darwin") throw new Error("macOS DMG creation requires macOS");
  const appMetadata = await lstat(appPath).catch((error) => {
    throw new Error(`universal app is unavailable: ${error.message}`, { cause: error });
  });
  if (!appMetadata.isDirectory()) throw new Error(`universal app is not a directory: ${appPath}`);

  const outputDirectory = path.dirname(dmgPath);
  const dmgName = path.basename(dmgPath);
  await mkdir(outputDirectory, { recursive: true });
  const stageDirectory = await mkdtemp(path.join(outputDirectory, ".universal-dmg-stage-"));
  const stageApp = path.join(stageDirectory, "BOFT.app");
  await rm(dmgPath, { force: true });

  try {
    run("/usr/bin/ditto", [appPath, stageApp]);
    const output = await runCreateDmg([
      "--volname",
      "BOFT CLI",
      "--volicon",
      path.join(appPath, "Contents", "Resources", "codexhost.icns"),
      "--background",
      backgroundPath,
      "--window-pos",
      "200",
      "120",
      "--window-size",
      "800",
      "400",
      "--icon-size",
      "120",
      "--icon",
      "BOFT.app",
      "200",
      "190",
      "--hide-extension",
      "BOFT.app",
      "--app-drop-link",
      "600",
      "185",
      dmgPath,
      stageDirectory,
    ]);

    if (output.code !== 0) {
      await finishCreateDmgFailure({ result: output, outputDirectory, dmgName, dmgPath });
    }
    run("/usr/bin/hdiutil", ["verify", dmgPath]);
    const outputMetadata = await lstat(dmgPath);
    if (!outputMetadata.isFile() || outputMetadata.size === 0) {
      throw new Error(`universal DMG is missing or empty: ${dmgPath}`);
    }
  } finally {
    await rm(stageDirectory, { recursive: true, force: true });
  }

  return { dmgPath, size: (await lstat(dmgPath)).size };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    if (process.argv.length !== 4) {
      throw new Error("usage: macos/create-dmg.mjs <app-path> <dmg-path>");
    }
    const result = await createMacosDmg({ appPath: process.argv[2], dmgPath: process.argv[3] });
    console.log(`Created ${result.dmgPath} (${result.size} bytes).`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
