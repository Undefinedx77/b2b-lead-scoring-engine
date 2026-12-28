// Evaluates the closed set of rubric conditions. Each hit carries its evidence (the phrase or value
// that matched), so every point a lead earns can be explained.

import { EXTRACTORS } from './extractors.js';
import type { ConditionInput, LeadField, Rubric } from './rubric-schema.js';
import { findUnnegated } from './shared.js';

export interface EvalContext {
  readonly lead: Readonly<Record<LeadField, string | null>>;
  readonly text: string;
}

export type CompiledCondition =
  | { kind: 'all'; of: CompiledCondition[] }
  | { kind: 'any'; of: CompiledCondition[] }
  | { kind: 'not'; of: CompiledCondition }
  | { kind: 'vertical'; value: string }
  | { kind: 'pattern'; re: RegExp }
  | { kind: 'extract'; name: keyof typeof EXTRACTORS; gte: number }
  | { kind: 'present'; field: LeadField }
  | { kind: 'anyPresent'; fields: LeadField[] };

/** Turn validated rubric JSON into matchers once, at load time. */
export function compile(c: ConditionInput): CompiledCondition {
  if ('all' in c) return { kind: 'all', of: c.all.map(compile) };
  if ('any' in c) return { kind: 'any', of: c.any.map(compile) };
  if ('not' in c) return { kind: 'not', of: compile(c.not) };
  if ('vertical' in c) return { kind: 'vertical', value: c.vertical };
  if ('pattern' in c) return { kind: 'pattern', re: new RegExp(c.pattern, 'i') };
  if ('extract' in c) return { kind: 'extract', name: c.extract, gte: c.gte };
  if ('present' in c) return { kind: 'present', field: c.present };
  return { kind: 'anyPresent', fields: c.anyPresent };
}

export type EvalResult = { hit: true; evidence: string[] } | { hit: false };

const filled = (v: string | null) => v !== null && v.trim() !== '';

export function evaluate(c: CompiledCondition, ctx: EvalContext): EvalResult {
  switch (c.kind) {
    case 'all': {
      const evidence: string[] = [];
      for (const part of c.of) {
        const r = evaluate(part, ctx);
        if (!r.hit) return { hit: false };
        evidence.push(...r.evidence);
      }
      return { hit: true, evidence };
    }
    case 'any': {
      for (const part of c.of) {
        const r = evaluate(part, ctx);
        if (r.hit) return r;
      }
      return { hit: false };
    }
    case 'not':
      return evaluate(c.of, ctx).hit ? { hit: false } : { hit: true, evidence: [] };
    case 'vertical':
      return ctx.lead.vertical === c.value ? { hit: true, evidence: [`vertical ${c.value}`] } : { hit: false };
    case 'pattern': {
      const found = findUnnegated(ctx.text, c.re);
      return found === null ? { hit: false } : { hit: true, evidence: [`"${found}"`] };
    }
    case 'extract': {
      const value = EXTRACTORS[c.name](ctx.text);
      return value >= c.gte ? { hit: true, evidence: [`${c.name} ${value.toLocaleString('en-US')} ≥ ${c.gte.toLocaleString('en-US')}`] } : { hit: false };
    }
    case 'present':
      return filled(ctx.lead[c.field]) ? { hit: true, evidence: [`${c.field} given`] } : { hit: false };
    case 'anyPresent': {
      const field = c.fields.find((f) => filled(ctx.lead[f]));
      return field ? { hit: true, evidence: [`${field} given`] } : { hit: false };
    }
  }
}

export interface CompiledRubric {
  readonly rubric: Rubric;
  readonly signals: readonly { id: string; label: string; points: number; when: CompiledCondition }[];
}

export function compileRubric(rubric: Rubric): CompiledRubric {
  return { rubric, signals: rubric.signals.map((s) => ({ id: s.id, label: s.label, points: s.points, when: compile(s.when) })) };
}
