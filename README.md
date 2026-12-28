# b2b-lead-scoring-engine

[![ci](https://github.com/Undefinedx77/b2b-lead-scoring-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/Undefinedx77/b2b-lead-scoring-engine/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Score B2B leads with a rubric you can read, change and test.** Rubrics are validated JSON files, every point comes with its reason and the phrase that triggered it, and negated phrases ("no incidents reported") don't score.

## The problem and who it's for

Service businesses that sell to other businesses (security, HVAC, cleaning, facilities) get leads from scrapers, referrals and inbound forms. Most of them aren't worth a call this week. The signals that matter are in free text: "contract expires in March", "two break-ins last quarter", "unhappy with current vendor", a 180,000 sq ft warehouse. A rep reads each one and guesses.

This engine applies the same rubric to every lead:

1. **Normalize** the lead: canonical vertical, services as a list, a malformed email dropped with a warning.
2. **Score** it against a rubric: each signal is a small rule (vertical match, phrase match, a number pulled from the text, a field present) worth a fixed number of points.
3. **Tier** it HOT, WARM or COLD with a next action, and **explain** every point.
4. Optionally **draft** a first-touch email that meets CAN-SPAM basics. It never sends anything.

A new industry is a new rubric file, not a code change.

## Demo

> _Demo GIF goes here._

```text
$ npm run demo
Rubric: Physical security services (guarding and patrol)

 #  Company                        Vertical               Score  Tier   Value/mo  Next action
 1  Harvest Moon Cultivation       Cannabis               16/20  HOT     $12,000  Call within 24 hours
 2  Greenleaf Wellness Dispensary  Cannabis               16/20  HOT      $9,500  Call within 24 hours
 3  Lakeside Logistics Center      Logistics/Warehouse    15/20  WARM    $15,000  Personalized email within 72 hours
 ...
10 leads: 2 HOT, 3 WARM, 5 COLD

Rubric: Commercial HVAC service and replacement (example rubric, not calibrated on real leads)
 ...
6 leads: 2 HOT, 2 WARM, 2 COLD

Why the top lead scored what it did:

Harvest Moon Cultivation (Cannabis): 16/20 HOT, rubric security-services
  +4  Licensed or regulated premises with a security requirement  [vertical Cannabis]
  +3  Recent theft, break-in or safety incident  ["break-in"]
  +3  Current contract expiring or out to bid  ["contract expires"]
  +2  Named decision maker with a direct contact  [decisionMaker given, phone given]
  +2  Insurance, audit or compliance pressure  ["compliance"]
  +2  Unhappy with current vendor  ["switching providers"]
  next: Call within 24 hours

wrote 16 rows to out/leads.json and out/leads.csv (16 new, 0 updated)
```

All sample data is synthetic: fictional companies and people, `example.com` / `.org` / `.net` emails, `555-01xx` phone numbers and made-up towns.

## Architecture

```mermaid
flowchart LR
  F[CSV / JSON leads] --> DS[DataSource]
  RJ[rubric .json] --> RL[loadRubric<br/>size cap]
  subgraph core ["src/core (pure, no IO)"]
    RL --> RS[RubricSchema<br/>zod + ReDoS check]
    RS --> C[compile<br/>conditions → matchers]
    DS --> N[normalizeLead]
    N --> SC[scoreLead<br/>points + reasons + evidence]
    C --> SC
    SC --> O[renderOutreachEmail<br/>CAN-SPAM checks]
  end
  SC --> R[ranked rows]
  R --> SJ[JSON sink]
  R --> SV[CSV sink]
  R --> T[terminal table]
```

The core has no file, network or clock access (the scoring time is passed in). See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Quickstart

Node 22.13 or newer (Node 22 or 24 LTS). No API keys, no accounts, no configuration.

```bash
git clone https://github.com/Undefinedx77/b2b-lead-scoring-engine.git
cd b2b-lead-scoring-engine
npm install
npm run demo
```

Then on your own export:

```bash
npm run lse -- score my-leads.csv --rubric security-services --out out
npm run lse -- explain my-leads.csv --row 3
npm run lse -- draft my-leads.csv --row 3 --from "Your Name" --company "Your Co" --address "Your postal address"
npm run lse -- rubrics --check ./my-rubric.json
```

Column names follow [`examples/sample-data/leads.sample.csv`](examples/sample-data/leads.sample.csv). In CSV, `services` is a comma-separated list.

## Writing a rubric

A rubric is a JSON file. Each signal has an id, a label (the reason shown to the rep), points, and a `when` condition built from a closed set of rule types:

| Condition | Hits when |
|---|---|
| `{ "vertical": "Cannabis" }` | the lead's canonical vertical is that value |
| `{ "pattern": "\\b(rfp\|out to bid)\\b" }` | the phrase appears in the rubric's `textFields`, case-insensitive, and isn't negated ("no", "not", "never", "without", "isn't" within one word before it) |
| `{ "extract": "squareFeet", "gte": 100000 }` | a number pulled from the text by a built-in extractor (`squareFeet`, `units`) is at least the value |
| `{ "present": "decisionMaker" }` | the field is filled in |
| `{ "anyPresent": ["email", "phone"] }` | at least one of the fields is filled in |
| `{ "all": [...] }`, `{ "any": [...] }`, `{ "not": {...} }` | combinators |

```json
{ "id": "large_facility", "label": "Warehouse or logistics site of 100k+ sq ft", "points": 3,
  "when": { "all": [ { "vertical": "Logistics/Warehouse" },
                     { "any": [ { "extract": "squareFeet", "gte": 100000 },
                                { "pattern": "\\bdistribution (center|hub)\\b" } ] } ] } }
```

`lse rubrics --check` validates a file and prints every problem with its path, for example `signals.3.when.pattern: pattern is not a valid regular expression`. A rubric is rejected if a regex is invalid, repeats a group that can match more than one way (the shape behind catastrophic backtracking, such as `(a+)+` or `(a|aa)+`) or uses a backreference. It's also rejected if it names an unknown extractor or vertical, repeats a signal id, gives a signal more points than the maximum, or lists tiers out of order. Nothing in a rubric file is ever executed.

Two rubrics ship in [`rubrics/`](rubrics/):

- **`security-services`** (20 points, HOT 16+, WARM 10–15). Generalized from a rubric I built in June 2026 for a physical-security lead pipeline. All 12 signals were translated one-for-one from the JavaScript version, and golden tests prove it gives the same scores.
- **`home-services-hvac`** (15 points, HOT 11+, WARM 7–10). A second, **example** rubric that shows the format carries over to another industry. It hasn't been calibrated on real leads.

## Verification results (synthetic sample data)

These numbers come from this repo's own test run on the synthetic samples, not from production use.

- **191 tests** in 14 files (vitest), all passing on Node 22.
- **Golden parity: 10 of 10 sample leads** match the reference results on score, tier and the ordered list of signals. The reference file is pinned by SHA-256.
- **HVAC: 6 of 6 sample leads** match scores I worked out by hand from the rubric when writing the samples, written into the test file (not generated by the engine).
- **Coverage of `src/core`: 100% of lines, 97.9% of branches** (CI fails under 80%).
- Rubric tests cover each condition kind, negation, invalid rubric files, nine backtracking-prone patterns and a timing check on hostile input.

## Security and privacy

- No secrets, no network calls and no configuration. Nothing to leak.
- Rubric files are data: validated by zod, regexes compiled once with a length cap and a backtracking check, file size capped at 256 KB. The text a pattern searches is capped at 20,000 characters. There's no `eval`, `new Function` or dynamic `import()`.
- CSV output neutralizes spreadsheet formulas (`=`, `+`, `-`, `@` at the start of a cell).
- Outreach drafts refuse to render without the sender's name, company and postal address, or with a placeholder like `{{postal_address}}` left in. Every draft has an opt-out line. See [docs/INDUSTRY-GUIDE.md](docs/INDUSTRY-GUIDE.md).
- gitleaks and a sensitive-data scanner run in a pre-commit hook and in CI. See [SECURITY.md](SECURITY.md) and [SECURITY-AUDIT.md](SECURITY-AUDIT.md).
- No scraping. Bring leads from a source you're allowed to use.

## Roadmap

- A webhook intake endpoint (the HMAC design from `re-deal-intelligence` would carry over).
- CRM sinks (HubSpot, Airtable, Notion). The data model in [`examples/data-model/`](examples/data-model/) imports into spreadsheet tools today.
- Rubric calibration: compare tiers with which leads actually converted, and report per-signal lift.
- More extractors (employee count, number of locations) as built-in, tested functions.

## How this was built

Built with Claude Code. Independently reviewed in a separate Claude session, and reviewed by Joey Al. Details in REVIEW-REPORT.md.

## License and contact

MIT. See [LICENSE](LICENSE).

Questions or project inquiries: see my GitHub profile.
