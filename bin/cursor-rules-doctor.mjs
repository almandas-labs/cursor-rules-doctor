#!/usr/bin/env node
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";

function collectRuleEntries(directory, root, result = { files: [], ignored: [] }) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) collectRuleEntries(path, root, result);
    else if (entry.isFile() && entry.name.endsWith(".mdc")) result.files.push(path);
    else if (entry.isFile()) result.ignored.push(relative(root, path));
  }
  return result;
}

function parseRule(source, file) {
  const normalized = source.replaceAll("\r\n", "\n");
  const lines = normalized.split("\n");
  if (lines[0] !== "---") throw new Error(`${file}: frontmatter must start on line 1`);
  const close = lines.indexOf("---", 1);
  if (close < 0) throw new Error(`${file}: closing frontmatter delimiter is missing`);
  if (!lines.slice(close + 1).join("\n").trim()) throw new Error(`${file}: rule body is empty`);

  const metadata = {};
  let sawAlwaysApply = false;
  for (const line of lines.slice(1, close)) {
    const pair = line.match(/^([A-Za-z][A-Za-z0-9]*):\s*(.*?)\s*$/);
    if (!pair) continue;
    const [, key, rawValue] = pair;
    const value = rawValue.replace(/^(["'])(.*)\1$/, "$2");
    if (key === "description" || key === "globs") metadata[key] = value;
    if (key === "alwaysApply") {
      sawAlwaysApply = true;
      if (!/^(true|false)$/.test(value)) {
        const error = new Error(`${file}: alwaysApply must be true or false`);
        error.code = "E_ALWAYS_APPLY_VALUE";
        throw error;
      }
      metadata.alwaysApply = value === "true";
    }
  }
  if (!sawAlwaysApply) {
    const error = new Error(`${file}: alwaysApply is required to classify rule activation`);
    error.code = "E_ALWAYS_APPLY_MISSING";
    throw error;
  }
  return {
    lines: normalized.endsWith("\n") ? lines.length - 1 : lines.length,
    metadata,
  };
}

const args = process.argv.slice(2);
const jsonMode = args.includes("--json");
const rootArgument = args.find((arg) => !arg.startsWith("--")) || ".";
const root = resolve(rootArgument);
const rulesDirectory = join(root, ".cursor", "rules");

function finding(severity, code, file, message) {
  return { severity, code, ...(file ? { file } : {}), message };
}

function renderFinding(item) {
  return `${item.severity} ${item.code}${item.file ? ` ${item.file}` : ""}: ${item.message}`;
}

const ACTIVATION_PROOF_URL =
  "https://almandas-marketplace.vercel.app/go?product=cursor-rules-qa-pack&event=product_page_view&target=product&source=cursor_rules_doctor&utm_source=github&utm_medium=cli_result&utm_campaign=codex_recovery&utm_content=doctor_cli_pass_20260807&click_id=5ee40a78-e8cc-44b0-bf83-d3e143cfaf57";

try {
  const rulesDirectoryStat = lstatSync(rulesDirectory);
  if (rulesDirectoryStat.isSymbolicLink()) {
    const error = new Error(".cursor/rules must not be a symbolic link");
    error.code = "E_RULES_DIR_SYMLINK";
    throw error;
  }
  if (!rulesDirectoryStat.isDirectory()) throw new Error(".cursor/rules is not a directory");
  const entries = collectRuleEntries(rulesDirectory, root);
  const files = entries.files.sort();
  if (files.length === 0) throw new Error("no .mdc rule files found");
  const findings = [];
  const alwaysApplied = [];
  for (const file of files) {
    const path = relative(root, file);
    const rule = parseRule(readFileSync(file, "utf8"), path);
    if (rule.lines > 500) findings.push(finding("WARN", "W_RULE_TOO_LONG", path, `${rule.lines} lines exceeds 500 lines`));
    if (rule.metadata.alwaysApply) alwaysApplied.push(path);
    if (rule.metadata.alwaysApply && (rule.metadata.description || rule.metadata.globs)) {
      findings.push(finding("WARN", "W_SELECTOR_IGNORED", path, "description and globs are ignored when alwaysApply is true"));
    }
  }
  if (alwaysApplied.length > 1) {
    findings.push(finding("WARN", "W_MULTIPLE_ALWAYS_APPLY", null, `rules included in every chat: ${alwaysApplied.join(", ")}`));
  }
  for (const file of entries.ignored.sort()) {
    findings.push(finding("WARN", "W_IGNORED_EXTENSION", file, "Cursor ignores non-.mdc files in .cursor/rules"));
  }
  if (jsonMode) {
    console.log(JSON.stringify({
      status: findings.length ? "pass_with_warnings" : "pass",
      filesChecked: files.length,
      findings,
    }, null, 2));
  } else {
    for (const item of findings) console.log(renderFinding(item));
    console.log(`PASS: ${files.length} rule file${files.length === 1 ? "" : "s"} checked`);
    console.log("Structural PASS does not prove Cursor activated the rule.");
    console.log(`Optional activation-proof protocol (€19): ${ACTIVATION_PROOF_URL}`);
  }
} catch (error) {
  const code = error && typeof error === "object" && "code" in error ? `${error.code} ` : "";
  console.error(`ERROR ${code}${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
