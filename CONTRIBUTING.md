# Contributing

1. `npm install` (also points git at `.githooks/`, so the pre-commit hook runs gitleaks and the sensitive-data scanner).
   Install [gitleaks](https://github.com/gitleaks/gitleaks) 8.x, or set `GITLEAKS_BIN` to its path.
2. Make the change with a test. Prefer hand-computed expected values over snapshots: write the points out, as in the HVAC cases in `tests/unit/score.test.ts`.
3. `npm run verify` runs typecheck, lint, tests with the coverage gate, and the scan.
4. Use conventional commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).

**Adding a rubric:** put it in `rubrics/`, run `npm run lse -- rubrics --check rubrics/<id>.json`, and add a synthetic sample file with hand-computed expected scores. Mark it `"example": true` until it's been calibrated on real outcomes.

**Changing the security rubric:** golden parity (`tests/golden/`) will fail, by design. Explain the change in `docs/DECISIONS.md`, and update the golden file and its pinned hash in the same commit.

**Sample data must stay synthetic:** fictional companies and people, `example.com` / `.org` / `.net` emails, `555-01xx` phone numbers.

**Private terms for the scanner** (your name, city, old IDs) go in `SCAN_DENYLIST` or in a `.scan-denylist` file, which is gitignored. Never in a commit.
