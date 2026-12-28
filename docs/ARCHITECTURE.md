# Architecture

## Layers

```
src/core/       pure: no fs, no network, no environment, no clock
  shared.ts         toNumber, cleanString, negation-aware findUnnegated / hasPattern
  extractors.ts     parseSquareFeet, parseUnits (the only numbers a rubric can ask for)
  rubric-schema.ts  zod RubricSchema + ConditionSchema, the backtracking check
  conditions.ts     compile (JSON → matchers, once) and evaluate (returns hit + evidence)
  lead.ts           normalizeLead (canonical vertical, services[], email or null)
  score.ts          parseRubric, scoreLead → { score, tier, next_action, signals[{ id, points, reason, evidence }] }
  pipeline.ts       processLead, rankLeads, toLeadRow (time injected), leadId
  outreach.ts       renderOutreachEmail (CAN-SPAM checks; drafts only)
  csv.ts            RFC 4180 parse / write with formula neutralizing
src/adapters/
  rubrics.ts        load a bundled rubric by id or a .json file by path (256 KB cap)
  datasource/       JSON or CSV file → raw records (10 MB cap)
  sink/             idempotent JSON and CSV sinks: upsert by id, atomic write, one write at a time
src/cli/            lse score | explain | draft | rubrics | demo
```

## Scoring one lead

```mermaid
sequenceDiagram
  participant CLI
  participant Loader as loadRubric
  participant Schema as RubricSchema
  participant Core as scoreLead
  CLI->>Loader: "security-services" or ./my-rubric.json
  Loader->>Schema: parsed JSON (untrusted)
  Schema-->>Loader: issues with paths, or a valid Rubric
  Loader-->>CLI: CompiledRubric (RegExp objects built once)
  CLI->>Core: normalizeLead(raw) → Lead
  Core->>Core: text = textFields joined, capped at 20,000 chars
  loop each signal, in rubric order
    Core->>Core: evaluate(when) → hit + evidence
  end
  Core-->>CLI: score (capped at maxScore), raw score, tier, next action, signals
```

Signals are evaluated in rubric order, so the breakdown always lists them in the same order. Golden parity checks that order as well as the score.

## Why the condition language is so small

Each kind maps to something the reference JavaScript rubric did with a function: check the vertical, test a regex, compare a parsed number, check a field. Anything a rubric can express can be validated before it runs and explained after. A new kind of check (an employee-count extractor, say) is a code change with its own tests, not something a rubric file can define.

## Error handling

| Where | What happens |
|---|---|
| Invalid rubric | `RubricError` with every issue and its JSON path. The CLI exits 1. |
| Invalid lead | Skipped with `row N skipped: <reasons>` on stderr. The other rows are still scored. |
| Malformed email | Dropped to `null` with a warning. The lead is still scored. |
| Bad arguments | Usage message, exit 2. |
| Anything else | `unexpected error`, exit 1, no stack trace or values. |
