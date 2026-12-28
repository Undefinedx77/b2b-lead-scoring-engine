# Review Report: b2b-lead-scoring-engine

Phase 5 (verification gate), 2026-12-27, Node v22.24.0.

**Automated gate: PASSED.** The human and separate-session reviews are **pending** (see "Reviews").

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
| Coverage of `src/core` | 99.7% lines, 97.9% branches (gate: 80%) |

## Reviews

| Review | Status |
|---|---|
| Gemini CLI | Not run. The CLI's free tier no longer supports this client (the same sign-in error as in `re-deal-intelligence`). Skipped by owner decision. |
| Joey Al | Pending |
| Separate Claude session | Pending |

The README's "How this was built" line names the two pending reviews. It stays accurate only once they're done.

## Builder self-review (not independent)

| ID | Finding | Fix | Test |
|---|---|---|---|
| R-01 | **ReDoS check had gaps.** The first version used one regex over the pattern source, so `(a\|aa)+` and `((a+))+` passed. | Replaced with a group-aware scanner (`hasNestedRepetition`), plus a cap on searched text. Also recorded as F-02 in SECURITY-AUDIT.md. | `tests/unit/rubric-schema.test.ts`: 9 rejected shapes, 8 accepted ones; `tests/unit/score.test.ts`: timing on hostile input |
| R-02 | **`--row N` skipped over invalid rows.** After "row 2 skipped", `--row 3` picked the fourth row of the file, though the help says rows are numbered in file order. | `--row` now indexes file rows; picking an invalid row is a usage error that says so. | `tests/cli/cli.test.ts`: "--row counts file rows…" |

## Open items

1. Joey's review and the separate Claude-session review.
2. After both: tag `v0.1.0` (and, once going public, the release, branch protection and private vulnerability reporting).
