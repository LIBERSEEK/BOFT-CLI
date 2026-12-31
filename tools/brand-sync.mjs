#!/usr/bin/env node
import { globSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";
import ts from "typescript";

const rules = JSON.parse(readFileSync(new URL("./brand-rules.json", import.meta.url), "utf8"));
const delegationHelp = "packages/host-runtime/src/delegation-cli-help.ts";
const npmRelease = "scripts/release/prepare-npm.mjs";
const scopes = [
  "apps/{web-ui,desktop-shell,chrome-extension}/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,html,json,webmanifest}",
  "packages/{*,adapters/*}/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,html,json,webmanifest}",
  "crates/*/src/**/*.rs",
  "packages/web-server/scripts/pack.ts",
  "scripts/release/macos-shell-bundle.mjs",
  npmRelease,
];

// CJK prose regularly omits spaces around the brand.
const attached = String.raw`[\p{Script=Latin}\d_$@/\\-]`;
const upstreamBrand = `(?:${rules.sourceBrand}|${rules.sourceCommand})`;
const brand = new RegExp(
  String.raw`(?<!${attached}|\.)${upstreamBrand}(?!${attached}|\.[\w-]|:[\w/])`,
  "gu",
);
const germanCompound = new RegExp(
  String.raw`(?<=\bRemote-)${upstreamBrand}(?!${attached})|(?<!${attached}|\.)${upstreamBrand}(?=-(?:${rules.germanProductSuffixes})(?!\p{L}))`,
  "gu",
);
const protectedText = new RegExp(
  [
    String.raw`<!--[^]*?-->|(?:[\w+.-]+:\/\/|www\.)[^\s<>"'\x60]+`,
    ...rules.protectedFragments.map(({ pattern }) => pattern),
  ].join("|"),
  "gu",
);
const commandWord = new RegExp("^[ \\t]+(?:" + rules.commandWords + ")(?![\\w-])", "u");
const commandAction = new RegExp("^[ \\t]+(?:" + rules.commandActions + ")(?![\\w-])", "u");
const executableText = new Set(rules.executableText);
const visibleAttribute =
  /^(?:alt|title|aria-label|aria-description|placeholder|label|description)$/iu;
const technicalProperty =
  /^(?:class|className|id|src|href|role|style|type|tag|modelProvider|providerId|cliVersion|keywords|user-?agent|data-.*|protocol|clientInfo|next|namespace|origin)$/iu;
const technicalMethod =
  /^(?:addEventListener|removeEventListener|hasAttribute|removeAttribute|querySelector(?:All)?|getElementById|matches|closest|includes|startsWith|endsWith|setUserAgent|registerSchemesAsPrivileged)$/u;

function isCommand(text, start, end, cli) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const word = commandWord.exec(after);
  const tail = word ? after.slice(word[0].length) : after;
  const option = /^[ \t]+(?:--?[A-Za-z]|\[(?:--?|<)|<)/u;
  if (option.test(after) || (word && (commandAction.test(tail) || option.test(tail)))) return true;
  if (cli && start === 0 && after.startsWith(":")) return true;
  if (/^[ \t]+(?:CLI\b(?![ \t]+session\b)|命令行|命令列)/u.test(after)) return true;
  if (
    word &&
    commandAction.test(tail) &&
    /^[ \t]+[·|]/u.test(tail.slice(commandAction.exec(tail)[0].length))
  )
    return true;
  if (executableText.has(text)) return true;
  if (/\b(?:usage|alias):[ \t]*$/iu.test(before)) return true;
  if (/`$/u.test(before) && (word || /^[ \t]*(?:`|$)/u.test(after) || /^ 0`/u.test(after)))
    return true;
  if (/(?:\b(?:run|execute|invoke|type)\s+|(?:运行|執行)\s*)["'`]?$/iu.test(before)) {
    if (word || /^[ \t]*(?:["'`]|$)/u.test(after)) return true;
  }
  if (cli && word && /\b(?:see|use)\s+$/iu.test(before)) return true;
  if (word && word[0].trim() !== "console" && !before.trim() && !tail.trim()) return true;
  return cli && /(?:^|\n)[ \t]*$/u.test(before) && (word || /^[ \t]*(?:\r?\n|$)/u.test(after));
}

// A view maps decoded text back to source ranges, so escapes outside the matched brand stay intact.
function sourceView(text) {
  return { text, start: (index) => index, end: (index) => index + 1 };
}

function sliceView(view, start, end) {
  return {
    text: view.text.slice(start, end),
    start: (index) => view.start(start + index),
    end: (index) => view.end(start + index),
  };
}

function joinViews(parts) {
  const locations = parts.flatMap((part) =>
    Array.from({ length: part.text.length }, (_, index) => [part.start(index), part.end(index)]),
  );
  return {
    text: parts.map((part) => part.text).join(""),
    start: (index) => locations[index]?.[0],
    end: (index) => locations[index]?.[1],
  };
}

function decodedView(view, pattern, decode) {
  const parts = [];
  let cursor = 0;
  for (const match of view.text.matchAll(pattern)) {
    const start = match.index;
    const end = start + match[0].length;
    parts.push(sliceView(view, cursor, start), {
      text: decode(match[0]),
      start: () => view.start(start),
      end: () => view.end(end - 1),
    });
    cursor = end;
  }
  return parts.length ? joinViews([...parts, sliceView(view, cursor)]) : view;
}

const escapes = { "\\n": "\n", "\\r": "\r", "\\t": "\t", "\\b": "\b", "\\f": "\f", "\\v": "\v" };
function decodeString(view) {
  return decodedView(
    view,
    /\\(?:u\{[\da-f]{1,6}\}|u[\da-f]{4}|x[\da-f]{2}|\r?\n|[^])/giu,
    (escape) => {
      if (escape in escapes) return escapes[escape];
      if (/^\\[ux][{\da-f]/iu.test(escape)) {
        const code = Number.parseInt(escape.slice(2).replace("{", ""), 16);
        if (code <= 0x10ffff) return String.fromCodePoint(code);
      }
      return /\n/u.test(escape) ? "" : escape.slice(1);
    },
  );
}

function decodeHtml(view) {
  const named = { "&nbsp;": "\u00a0", "&quot;": '"', "&apos;": "'" };
  return decodedView(view, /&#(?:x[\da-f]+|\d+);?|&(?:nbsp|quot|apos);/giu, (entity) => {
    if (entity in named) return named[entity];
    const digits = entity.slice(2);
    const code = /^x/iu.test(digits)
      ? Number.parseInt(digits.slice(1), 16)
      : Number.parseInt(digits, 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : "\ufffd";
  });
}

function scanText(view, context, edits, { cli = false, key } = {}) {
  const { text } = view;
  if (!text.includes(rules.sourceBrand) && !text.includes(rules.sourceCommand)) return;
  if (rules.protectedLinePrefixes.some(({ prefix }) => text.trimStart().startsWith(prefix))) return;
  if (
    key &&
    rules.localeExceptions.some(
      (rule) => rule.keys?.includes(key) || (rule.keyPrefix && key.startsWith(rule.keyPrefix)),
    )
  )
    return;
  if (
    context.exceptions.some(
      (rule) =>
        rule.texts?.includes(text) || rule.textPrefixes?.some((prefix) => text.startsWith(prefix)),
    )
  )
    return;
  const protectedRanges = [...text.matchAll(protectedText)];
  const matches = [...text.matchAll(brand)];
  if (context.file.endsWith("/de.json")) matches.push(...text.matchAll(germanCompound));
  for (const match of matches) {
    const start = match.index;
    const end = start + match[0].length;
    if (
      protectedRanges.some((range) => start >= range.index && start < range.index + range[0].length)
    )
      continue;
    const command = match[0] === rules.sourceCommand && isCommand(text, start, end, cli);
    edits.push({
      start: view.start(start),
      end: view.end(end - 1),
      replacement: command ? rules.command : rules.product,
      key,
    });
  }
}

function scanJson(view, context, edits) {
  const source = ts.parseJsonText(context.file, view.text);
  function visit(node, key) {
    if (ts.isPropertyAssignment(node)) {
      const property = node.name.text;
      visit(node.initializer, key ? key + "." + property : property);
    } else if (ts.isStringLiteral(node)) {
      scanText(
        decodeString(sliceView(view, node.getStart(source) + 1, node.end - 1)),
        context,
        edits,
        { key },
      );
    } else {
      ts.forEachChild(node, (child) => visit(child, key));
    }
  }
  visit(source);
}

function scanPlist(view, context, edits) {
  const displayValue =
    /<key>(?:CFBundleDisplayName|CFBundleName|NS\w+UsageDescription)<\/key>\s*<string>([^<]*)<\/string>/gu;
  for (const match of view.text.matchAll(displayValue)) {
    const start = match.index + match[0].indexOf("<string>") + "<string>".length;
    scanText(sliceView(view, start, start + match[1].length), context, edits);
  }
}

function isTechnical(node, source, cli) {
  for (let child = node, parent = node.parent; parent; child = parent, parent = parent.parent) {
    if (
      ts.isTypeNode(parent) ||
      ts.isImportDeclaration(parent) ||
      ts.isExportDeclaration(parent) ||
      ts.isComputedPropertyName(parent) ||
      ts.isElementAccessExpression(parent) ||
      (ts.isCaseClause(parent) && parent.expression === child)
    )
      return true;
    if (
      ts.isPropertyAssignment(parent) ||
      ts.isVariableDeclaration(parent) ||
      ts.isPropertyDeclaration(parent)
    ) {
      if (
        parent.name === child ||
        technicalProperty.test(parent.name.getText(source).replace(/^["']|["']$/gu, ""))
      )
        return true;
    }
    if (ts.isJsxAttribute(parent) && !visibleAttribute.test(parent.name.getText(source)))
      return true;
    if (
      ts.isTaggedTemplateExpression(parent) &&
      /^(?:css\b|styled\b)/u.test(parent.tag.getText(source))
    )
      return true;
    if (ts.isBinaryExpression(parent)) {
      const operator = parent.operatorToken.kind;
      if (
        operator >= ts.SyntaxKind.EqualsEqualsToken &&
        operator <= ts.SyntaxKind.ExclamationEqualsEqualsToken
      )
        return true;
      if (operator === ts.SyntaxKind.EqualsToken) {
        const left = parent.left.getText(source);
        const name = ts.isElementAccessExpression(parent.left)
          ? parent.left.argumentExpression.text
          : left.split(".").at(-1);
        if (technicalProperty.test(name ?? "") || /\.dataset(?:\.|\[)/u.test(left)) return true;
      }
    }
    if (ts.isCallExpression(parent) || ts.isNewExpression(parent)) {
      const callee = parent.expression.getText(source);
      const method = callee.split(".").at(-1);
      if (
        technicalMethod.test(method) ||
        /^(?:path\.|join$|resolve$|Symbol$|require$|import$|CustomEvent$|spawn(?:Sync)?$|execFile(?:Sync)?$)/u.test(
          callee,
        ) ||
        /\.classList\./u.test(callee)
      )
        return true;
      if (
        method === "setAttribute" &&
        (parent.arguments[0] === child || !visibleAttribute.test(parent.arguments[0]?.text ?? ""))
      )
        return true;
      if (
        (!cli && /^console\./u.test(callee)) ||
        /(?:stderr|diagnosticOutput)\.write$/iu.test(callee) ||
        /^(?:debug|logStartup|appendStartup|writeStartup|recordDiagnostic)/u.test(method)
      )
        return true;
    }
    if (ts.isStatement(parent) || ts.isFunctionLike(parent)) break;
  }
  return false;
}

// Mask runtime substitutions when parsing a template, without evaluating them.
function templateView(node, view, source) {
  if (ts.isNoSubstitutionTemplateLiteral(node)) {
    return decodeString(sliceView(view, node.getStart(source) + 1, node.end - 1));
  }
  const parts = [decodeString(sliceView(view, node.head.getStart(source) + 1, node.head.end - 2))];
  for (const span of node.templateSpans) {
    const literal = span.literal;
    const suffix = literal.kind === ts.SyntaxKind.TemplateTail ? 1 : 2;
    parts.push({
      text: "0",
      start: () => view.start(span.expression.getStart(source)),
      end: () => view.end(span.expression.end - 1),
    });
    parts.push(decodeString(sliceView(view, literal.getStart(source) + 1, literal.end - suffix)));
  }
  return joinViews(parts);
}

function scanTypeScript(view, context, edits, { cli = false, generated = false } = {}) {
  const file = generated ? "embedded.js" : context.file;
  const source = ts.createSourceFile(file, view.text, ts.ScriptTarget.Latest, true);
  function scanLiteral(literal, node) {
    if (context.file.startsWith("packages/adapters/") && literal.text === rules.sourceCommand)
      return;
    if (!literal.text.includes(rules.sourceBrand) && !literal.text.includes(rules.sourceCommand))
      return;
    if (
      !generated &&
      (/^#![^\n]*\bnode\b/u.test(literal.text) ||
        literal.text.startsWith("(async () => {") ||
        node.parent.name?.getText(source) === "MISSING_BUNDLE_SCRIPT")
    ) {
      scanTypeScript(literal, context, edits, {
        cli: context.file === npmRelease,
        generated: true,
      });
    } else if (literal.text.startsWith("<?xml") && literal.text.includes("<plist ")) {
      scanPlist(literal, context, edits);
    } else if (/^\s*<(?:!doctype\s|[a-z][\w-]*[\s>])/iu.test(literal.text)) {
      scanHtml(literal, context, edits);
    } else {
      const readme = context.file === npmRelease && /^# /u.test(literal.text);
      scanText(literal, context, edits, { cli: cli || readme });
    }
  }
  function visit(node) {
    if (
      ts.isFunctionDeclaration(node) &&
      node.name &&
      context.exceptions.some((rule) => rule.function === node.name.text)
    )
      return;
    if (ts.isTemplateExpression(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (isTechnical(node, source, cli)) return;
      scanLiteral(templateView(node, view, source), node);
      if (ts.isTemplateExpression(node)) {
        for (const span of node.templateSpans) visit(span.expression);
      }
      return;
    }
    if (ts.isStringLiteral(node) || ts.isJsxText(node)) {
      if (isTechnical(node, source, cli)) return;
      const jsxText = ts.isJsxText(node);
      const body = sliceView(
        view,
        jsxText ? node.pos : node.getStart(source) + 1,
        node.end - (jsxText ? 0 : 1),
      );
      scanLiteral(
        jsxText || ts.isJsxAttribute(node.parent) ? decodeHtml(body) : decodeString(body),
        node,
      );
      return;
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

function scanHtml(view, context, edits) {
  const dom = new JSDOM(view.text, {
    includeNodeLocations: true,
    virtualConsole: new VirtualConsole(),
  });
  function visit(node) {
    const location = dom.nodeLocation(node);
    if (node.localName === "style") return;
    if (node.localName === "script") {
      if (
        location?.endTag &&
        /^(?:module|(?:text|application)\/javascript)?$/iu.test(node.getAttribute("type") ?? "")
      ) {
        scanTypeScript(
          sliceView(view, location.startTag.endOffset, location.endTag.startOffset),
          context,
          edits,
          { generated: true },
        );
      }
      return;
    }
    if (node.nodeType === 3 && location) {
      scanText(
        decodeHtml(sliceView(view, location.startOffset, location.endOffset)),
        context,
        edits,
      );
    }
    for (const [name, attr] of Object.entries(location?.attrs ?? {})) {
      if (!visibleAttribute.test(name)) continue;
      const raw = view.text.slice(attr.startOffset, attr.endOffset);
      const prefix = /^[^=]+=\s*["']?/u.exec(raw);
      if (!prefix) continue;
      const quoted = /["']$/u.test(prefix[0]);
      const firstEdit = edits.length;
      scanText(
        decodeHtml(
          sliceView(view, attr.startOffset + prefix[0].length, attr.endOffset - Number(quoted)),
        ),
        context,
        edits,
      );
      if (!quoted) {
        for (const edit of edits.slice(firstEdit))
          edit.replacement = edit.replacement.replaceAll(" ", "&#32;");
      }
    }
    for (const child of (node.localName === "template" ? node.content : node).childNodes)
      visit(child);
  }
  try {
    visit(dom.window.document);
  } finally {
    dom.window.close();
  }
}

function scanRust(view, context, edits) {
  const tokens =
    /\/\/[^\r\n]*|\/\*|#\[cfg\([^\]]*\btest\b[^\]]*\)\]\s*(?:#\[[^\]]*\]\s*)*mod\s+\w+\s*\{|\b(?:br|r)(#+)?"|"(?:[^"\\]|\\[^])*"|'(?:[^'\\\n]|\\[^\n])'|[{}]/gu;
  let testDepth = 0;
  for (let token; (token = tokens.exec(view.text));) {
    if (token[0].startsWith("//")) continue;
    if (token[0] === "/*") {
      const comments = /\/\*|\*\//gu;
      comments.lastIndex = tokens.lastIndex;
      let depth = 1;
      for (let part; depth && (part = comments.exec(view.text));)
        depth += part[0] === "/*" ? 1 : -1;
      tokens.lastIndex = depth ? view.text.length : comments.lastIndex;
      continue;
    }
    if (token[0].startsWith("#[cfg")) {
      testDepth = 1;
    } else if (token[0] === "{" || token[0] === "}") {
      if (testDepth) testDepth += token[0] === "{" ? 1 : -1;
    } else if (token[0].startsWith("'")) {
      continue;
    } else if (!token[0].startsWith('"')) {
      const end = view.text.indexOf('"' + (token[1] ?? ""), tokens.lastIndex);
      if (end === -1) break;
      if (!testDepth) scanRustText(sliceView(view, tokens.lastIndex, end), context, edits);
      tokens.lastIndex = end + 1 + (token[1]?.length ?? 0);
    } else if (!testDepth) {
      scanRustText(
        decodeString(sliceView(view, token.index + 1, tokens.lastIndex - 1)),
        context,
        edits,
      );
    }
  }
}

function scanRustText(view, context, edits) {
  if (view.text.startsWith("<?xml") && view.text.includes("<plist ")) {
    scanPlist(view, context, edits);
    return;
  }
  if (view.text === rules.sourceCommand) {
    if (rules.rustDisplayNames.includes(context.file)) scanText(view, context, edits);
    return;
  }
  scanText(view, context, edits, { cli: true });
}

export function syncBrand(root, { check = false } = {}) {
  const files = new Set(
    globSync(scopes, {
      cwd: root,
      exclude: [
        "**/node_modules",
        "**/dist",
        "**/build",
        "apps/web-ui/**/lib",
        "**/coverage",
        "**/vendor",
        "**/{docs,test,tests,__tests__,fixtures,__fixtures__}",
        "**/*.{test,spec}.*",
        "**/{test,tests}.rs",
      ],
    }).map((file) => file.split(path.sep).join("/")),
  );
  const changes = [];
  let scanned = 0;
  for (const file of [...files].sort()) {
    const exceptions = rules.sourceExceptions.filter((rule) => rule.file === file);
    if (rules.excludedSources.some((rule) => path.matchesGlob(file, rule.glob))) continue;
    scanned += 1;
    const absolutePath = path.join(root, file);
    const original = readFileSync(absolutePath, "utf8");
    if (!/[Cc]odex|\\[ux]|&(?:#|[a-z]+;)/u.test(original)) continue;
    const context = { file, exceptions };
    const view = sourceView(original);
    const edits = [];
    if (file.endsWith(".json") || file.endsWith(".webmanifest")) scanJson(view, context, edits);
    else if (file.endsWith(".html")) scanHtml(view, context, edits);
    else if (file.endsWith(".rs")) scanRust(view, context, edits);
    else scanTypeScript(view, context, edits, { cli: file === delegationHelp });
    if (!edits.length) continue;
    const positions = ts.computeLineStarts(original);
    const parts = [];
    let cursor = 0;
    for (const { start, end, replacement, key } of edits.sort((a, b) => a.start - b.start)) {
      const { line, character } = ts.computeLineAndCharacterOfPosition(positions, start);
      changes.push({
        file,
        line: line + 1,
        column: character + 1,
        key,
        before: original.slice(start, end),
        replacement,
      });
      parts.push(original.slice(cursor, start), replacement);
      cursor = end;
    }
    if (!check) writeFileSync(absolutePath, parts.join("") + original.slice(cursor));
  }
  return { changes, scanned };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== "--check")) {
    console.error("Usage: node tools/brand-sync.mjs [--check]");
    process.exitCode = 2;
  } else {
    const check = args[0] === "--check";
    const { changes, scanned } = syncBrand(path.resolve(import.meta.dirname, ".."), { check });
    if (check) {
      for (const { file, line, column, key, before, replacement } of changes) {
        console.error(
          file +
            ":" +
            line +
            ":" +
            column +
            (key ? " (" + key + ")" : "") +
            " " +
            JSON.stringify(before) +
            " -> " +
            JSON.stringify(replacement),
        );
      }
      if (changes.length) process.exitCode = 1;
    }
    const files = new Set(changes.map(({ file }) => file)).size;
    console.log(
      "Brand sync: " +
        changes.length +
        (check ? " pending" : " applied") +
        " replacements in " +
        files +
        " files (" +
        scanned +
        " scanned).",
    );
  }
}
