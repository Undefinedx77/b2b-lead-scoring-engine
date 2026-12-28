# Review Report: b2b-lead-scoring-engine

Phase 5 (verification gate), 2026-12-27, Node v22.24.0.

**Automated gate: PASSED.** Independent review done (see "Reviews"); owner review not yet recorded.

## Checks

| Check | Result |
|---|---|
| Canary first (a random fake token planted in a scratch copy) | Caught by gitleaks, the scanner and `/usr/bin/grep`. The copy was then deleted. |
| gitleaks, full history | No leaks |
| Sensitive-data scanner with the private denylist | 0 findings in 65 files |
| Hostname (three forms) and local username in tracked files | 0 |
| Commit identity | Every author and committer address is `users.noreply.github.com` |
| Fresh clone (session scratchpad), `npm ci`, no `.env` or denylist | `npm audit` clean, typecheck clean, lint clean, tests green, `npm run demo` green. The demo also ran green with an empty environment (`PATH` and `HOME` only). |
| Tests | 191 passed in 14 files, on three consecutive runs |
| Golden parity | 10 of 10 sample leads match on score, tier and ordered signal list. The expected-results file is pinned by SHA-256. |
| HVAC example rubric | 6 of 6 sample leads match hand-computed scores |
| Coverage of `src/core` | 100% lines (99.7% statements), 97.9% branches (gate: 80%) |

## Reviews

| Review | Status |
|---|---|
| Self-review during the build (Claude Code) | Done, below |
| Independent review | Separate Claude session on commit `ff7b509`, 2026-12-27. Findings: 0. |
| Owner review (Joey Al) | Not yet recorded |
| Gemini review | Not done: the CLI's free sign-in no longer supports this client. Not claimed anywhere |

The README's "How this was built" line is: "Built with Claude Code. Independently reviewed in a separate Claude session. Details in REVIEW-REPORT.md." The owner review is added to it, and to this table, once Joey Al confirms he has read the README on GitHub.

## Builder self-review (not independent)

| ID | Finding | Fix | Test |
|---|---|---|---|
| R-01 | **ReDoS check had gaps.** The first version used one regex over the pattern source, so `(a\|aa)+` and `((a+))+` passed. | Replaced with a group-aware scanner (`hasNestedRepetition`), plus a cap on searched text. Also recorded as F-02 in SECURITY-AUDIT.md. | `tests/unit/rubric-schema.test.ts`: 9 rejected shapes, 8 accepted ones; `tests/unit/score.test.ts`: timing on hostile input |
| R-02 | **`--row N` skipped over invalid rows.** After "row 2 skipped", `--row 3` picked the fourth row of the file, though the help says rows are numbered in file order. | `--row` now indexes file rows; picking an invalid row is a usage error that says so. | `tests/cli/cli.test.ts`: "--row counts file rows…" |

## Open items

1. The owner review (Joey Al), not yet recorded. The separate Claude-session review is done.
2. After both: tag `v0.1.0` (and, once going public, the release, branch protection and private vulnerability reporting).

## Fix pass (2026-12-27)

One pass of fixes before the owner's review, pushed as one push.

- README: test count corrected (190 → 191; R-02's test was added after the README was written).
- Coverage label corrected: the figure reported as lines (99.7%) was statements. Lines are 100%.
- Dependabot: the `actions/checkout` and `actions/setup-node` updates were merged after CI passed on each; the TypeScript 7 group PR was closed, and TypeScript major updates are now ignored in `.github/dependabot.yml` (see `docs/DECISIONS.md`).
- Gate re-run in a fresh clone at `89f9589`: canary caught by all three tools, gitleaks on full history clean, scanner with the private denylist 0 findings, 191 tests passed, two repeat runs green, demo green with a normal and an empty environment.

## Independent review findings

None for this repository in the separate Claude session's review of commit `ff7b509` (2026-12-27).
