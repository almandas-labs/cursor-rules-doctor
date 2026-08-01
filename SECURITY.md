# Security

## Runtime data handling

Cursor Rules Doctor runs locally. The CLI makes no network requests and does not upload rule contents. It reads file names and `.mdc` contents below the selected project's `.cursor/rules` directory only for the duration of the process.

Do not treat the tool as a secrets scanner or a sandbox. Review untrusted repositories before executing any project tooling.

## Reporting a vulnerability

Do not open a public issue containing secrets or exploit details. Use GitHub's private vulnerability reporting for this repository when available. Include the affected version, reproduction steps, and expected impact.
