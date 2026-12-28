# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-27

### Added

- Rubric engine: rubrics are zod-validated JSON with a closed set of condition kinds (`vertical`, `pattern`, `extract` + `gte`, `present`, `anyPresent`, `all`, `any`, `not`).
- Load-time checks against catastrophic backtracking, plus a cap on searched text.
- Negation-aware phrase matching ("no incidents reported" doesn't score).
- Lead normalization: canonical vertical, services as a list, malformed email dropped with a warning.
- Every point carries its reason and evidence; `lse explain` prints them.
- Two rubrics: `security-services` (golden-tested against the reference module) and `home-services-hvac` (an example).
- CAN-SPAM-checked outreach drafts (`lse draft`); nothing sends email.
- CLI: `score`, `explain`, `draft`, `rubrics`, `demo`.
- JSON and CSV data sources, and idempotent JSON and CSV sinks with formula escaping.
- gitleaks and sensitive-data scanning in a pre-commit hook and in CI.

### Requirements

- Node 22.13 or newer. CI tests Node 22 and 24.
