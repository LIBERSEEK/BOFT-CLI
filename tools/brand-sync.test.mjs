import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { syncBrand } from "./brand-sync.mjs";

const fixtures = [];

function fixture(files) {
  const root = mkdtempSync(path.join(tmpdir(), "brand-sync-"));
  fixtures.push(root);
  for (const [name, contents] of Object.entries(files)) {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, contents);
  }
  return root;
}

const read = (root, name) => readFileSync(path.join(root, name), "utf8");

afterEach(() => {
  for (const root of fixtures.splice(0)) rmSync(root, { recursive: true, force: true });
});

it("edits only JSON value ranges and applies official exceptions across languages", () => {
  const en = "apps/web-ui/sample/locales/en.json";
  const zh = "apps/web-ui/sample/locales/zh.json";
  const de = "packages/sample/src/settings-locales/de.json";
  const lines = [
    String.raw`  "z.CodexHost" : "请更新codexhost，然后运行 codexhost role list。\n\u0043odexHost {version}",`,
    '  "accountSync.title": "CodexHost Account",',
    '  "share.goToLogin": "Sign in to CodexHost",',
    '  "share.officialLoginRequired": "CodexHost",',
    '  "shareSettings.officialDomain": "CodexHost",',
    '  "remotePeers.bind.description": "CodexHost",',
    '  "remotePeers.bind.signedOut": "CodexHost",',
    '  "connectDevices.relay.off": "codexhost",',
    '  "extensions.create.promptTemplate": "See CodexHost at https://example.org/codexhost/guide",',
    String.raw`  "a.tech": "https://codexhost.test?q=CodexHost ~/.codexhost C:\\Apps\\codexhost CODEXHOST_DIR @codexhost/cli codexhost/account/get codexhost-relay-v2 codexhost.exe codexhost-delegation",`,
    '  "a.nested": {"CodexHost": ["CodexHost.", "<codexhost-data-dir>", "fooCodexHost"]}',
  ];
  const input = ["{", ...lines, "}", ""].join("\r\n");
  const root = fixture({
    [en]: input,
    [zh]: input,
    [de]: '{ "role": "CodexHost-Rolle / codexhost-Plugin / codexhost-delegation" }',
  });
  const expected = input
    .replace("更新codexhost，然后运行 codexhost", "更新BOFT CLI，然后运行 boft")
    .replace(String.raw`\u0043odexHost {version}`, "BOFT CLI {version}")
    .replace('["CodexHost.",', '["BOFT CLI.",');
  expect(syncBrand(root).changes).toHaveLength(10);
  expect(read(root, en)).toBe(expected);
  expect(read(root, zh)).toBe(expected);
  expect(read(root, de)).toBe(
    '{ "role": "BOFT CLI-Rolle / BOFT CLI-Plugin / codexhost-delegation" }',
  );
  expect(syncBrand(root).changes).toEqual([]);
});

it("finds JSX, strings and templates while protecting syntax and machine values", () => {
  const file = "packages/renderer-extension/src/ui.tsx";
  const remote = "packages/renderer-extension/src/remote-connections-control.ts";
  const input = [
    '// "CodexHost comment"',
    'const CodexHost = { "CodexHost": "Open CodexHost", className: "codexhost", "User-Agent": "CodexHost client" };',
    'const data = <div title="CodexHost" className="codexhost" data-name="codexhost"> CodexHost <b>{"codexhost ready"}</b></div>;',
    'console.error("CodexHost: developer log");',
    'element.classList.add("codexhost"); element.dataset.kind = "codexhost";',
    'element["className"] = "codexhost"; const styles = css`[data-name="codexhost"] {}`;',
    'if (input.modelProvider === "codexhost") element.setAttribute("aria-label", "CodexHost");',
    "const title = `${name} — CodexHost {version}`;",
    'const error = `Run \\`codexhost ${args.join(" ")}\\``;',
  ].join("\n");
  const matchedError =
    'throw new Error("SSH installation is unavailable; update local codexhost and restart");';
  const controller = "packages/desktop-control/src/remote-connections-control.ts";
  const embeddedError = [
    "const code = `(async () => {",
    '  return {error:{message:"Remote connection management is unavailable. Restart Codex through codexhost"}};',
    "})();`;",
  ].join("\n");
  const root = fixture({ [file]: input, [remote]: matchedError, [controller]: embeddedError });
  expect(syncBrand(root).changes).toHaveLength(7);
  expect(read(root, file)).toBe(
    input
      .replace("Open CodexHost", "Open BOFT CLI")
      .replace('title="CodexHost"', 'title="BOFT CLI"')
      .replace(" CodexHost <b>", " BOFT CLI <b>")
      .replace("codexhost ready", "BOFT CLI ready")
      .replace('"aria-label", "CodexHost"', '"aria-label", "BOFT CLI"')
      .replace("— CodexHost", "— BOFT CLI")
      .replace("codexhost ${args", "boft ${args"),
  );
  expect(read(root, remote)).toBe(matchedError);
  expect(read(root, controller)).toBe(embeddedError);
});

it("edits Shell HTML and CLI help at their displayed text ranges", () => {
  const html = "apps/desktop-shell/ui/loading.html";
  const js = "apps/desktop-shell/ui/loading.js";
  const help = "packages/host-runtime/src/delegation-cli-help.ts";
  const rust = "crates/launcher/src/cli_help.rs";
  const npm = "scripts/release/prepare-npm.mjs";
  const markup =
    '<title>&#67;odexHost</title><!-- CodexHost --><div data-name="CodexHost" title=CodexHost>CodexHost</div><script>document.title = "CodexHost"</script>';
  const launcher = [
    "export const launcher = `#!/usr/bin/env node",
    '  // "CodexHost"',
    '  const executable = path.join("bin", "codexhost");',
    '  function startupTrace() { console.error("CodexHost startup"); }',
    '  console.log("  codexhost", "codexhost status", "CodexHost help");',
    "`;",
  ].join("\n");
  const root = fixture({
    [html]: markup,
    [js]: 'document.title = "CodexHost"; // CodexHost',
    [help]:
      "const help = `usage: codexhost role list\nOutside a codexhost session (see codexhost events).`;",
    [rust]: 'fn help() -> &\'static str { /* "CodexHost" */ r#"codexhost web --pair"# }',
    [npm]: launcher,
  });
  expect(syncBrand(root).changes).toHaveLength(12);
  expect(read(root, html)).toBe(
    '<title>BOFT CLI</title><!-- CodexHost --><div data-name="CodexHost" title=BOFT&#32;CLI>BOFT CLI</div><script>document.title = "BOFT CLI"</script>',
  );
  expect(read(root, js)).toBe('document.title = "BOFT CLI"; // CodexHost');
  expect(read(root, help)).toContain(
    "usage: boft role list\nOutside a BOFT CLI session (see boft events).",
  );
  expect(read(root, rust)).toContain('/* "CodexHost" */ r#"boft web --pair"#');
  expect(read(root, npm)).toBe(
    launcher.replace(
      '"  codexhost", "codexhost status", "CodexHost help"',
      '"  boft", "boft status", "BOFT CLI help"',
    ),
  );
  expect(syncBrand(root, { check: true }).changes).toEqual([]);
});

it("checks native launcher and updater prompts while preserving protocol strings", () => {
  const launcherFiles = ["app_launch", "runtime_delivery", "services", "shortcut", "main"].map(
    (name) => "crates/launcher/src/" + name + ".rs",
  );
  const updater = "crates/updater/src/install.rs";
  const visible = 'eprintln!("CodexHost is ready. Run \x60codexhost status\x60 for details.");';
  const protocol = 'eprintln!("codexhost launcher: {error}");';
  const root = fixture({
    ...Object.fromEntries(launcherFiles.map((file) => [file, visible])),
    [launcherFiles.at(-1)]: visible + "\n" + protocol,
    [updater]: 'format!("Could not move CodexHost to /Applications");',
  });

  expect(syncBrand(root, { check: true }).changes.map(({ file }) => file)).toEqual([
    ...launcherFiles.sort().flatMap((file) => [file, file]),
    updater,
  ]);
  expect(read(root, "crates/launcher/src/main.rs")).toBe(visible + "\n" + protocol);
  syncBrand(root);
  expect(read(root, "crates/launcher/src/main.rs")).toBe(
    'eprintln!("BOFT CLI is ready. Run \x60boft status\x60 for details.");\n' + protocol,
  );
  expect(syncBrand(root, { check: true }).changes).toEqual([]);
});

it("scans published sources and preserves machine-readable contracts", () => {
  const manifest = "apps/chrome-extension/manifest.json";
  const worker = "apps/web-ui/apps/web/public/sw.js";
  const host = "packages/host-runtime/src/run-host-runtime.ts";
  const launcher = "crates/launcher/src/console.rs";
  const ignored = [
    "apps/ios-shell/src/message.ts",
    "apps/web-ui/test/fixture.ts",
    "packages/sample/src/notice.test.ts",
    "packages/host-runtime/src/delegation-skill.ts",
    "packages/host-runtime/src/artifacts/skill.ts",
    "services/relay/src/message.ts",
  ];
  const notice = 'const notice = "CodexHost is ready";';
  const hostSource = [
    'const title = "codexhost remote app-server listener";',
    'const header = "[CodexHost Resume] Continue your task";',
    'const result = { protocol: "codexhost", next: { read: "codexhost thread read abc" } };',
    'process.stderr.write("codexhost: internal diagnostic");',
    notice,
  ].join("\n");
  const launcherSource = [
    'const URL: &str = "codexhost console: ";',
    'const FAILURE: &str = "codexhost console returned no address";',
    'const LAUNCHER: &str = "codexhost";',
    '#[cfg(test)] mod tests { fn fixture() { let copied = "CodexHost fixture"; } }',
  ].join("\n");
  const root = fixture({
    ...Object.fromEntries(ignored.map((file) => [file, notice])),
    [manifest]: '{"name":"CodexHost Browser Bridge"}',
    [worker]: 'self.registration.showNotification("CodexHost");',
    [host]: hostSource,
    [launcher]: launcherSource,
  });

  const { changes, scanned } = syncBrand(root);
  expect(scanned).toBe(4);
  expect(changes.map(({ file }) => file)).toEqual([manifest, worker, host]);
  expect(read(root, manifest)).toBe('{"name":"BOFT CLI Browser Bridge"}');
  expect(read(root, worker)).toBe('self.registration.showNotification("BOFT CLI");');
  expect(read(root, host)).toBe(hostSource.replace('"CodexHost is ready"', '"BOFT CLI is ready"'));
  expect(read(root, launcher)).toBe(launcherSource);
  for (const file of ignored) expect(read(root, file)).toBe(notice);
  expect(syncBrand(root, { check: true }).changes).toEqual([]);
});

it("reports each source position and exits nonzero in check mode without writing", () => {
  const locale = "apps/web-ui/fixture/locales/ja.json";
  const input = '{\n  "label": "CodexHost / codexhost role list"\n}\n';
  const root = fixture({ [locale]: input });
  mkdirSync(path.join(root, "tools"));
  for (const name of ["brand-sync.mjs", "brand-rules.json"]) {
    copyFileSync(path.join(import.meta.dirname, name), path.join(root, "tools", name));
  }
  symlinkSync(
    path.resolve(import.meta.dirname, "../node_modules"),
    path.join(root, "node_modules"),
    "junction",
  );
  const cli = (...args) =>
    spawnSync(process.execPath, ["tools/brand-sync.mjs", ...args], { cwd: root, encoding: "utf8" });
  const result = cli("--check");
  expect(result.status).toBe(1);
  expect(result.stderr.trim().split("\n")).toEqual([
    locale + ':2:13 (label) "CodexHost" -> "BOFT CLI"',
    locale + ':2:25 (label) "codexhost" -> "boft"',
  ]);
  expect(read(root, locale)).toBe(input);
  expect(cli().status).toBe(0);
  expect(cli("--check").status).toBe(0);
});
