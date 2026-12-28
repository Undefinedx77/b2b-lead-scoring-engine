# Security Audit: b2b-lead-scoring-engine

Phase 3 (sanitize) and Phase 4 (build) audit, 2026-12-27. Every finding, its fix and its status. The gate for Phase 5 is zero open findings. **Open findings: 0.**

## Scope

What was copied in, and from where:

| Destination | Source | Notes |
|---|---|---|
| `examples/sample-data/leads.sample.json` | reference pack `sample-data/` | Unchanged copy. Synthetic companies, people, `example.*` emails and `555-01xx` phones. |
| `examples/sample-data/expected-results.json` | reference pack `sample-data/` | Byte-identical (SHA-256 `e241b7d2…7d93df1b`, pinned by the golden test). It also holds the deals and briefs slices, which this repo doesn't use; they stay so the file matches the reference exactly. |
| `examples/sample-data/invalid-payloads.json` | reference pack `sample-data/` | Reduced to the `leads` and `lead_warnings` cases |
| `examples/data-model/schemas.json` | reference pack `data-model/` | Reduced to `lead_pipeline` and `outreach_log` |
| `examples/data-model/csv/lead-pipeline.csv` | reference pack `data-model/csv/` | Unchanged copy |
| `examples/data-model/csv/outreach-log.csv` | reference pack `data-model/csv/` | The one real-estate row (an offer letter) removed |
| `src/core/csv.ts`, `src/adapters/{datasource,sink}/`, `scripts/scan-sensitive.ts`, their tests, configs, `.githooks/`, CI | `re-deal-intelligence` at its Phase 5 state | Shared helpers, copied (ADR-005). They include the sink write-queue fix (R-01 there). |
| `rubrics/security-services.json` | translated from reference pack `reference-logic/lead-scoring.mjs` | The 12 signal functions rewritten as data. Golden parity proves the translation. |
| `rubrics/home-services-hvac.json`, `examples/sample-data/hvac-leads.sample.json` | written new for this repo | Clearly labeled example rubric and synthetic leads |
| `.port-source/` (gitignored, never committed) | reference pack `reference-logic/{shared,lead-scoring}.mjs`, `tests/{lead-scoring,golden}.test.mjs` | The JavaScript that was ported. Deleted once the port and its tests passed. |

Deliberately **not** included: any scraping or "AI Prospect Hunter" code (only the source label survives, as one of the allowed `source` values), and nothing from the private source project.

## Checks run

| Check | Tool | Result |
|---|---|---|
| Canary first | random fake GitHub token planted in a scratch copy outside the repo | Caught by gitleaks, the scanner and `/usr/bin/grep`; the copy was deleted |
| Secrets, whole tree including `.port-source/` | gitleaks 8.30.1 `dir --redact` | No leaks found |
| Sensitive-data rules + private denylist (13 terms) | `scripts/scan-sensitive.ts`, denylist passed through `SCAN_DENYLIST` at run time | 0 findings |
| Denylist against the verticals, service lists and sample leads | the same scan | 0: nothing names or closely describes the real company |
| Key prefixes (`sk-`, `ghp_`, `AKIA`, `AIza`, `eyJ`, `Bearer`, …) | `/usr/bin/grep -E` | 1 hit, the scanner's own detection rules |
| `*.app.n8n.cloud` hosts, UUIDs, Google Drive/Docs URLs, IP addresses | grep | 0 |
| 32+ character hex | grep | 5, all public pins: action commit SHAs and the gitleaks checksum in `ci.yml`, the golden file hash (each marked `scan:allow`) |
| 16-character mixed IDs | grep | 3, all code identifiers (`allowPositionals`, `moduleResolution`) |
| Email addresses | grep | 31, all on reserved `example.com/.org/.net` domains (owner decision: allowed in synthetic data) |
| Phone numbers | grep | 22, all `555-01xx` (reserved for fiction) |
| `/Users/<name>` and `/home/<name>` paths, hostname (three forms), local username | grep, values never printed | 0 |
| Real CA ZIP codes | grep | 1 hit, the number `95000` in a square-feet test, not a ZIP |
| Scraping wording (listing sites, puppeteer, stealth, captcha) | grep | 0 |
| Images, GIFs, PDFs | `find` | None |

## Findings

| ID | Severity | Finding | Fix | Status |
|---|---|---|---|---|
| F-01 | Medium | **Rubric files are untrusted input.** In the reference module a signal was a JavaScript function, so moving rubrics into files could have meant loading code. | Rubrics are JSON validated by zod against a closed set of condition kinds (`strictObject`, so unknown keys are rejected). Nothing in a rubric is passed to `eval`, `new Function` or `import()`; a grep of `src/` finds only the comment saying so. Tests reject code-shaped keys. | Fixed |
| F-02 | Medium | **ReDoS through rubric patterns.** A pattern like `(a+)+$` would hang the process on one crafted lead. My first check was a single regex over the pattern source; probing it showed `(a\|aa)+` and `((a+))+` slipped through. | Replaced with a small scanner (`hasNestedRepetition`) that tracks groups, skips escapes and character classes, and rejects any unbounded repeat of a group holding another unbounded quantifier or an alternation. Also: 300-character pattern cap, no backreferences, and a 20,000-character cap on searched text. Tests cover 9 bad and 8 safe shapes, plus a timing check on hostile input. | Fixed |
| F-03 | Low | Rubric files and lead files had no size cap. | Rubric files are capped at 256 KB (`MAX_RUBRIC_BYTES`); lead files at 10 MB (shared data-source cap). | Fixed |
| F-04 | Low | CSV export carries free-text fields (company, notes) that a spreadsheet would run as formulas if they start with `=`, `+`, `-` or `@`. | The shared CSV writer prefixes those cells with `'`. A test writes `=HYPERLINK(...)` as a company name and checks the output. | Fixed |
| F-05 | Policy | Outreach drafts could be sent without the sender identification and opt-out that CAN-SPAM requires. | `renderOutreachEmail` refuses to render without a sender name, company and postal address, or with a `{{…}}`, `<…>` or `[…]` placeholder left in. Every draft has an https unsubscribe link or a reply-STOP line. Nothing in the repo sends email (ADR-007). | Fixed |
| F-06 | Low | Contact fields (email, phone, decision maker) appear in the exported rows. | Expected for a lead pipeline: they're the user's own data and stay on the user's disk (`out/` is gitignored). The CLI prints only company names and scores, and error messages never echo field values. | Accepted |

## Result

Zero open findings. Phase 5 may start.
