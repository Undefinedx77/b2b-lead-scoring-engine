# Security policy

## Reporting a vulnerability

Please report it privately through GitHub: on this repository's **Security** tab, choose **Report a vulnerability**. Don't open a public issue for a security problem.

I aim to acknowledge reports within 7 days.

## Supported versions

Only the latest release on `main` receives fixes.

## What's in scope

- Rubric loading and validation: anything that lets a rubric file run code, hang the process (catastrophic backtracking) or bypass validation
- Input validation of leads
- Output handling (CSV formula escaping, outreach-draft checks)
- The sensitive-data scanner and its CI and pre-commit use

## Design notes

- There are no secrets and no network calls. The CLI reads local files and writes to `out/` (or the folder you pass).
- Rubric files are data only. They're validated by zod, and nothing in them is ever executed (`docs/DECISIONS.md`, ADR-002 and ADR-003).
- All data in `examples/` is synthetic.
