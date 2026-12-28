# Decisions

Short architecture decision records. Each one says what was decided, why, and what it costs.

## ADR-001: Scoring is a rubric, not a language model

**Decision.** Leads are scored by fixed rules with fixed points.
**Why.** Sales teams need to trust a HOT tag enough to call within a day. A rule-based score costs nothing per lead, gives the same answer every time and can show exactly which phrase earned each point. When a rep disagrees, they can point at the rule.
**Cost.** The rubric only knows the phrases it lists. New wording scores nothing until someone adds it, so rubrics need review over time.

## ADR-002: Rubrics are data files, not code

**Decision.** In the reference JavaScript module each signal's test was a function. Here a rubric is a JSON file that zod validates against a closed set of condition kinds (`vertical`, `pattern`, `extract` + `gte`, `present`, `anyPresent`, `all`, `any`, `not`).
**Why.** A file you can't execute can be loaded from anywhere without trusting it. It can be validated with errors that point at the line, reviewed by someone who doesn't read TypeScript, and diffed. Nothing from a rubric file is ever passed to `eval`, `new Function` or `import()`.
**Cost.** A rule the language can't express needs a code change (a new extractor or condition kind). That's intended.

## ADR-003: Rubric regexes are checked for catastrophic backtracking

**Decision.** At load time each pattern is limited to 300 characters, must compile, may not use backreferences, and is rejected if a group that can repeat without limit contains another unbounded quantifier or an alternation (`(a+)+`, `(a|aa)+`, `((a+))+`). The text a pattern searches is capped at 20,000 characters.
**Why.** A rubric file is input. A pattern with exponential backtracking would hang the process on one crafted lead.
**Cost.** The check is conservative: a few safe patterns (`(ab|cd)+`) are rejected and have to be rewritten. Polynomial slowdowns aren't detected; the text cap bounds them instead.

## ADR-004: Translation was proven, not assumed

**Decision.** The 12 security signals were translated one-for-one from the reference module, and the golden test compares score, tier and the ordered signal list for all 10 sample leads against the reference output.
**Why.** Moving from functions to data is where a quiet change would slip in, such as a regex losing its `i` flag or an `||` becoming an `&&`.
**Cost.** None at run time. Changing the security rubric now means updating the golden file deliberately (see CONTRIBUTING.md).

## ADR-005: Shared helpers are copied, not published

**Decision.** `csv.ts`, the file sinks and the sensitive-data scanner are copied from `re-deal-intelligence` rather than published as a package.
**Why.** Each repo should install and run on its own. A shared package would add a publishing step and a version to keep in sync for under 400 lines of code.
**Cost.** A fix to a shared helper has to be made in each repo. The copies carry the same tests.

## ADR-006: Lead fields stay camelCase; export rows are snake_case

**Decision.** `Lead` uses the reference module's camelCase names (`painPoint`, `decisionMaker`), which are also what lead scrapers and forms send. Export rows (`toLeadRow`) use snake_case to match spreadsheet and CRM column conventions.
**Why.** Input compatibility with the existing payload shape matters more than one naming style.
**Cost.** Two styles in one repo. The mapping is in one function, `toLeadRow`, and a test pins the column list.

## ADR-007: Drafts, never sends

**Decision.** `lse draft` prints a draft. There is no email transport in the repo.
**Why.** Sending is where deliverability, consent and opt-out tracking matter. Those belong in the user's email platform, which also handles unsubscribe processing.
**Cost.** One more manual step.

## ADR-008: Node 22.13 or newer, Vitest 5

**Decision.** `engines` is `>=22.13`, CI runs Node 22 and 24, and the tooling matches the other repos in this portfolio (TypeScript 6, Vitest 5, ESLint 10, `@types/node` 22).
**Why.** Node 20 reached end of life in April 2026. Node 22 is the oldest LTS line still supported.
**Cost.** Users on older Node have to upgrade.

## ADR-009: TypeScript major updates wait for typescript-eslint

Dependabot ignores TypeScript major versions (`.github/dependabot.yml`): the TypeScript 7 update failed `npm ci` because typescript-eslint 8.77 doesn't support it yet, so a major moves only by hand, once the linter does.

## ADR-010: @types/node follows the lowest supported Node

Dependabot ignores major `@types/node` updates, so the types match Node 22 (the `engines` floor) and code can't use APIs that Node 22 lacks.
