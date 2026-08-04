# Cursor Rules Doctor

<div align="center">
  <img src="https://raw.githubusercontent.com/almandas-labs/.github/main/profile/assets/almandas-mark.png" alt="Almandas" width="112" />

  **Find structural Cursor rule problems before you trust the rule.**

  [![Node 20+](https://img.shields.io/badge/node-20%2B-2563EB)](https://nodejs.org/)
  [![MIT](https://img.shields.io/badge/license-MIT-111827)](LICENSE)
</div>

`cursor-rules-doctor` is a local, zero-runtime-dependency diagnostic for `.cursor/rules/*.mdc` files. It catches a small set of high-signal structural and scope mistakes using the behavior documented in the current [official Cursor Rules documentation](https://cursor.com/docs/rules).

It does **not** upload your repository, call an API, inspect Cursor internals, or claim that a structurally valid rule was actually activated.

> Need proof that a rule activates and changes behavior—not only a structural PASS? The **€19 Cursor Rules QA Pack** adds before/after tests, a negative control, stale-index diagnostics, and an evidence report. [Review the QA workflow →](https://almandas-marketplace.vercel.app/go?product=cursor-rules-qa-pack&event=product_page_view&target=product&source=cursor_rules_doctor&utm_source=github&utm_medium=readme_above_fold&utm_campaign=codex_recovery&utm_content=activation_proof_bridge_20260804&click_id=b84f59e3-493a-4329-9de1-a23fabffc126)

## Quick start

From the root of the repository you want to check:

```bash
npx --yes github:almandas-labs/cursor-rules-doctor .
```

Or clone and run it directly:

```bash
git clone https://github.com/almandas-labs/cursor-rules-doctor.git
cd cursor-rules-doctor
node bin/cursor-rules-doctor.mjs /path/to/your/project
```

Example:

```text
WARN W_SELECTOR_IGNORED .cursor/rules/typescript.mdc: description and globs are ignored when alwaysApply is true
PASS: 2 rule files checked
```

Exit code is `0` when the scan completes, including warning-only reports. Structural errors return exit code `1`.

## What it checks

| Check | Why it matters |
|---|---|
| `.mdc` discovery under `.cursor/rules` | Cursor ignores plain `.md` files in the Project Rules directory. |
| Frontmatter delimiters and non-empty body | A rule needs metadata and actual instructions. |
| Required boolean `alwaysApply` | `true` and `false` determine the documented activation modes. |
| Ignored selectors | With `alwaysApply: true`, Cursor ignores `description` and `globs`. |
| Multiple always-applied rules | Every such rule enters every chat and can create an overlap surface. |
| 500-line recommendation | Cursor recommends keeping rules focused and under 500 lines. |

For CI or scripts:

```bash
npx --yes github:almandas-labs/cursor-rules-doctor . --json
```

```json
{
  "status": "pass_with_warnings",
  "filesChecked": 2,
  "findings": [
    {
      "severity": "WARN",
      "code": "W_MULTIPLE_ALWAYS_APPLY",
      "message": "rules included in every chat: .cursor/rules/one.mdc, .cursor/rules/two.mdc"
    }
  ]
}
```

## What a PASS does not prove

A PASS proves only that this diagnostic completed its documented local checks. It does not prove:

- that Cursor selected or activated the rule;
- that a glob matched the intended file;
- that another Project, User, or Team Rule did not conflict;
- that model output will follow the instructions consistently;
- that a rule is safe, secure, or appropriate for your repository.

For activation proof, use the same prompt in controlled before/after and negative-control conditions and preserve the resulting evidence.

## Need the complete QA workflow?

The free diagnostic intentionally stops at structural signals. The **Cursor Rules QA Pack** adds validated rule templates, activation and stale-index diagnostics, before/after behavior tests, a negative control, an evidence report, privacy guidance, and a bounded decision protocol.

[**Review the €19 Cursor Rules QA Pack →**](https://almandas-marketplace.vercel.app/go?product=cursor-rules-qa-pack&event=product_page_view&target=product&source=cursor_rules_doctor&utm_source=github&utm_medium=referral&utm_campaign=cursor_qa_14d_20260729&utm_content=cursor_rules_doctor_readme&click_id=793dd415-4a1d-44dc-9051-d78075223396)

Built by [Almandas](https://github.com/almandas-labs). No subscription. No fabricated activation claims.

## Development

```bash
npm test
```

The test suite uses Node's built-in test runner and has no runtime package dependencies.

## License

MIT — see [LICENSE](LICENSE).
