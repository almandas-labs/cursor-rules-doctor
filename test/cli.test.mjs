import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const cli = resolve("bin/cursor-rules-doctor.mjs");

function project(files) {
  const root = mkdtempSync(join(tmpdir(), "cursor-rules-doctor-"));
  const rules = join(root, ".cursor", "rules");
  mkdirSync(rules, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    const target = join(rules, name);
    mkdirSync(resolve(target, ".."), { recursive: true });
    writeFileSync(target, content);
  }
  return root;
}

function run(root, ...args) {
  return spawnSync(process.execPath, [cli, root, ...args], { encoding: "utf8" });
}

test("passes an agent-selected rule with valid frontmatter and body", () => {
  const root = project({
    "backend.mdc": `---\ndescription: Backend service conventions\nalwaysApply: false\n---\n\nValidate inputs at service boundaries.\n`,
  });

  const result = run(root);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PASS/);
  assert.match(result.stdout, /1 rule file checked/);
  assert.match(result.stdout, /Structural PASS does not prove Cursor activated the rule/);
  assert.match(result.stdout, /utm_medium=cli_result/);
  assert.match(result.stdout, /click_id=5ee40a78-e8cc-44b0-bf83-d3e143cfaf57/);
});

test("warns when a markdown file in the rules directory will be ignored by Cursor", () => {
  const root = project({
    "valid.mdc": `---\nalwaysApply: false\n---\n\nApply manually.\n`,
    "ignored.md": "# This is not a Cursor project rule\n",
  });

  const result = run(root);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /WARN W_IGNORED_EXTENSION/);
  assert.match(result.stdout, /ignored\.md/);
});

test("fails when alwaysApply is not a boolean", () => {
  const root = project({
    "invalid.mdc": `---\ndescription: Backend conventions\nalwaysApply: yes\n---\n\nDo the thing.\n`,
  });

  const result = run(root);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /ERROR E_ALWAYS_APPLY_VALUE/);
  assert.match(result.stderr, /alwaysApply must be true or false/);
});

test("fails when alwaysApply is missing", () => {
  const root = project({
    "missing.mdc": `---\ndescription: Backend conventions\n---\n\nDo the thing.\n`,
  });

  const result = run(root);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /ERROR E_ALWAYS_APPLY_MISSING/);
});

test("warns when selectors are ignored by an always-applied rule", () => {
  const root = project({
    "broad.mdc": `---\ndescription: TypeScript conventions\nglobs: src/**/*.ts\nalwaysApply: true\n---\n\nUse strict TypeScript.\n`,
  });

  const result = run(root);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /WARN W_SELECTOR_IGNORED/);
  assert.match(result.stdout, /description and globs are ignored/);
});

test("warns when either selector is ignored by an always-applied rule", () => {
  for (const [name, selector] of [
    ["description-only.mdc", "description: Relevant guidance"],
    ["globs-only.mdc", "globs: src/**/*.ts"],
  ]) {
    const root = project({
      [name]: `---\n${selector}\nalwaysApply: true\n---\n\nUse strict TypeScript.\n`,
    });
    const result = run(root);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /WARN W_SELECTOR_IGNORED/, `${name} should warn`);
  }
});

test("warns when multiple rules are always applied", () => {
  const root = project({
    "one.mdc": `---\nalwaysApply: true\n---\n\nUse strict types.\n`,
    "two.mdc": `---\nalwaysApply: true\n---\n\nPrefer small functions.\n`,
  });

  const result = run(root);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /WARN W_MULTIPLE_ALWAYS_APPLY/);
  assert.match(result.stdout, /one\.mdc, .*two\.mdc/);
});

test("does not count a trailing newline as an extra physical line", () => {
  const body = Array.from({ length: 496 }, (_, index) => `- Instruction ${index + 1}`).join("\n");
  const root = project({
    "exactly-500.mdc": `---\nalwaysApply: false\n---\n\n${body}\n`,
  });

  const result = run(root);

  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /W_RULE_TOO_LONG/);
});

test("warns when a rule exceeds Cursor's 500-line recommendation", () => {
  const body = Array.from({ length: 500 }, (_, index) => `- Instruction ${index + 1}`).join("\n");
  const root = project({
    "long.mdc": `---\nalwaysApply: false\n---\n\n${body}\n`,
  });

  const result = run(root);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /WARN W_RULE_TOO_LONG/);
  assert.match(result.stdout, /exceeds 500 lines/);
});

test("emits structured findings in JSON mode", () => {
  const root = project({
    "one.mdc": `---\nalwaysApply: true\n---\n\nOne.\n`,
    "two.mdc": `---\nalwaysApply: true\n---\n\nTwo.\n`,
  });

  const result = run(root, "--json");
  const payload = JSON.parse(result.stdout);

  assert.equal(result.status, 0);
  assert.equal(payload.status, "pass_with_warnings");
  assert.equal(payload.filesChecked, 2);
  assert.ok(payload.findings.some((finding) => finding.code === "W_MULTIPLE_ALWAYS_APPLY"));
  assert.doesNotMatch(result.stdout, /activation-proof protocol/);
});

test("refuses a symlinked rules directory that escapes the selected project", () => {
  const root = mkdtempSync(join(tmpdir(), "cursor-doctor-project-"));
  const external = mkdtempSync(join(tmpdir(), "cursor-doctor-external-"));
  mkdirSync(join(root, ".cursor"));
  writeFileSync(join(external, "outside.mdc"), `---\nalwaysApply: false\n---\n\nOutside.\n`);
  symlinkSync(external, join(root, ".cursor", "rules"), "dir");

  const result = run(root);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /E_RULES_DIR_SYMLINK/);
});
