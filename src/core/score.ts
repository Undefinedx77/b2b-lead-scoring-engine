// Score a normalized lead against a compiled rubric. Every point comes with its reason and the
// evidence that triggered it, so a sales rep can see why a lead is HOT before calling.

import { compileRubric, evaluate, type CompiledRubric } from './conditions.js';
import type { Lead } from './lead.js';
import { RubricSchema, type Rubric } from './rubric-schema.js';

export type Tier = 'HOT' | 'WARM' | 'COLD';

export interface SignalHit {
  id: string;
  points: number;
  reason: string;
  evidence: string[];
}

export interface LeadScore {
  score: number;
  max_score: number;
  raw_score: number;
  tier: Tier;
  next_action: string;
  signals: SignalHit[];
  rubric: string;
}

export class RubricError extends Error {
  constructor(readonly issues: string[]) {
    super(`invalid rubric:\n  - ${issues.join('\n  - ')}`);
    this.name = 'RubricError';
  }
}

/** Validate untrusted rubric JSON and compile it. Throws RubricError with readable, path-prefixed issues. */
export function parseRubric(json: unknown): CompiledRubric {
  const result = RubricSchema.safeParse(json);
  if (!result.success) {
    throw new RubricError(result.error.issues.map((i) => `${i.path.length ? i.path.join('.') : '(root)'}: ${i.message}`));
  }
  return compileRubric(result.data);
}

/** Patterns only ever see this many characters, so even a slow pattern has bounded work. */
export const MAX_TEXT_CHARS = 20_000;

export function leadText(lead: Lead, rubric: Rubric): string {
  return rubric.textFields
    .map((f) => lead[f])
    .filter(Boolean)
    .join(' \n ')
    .slice(0, MAX_TEXT_CHARS);
}

export function scoreLead(lead: Lead, compiled: CompiledRubric): LeadScore {
  const { rubric } = compiled;
  const ctx = { lead, text: leadText(lead, rubric) };
  const signals: SignalHit[] = [];
  for (const s of compiled.signals) {
    const r = evaluate(s.when, ctx);
    if (r.hit) signals.push({ id: s.id, points: s.points, reason: s.label, evidence: r.evidence });
  }
  const raw = signals.reduce((sum, s) => sum + s.points, 0);
  const score = Math.min(rubric.maxScore, raw);
  const tier: Tier = score >= rubric.tiers.hot ? 'HOT' : score >= rubric.tiers.warm ? 'WARM' : 'COLD';
  return { score, max_score: rubric.maxScore, raw_score: raw, tier, next_action: rubric.nextActions[tier], signals, rubric: rubric.id };
}
