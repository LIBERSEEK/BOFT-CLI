#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import {
  chmod,
  cp,
  lstat,
  mkdir,
  readdir,
  readFile,
  readlink,
  rename,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

import { MACOS_APP_ENTITLEMENTS_PATH, signMacosShellBundle } from "./macos-shell-bundle.mjs";

const SIGNATURE_DIRECTORY = "_CodeSignature";
const CODE_RESOURCES_FILE = "CodeResources";
const MACOS_NODE_ENTITLEMENTS_PATH = path.resolve(
  import.meta.dirname,
  "macos",
  "entitlements-node.plist",
);

function run(command, arguments_, options = {}) {
  return execFileSync(command, arguments_, { encoding: "utf8", ...options }).trim();
}

async function walk(root, current = root) {
  const entries = await readdir(current, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));
  const files = [];
  for (const entry of entries) {
    if (entry.name === SIGNATURE_DIRECTORY || entry.name === CODE_RESOURCES_FILE) continue;
    const absolute = path.join(current, entry.name);
    const relative = path.relative(root, absolute).split(path.sep).join("/");
    const metadata = await lstat(absolute);
    if (metadata.isDirectory()) {
      files.push({ relative, kind: "directory", mode: metadata.mode & 0o777 });
      files.push(...(await walk(root, absolute)));
    } else if (metadata.isSymbolicLink()) {
      files.push({ relative, kind: "symlink", target: await readlink(absolute) });
    } else if (metadata.isFile()) {
      files.push({ relative, kind: "file", mode: metadata.mode & 0o777, absolute });
    } else {
      throw new Error(`app contains an unsupported filesystem entry: ${relative}`);
    }
  }
  return files;
}

async function removeCodeSignatures(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.name === CODE_RESOURCES_FILE && !entry.isDirectory()) {
      await rm(absolute, { force: true });
      continue;
    }
    if (!entry.isDirectory()) continue;
    if (entry.name === SIGNATURE_DIRECTORY) {
      await rm(absolute, { recursive: true, force: true });
    } else {
      await removeCodeSignatures(absolute);
    }
  }
}

function isMachO(filePath) {
  return run("/usr/bin/file", ["-b", filePath]).startsWith("Mach-O ");
}

function canonicalRelativePath(relative, targetArchitecture) {
  const architecture = targetArchitecture === "arm64" ? "arm64" : "x64";
  const snapshotArchitecture = targetArchitecture === "arm64" ? "arm64" : "x86_64";
  return relative
    .replaceAll(`@koromix/koffi-darwin-${architecture}`, "@koromix/koffi-darwin-{arch}")
    .replaceAll(`darwin_${architecture}`, "darwin_{arch}")
    .replaceAll(`prebuilds/darwin-${architecture}`, "prebuilds/darwin-{arch}")
    .replaceAll(
      `v8_context_snapshot.${snapshotArchitecture}.bin`,
      "v8_context_snapshot.{arch}.bin",
    );
}

function isElectronV8Snapshot(relative) {
  return (
    relative.endsWith("/v8_context_snapshot.arm64.bin") ||
    relative.endsWith("/v8_context_snapshot.x86_64.bin")
  );
}

function isKoffiManifest(relative) {
  return (
    relative.startsWith("Contents/Resources/app/web-modules/node_modules/@koromix/") &&
    relative.endsWith("/package.json")
  );
}

function normalizedKoffiText(contents) {
  return contents.replaceAll("arm64", "{arch}").replaceAll("x64", "{arch}");
}

async function matchingKoffiManifests(arm, x64) {
  const [armManifest, x64Manifest] = await Promise.all([
    readFile(arm.absolute, "utf8").then(JSON.parse),
    readFile(x64.absolute, "utf8").then(JSON.parse),
  ]);
  if (
    armManifest.name !== "@koromix/koffi-darwin-arm64" ||
    x64Manifest.name !== "@koromix/koffi-darwin-x64" ||
    armManifest.version !== x64Manifest.version ||
    JSON.stringify(armManifest.cpu) !== '["arm64"]' ||
    JSON.stringify(x64Manifest.cpu) !== '["x64"]'
  ) {
    return false;
  }

  const normalize = (manifest) => ({
    ...manifest,
    name: "@koromix/koffi-darwin-{arch}",
    description: normalizedKoffiText(manifest.description),
    cpu: ["{arch}"],
  });
  return JSON.stringify(normalize(armManifest)) === JSON.stringify(normalize(x64Manifest));
}

async function assertSameLayout(armFiles, x64Files) {
  const armByPath = new Map(
    armFiles.map((file) => [canonicalRelativePath(file.relative, "arm64"), file]),
  );
  const x64ByPath = new Map(
    x64Files.map((file) => [canonicalRelativePath(file.relative, "x64"), file]),
  );
  const paths = [...new Set([...armByPath.keys(), ...x64ByPath.keys()])].sort();
  const differences = [];
  const entries = [];
  for (const relative of paths) {
    const arm = armByPath.get(relative);
    const x64 = x64ByPath.get(relative);
    if (!arm || !x64 || arm.kind !== x64.kind) {
      differences.push(`${arm?.relative ?? relative} <-> ${x64?.relative ?? relative}`);
      continue;
    }
    if (arm.kind === "symlink") {
      if (arm.target !== x64.target) differences.push(`${arm.relative} <-> ${x64.relative}`);
      else entries.push({ arm, x64, mergeMachO: false });
      continue;
    }
    if (arm.kind !== "file") {
      if (arm.mode !== x64.mode) differences.push(`${arm.relative} <-> ${x64.relative}`);
      else entries.push({ arm, x64, mergeMachO: false });
      continue;
    }
    const architectureSpecific = arm.relative !== x64.relative;
    if (arm.relative.endsWith("/codexhost-distribution.json")) {
      const [armMetadata, x64Metadata] = await Promise.all([
        readFile(arm.absolute, "utf8").then(JSON.parse),
        readFile(x64.absolute, "utf8").then(JSON.parse),
      ]);
      const { target: armTarget, ...armCommon } = armMetadata;
      const { target: x64Target, ...x64Common } = x64Metadata;
      if (
        JSON.stringify(armCommon) !== JSON.stringify(x64Common) ||
        armTarget !== "macos-arm64" ||
        x64Target !== "macos-x64" ||
        armMetadata.distribution !== "installer" ||
        arm.mode !== x64.mode
      ) {
        differences.push(arm.relative);
      } else {
        entries.push({ arm, x64, mergeMachO: false });
      }
      continue;
    }
    const armMachO = isMachO(arm.absolute);
    const x64MachO = isMachO(x64.absolute);
    if (armMachO !== x64MachO || arm.mode !== x64.mode) {
      differences.push(`${arm.relative} <-> ${x64.relative}`);
    } else if (armMachO) {
      entries.push({ arm, x64, mergeMachO: true, architectureSpecific });
    } else if (
      architectureSpecific &&
      isKoffiManifest(arm.relative) &&
      isKoffiManifest(x64.relative)
    ) {
      if (!(await matchingKoffiManifests(arm, x64))) {
        differences.push(`${arm.relative} <-> ${x64.relative}`);
      } else {
        entries.push({ arm, x64, mergeMachO: false, architectureSpecific: true });
      }
    } else if (
      architectureSpecific &&
      arm.relative.includes("/node_modules/@koromix/koffi-darwin-") &&
      x64.relative.includes("/node_modules/@koromix/koffi-darwin-")
    ) {
      const [armText, x64Text] = await Promise.all([
        readFile(arm.absolute, "utf8"),
        readFile(x64.absolute, "utf8"),
      ]);
      if (normalizedKoffiText(armText) !== normalizedKoffiText(x64Text)) {
        differences.push(`${arm.relative} <-> ${x64.relative}`);
      } else {
        entries.push({ arm, x64, mergeMachO: false, architectureSpecific: true });
      }
    } else if (
      architectureSpecific &&
      isElectronV8Snapshot(arm.relative) &&
      isElectronV8Snapshot(x64.relative)
    ) {
      entries.push({ arm, x64, mergeMachO: false, architectureSpecific: true });
    } else if (!architectureSpecific) {
      const [armBytes, x64Bytes] = await Promise.all([
        readFile(arm.absolute),
        readFile(x64.absolute),
      ]);
      if (!armBytes.equals(x64Bytes)) differences.push(arm.relative);
      else entries.push({ arm, x64, mergeMachO: false });
    } else {
      const [armBytes, x64Bytes] = await Promise.all([
        readFile(arm.absolute),
        readFile(x64.absolute),
      ]);
      if (!armBytes.equals(x64Bytes)) differences.push(`${arm.relative} <-> ${x64.relative}`);
      else entries.push({ arm, x64, mergeMachO: false, architectureSpecific: true });
    }
  }
  if (differences.length > 0) {
    throw new Error(`app inputs differ at non-mergeable paths:\n${differences.join("\n")}`);
  }
  return entries;
}

export async function mergeUniversalApp({ arm64App, x64App, outputApp, sign = true }) {
  if (process.platform !== "darwin") throw new Error("universal macOS app merging requires macOS");
  const [armFiles, x64Files] = await Promise.all([walk(arm64App), walk(x64App)]);
  const entries = await assertSameLayout(armFiles, x64Files);

  await rm(outputApp, { recursive: true, force: true });
  await mkdir(path.dirname(outputApp), { recursive: true });
  await cp(arm64App, outputApp, { recursive: true, verbatimSymlinks: true });
  await removeCodeSignatures(outputApp);

  const distributionMetadata = entries.find(
    ({ arm }) => arm.relative === "Contents/Resources/app/codexhost-distribution.json",
  )?.arm;
  if (!distributionMetadata) throw new Error("app is missing codexhost-distribution.json");
  const metadataPath = path.join(outputApp, ...distributionMetadata.relative.split("/"));
  const metadata = JSON.parse(await readFile(metadataPath, "utf8"));
  metadata.target = "macos-universal";
  await writeFile(metadataPath, `${JSON.stringify(metadata)}\n`, "utf8");

  let mergedMachOCount = 0;
  for (const { arm, x64, mergeMachO, architectureSpecific } of entries) {
    if (arm.relative !== x64.relative) {
      const x64Output = path.join(outputApp, ...x64.relative.split("/"));
      if (x64.kind === "directory") {
        await mkdir(x64Output, { recursive: true, mode: x64.mode });
        await chmod(x64Output, x64.mode);
      } else if (x64.kind === "file") {
        await mkdir(path.dirname(x64Output), { recursive: true });
        await cp(x64.absolute, x64Output);
        await chmod(x64Output, x64.mode);
      } else {
        await mkdir(path.dirname(x64Output), { recursive: true });
        await symlink(x64.target, x64Output);
      }
    }
    if (!mergeMachO) continue;
    const armOutput = path.join(outputApp, ...arm.relative.split("/"));
    const x64Output = path.join(outputApp, ...x64.relative.split("/"));
    const outputFiles = architectureSpecific ? [armOutput, x64Output] : [armOutput];
    const temporaryFile = `${armOutput}.universal-tmp`;
    try {
      run("/usr/bin/lipo", ["-create", arm.absolute, x64.absolute, "-output", temporaryFile]);
      const destinations = outputFiles.map((outputFile) => ({
        outputFile,
        temporary: outputFile === armOutput ? temporaryFile : `${outputFile}.universal-tmp`,
      }));
      for (const destination of destinations.slice(1)) {
        await mkdir(path.dirname(destination.temporary), { recursive: true });
        await cp(temporaryFile, destination.temporary);
      }
      for (const destination of destinations) {
        await chmod(destination.temporary, arm.mode);
        await rename(destination.temporary, destination.outputFile);
      }
      mergedMachOCount += 1;
    } catch (error) {
      await rm(temporaryFile, { force: true });
      throw new Error(`failed to merge Mach-O file ${arm.relative}: ${error.message}`, {
        cause: error,
      });
    }
  }
  if (mergedMachOCount === 0) throw new Error("app contains no Mach-O files to merge");

  if (sign) {
    const identity = process.env.CODEXHOST_MACOS_SIGN_IDENTITY || "-";
    const helperShellApp = path.join(outputApp, "Contents", "Helpers", "CodexHost.app");
    if (existsSync(helperShellApp)) {
      const signItem = (target, entitlements) => {
        const args =
          identity === "-"
            ? ["--force", "--sign", "-", target]
            : [
                "--force",
                "--options",
                "runtime",
                "--timestamp",
                ...(entitlements ? ["--entitlements", entitlements] : []),
                "--sign",
                identity,
                target,
              ];
        execFileSync("/usr/bin/codesign", args, { stdio: "inherit" });
      };
      const signLibrary = (target) => {
        const args =
          identity === "-"
            ? ["--force", "--sign", "-", target]
            : ["--force", "--timestamp", "--sign", identity, target];
        execFileSync("/usr/bin/codesign", args, { stdio: "inherit" });
      };
      for (const { arm, x64, mergeMachO } of entries) {
        if (!mergeMachO) continue;
        if (arm.relative.startsWith("Contents/Helpers/CodexHost.app/")) continue;
        const targets =
          arm.relative === x64.relative ? [arm.relative] : [arm.relative, x64.relative];
        for (const relative of targets) {
          if (relative === "Contents/MacOS/codexhost") continue;
          const full = path.join(outputApp, ...relative.split("/"));
          if (/\.(?:node|dylib|so)$/u.test(relative)) {
            signLibrary(full);
          } else if (relative === "Contents/Resources/runtime/node") {
            signItem(full, MACOS_NODE_ENTITLEMENTS_PATH);
          } else {
            signItem(full);
          }
        }
      }
      signMacosShellBundle(helperShellApp, { signIdentity: identity });
      signItem(path.join(outputApp, "Contents", "MacOS", "codexhost"), MACOS_APP_ENTITLEMENTS_PATH);
      signItem(outputApp, MACOS_APP_ENTITLEMENTS_PATH);
    } else {
      execFileSync("/usr/bin/codesign", ["--force", "--deep", "--sign", identity, outputApp], {
        stdio: "inherit",
      });
    }
    execFileSync("/usr/bin/codesign", ["--verify", "--deep", "--strict", outputApp], {
      stdio: "inherit",
    });
  }
  return { mergedMachOCount };
}

function parseArguments(arguments_) {
  if (arguments_.length < 3 || arguments_.length > 4) {
    throw new Error(
      "usage: macos-universal.mjs <arm64.app> <x64.app> <output.app> [--skip-signing]",
    );
  }
  const [arm64App, x64App, outputApp, option] = arguments_;
  if (option !== undefined && option !== "--skip-signing") {
    throw new Error(`unknown option: ${option}`);
  }
  return { arm64App, x64App, outputApp, sign: option !== "--skip-signing" };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const result = await mergeUniversalApp(parseArguments(process.argv.slice(2)));
    console.log(`Merged ${result.mergedMachOCount} Mach-O files into a universal app.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
