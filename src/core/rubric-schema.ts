// A rubric is pure data: a JSON file validated here. Conditions are a small closed set of rule types.
// Nothing in a rubric file is ever executed: no eval, no new Function, no dynamic import (ADR-002).
// Pattern strings become RegExp objects here, after a length limit and a check for
// catastrophic-backtracking shapes, so a rubric file can't hang the engine.

import { z } from 'zod';
import { EXTRACTOR_NAMES } from './extractors.js';

export const LEAD_FIELDS = ['company', 'vertical', 'painPoint', 'location', 'decisionMaker', 'title', 'email', 'phone', 'intelNotes'] as const;
export type LeadField = (typeof LEAD_FIELDS)[number];
const TEXT_FIELDS = ['painPoint', 'intelNotes', 'title', 'location'] as const;

const MAX_PATTERN_LENGTH = 300;
const BACKREFERENCE = /\\[1-9]|\\k</;

/**
 * True when a group that can repeat without limit (+, *, {n,}, or {n,m} with m > 1) contains
 * something that can itself match in more than one way: another unbounded quantifier or an
 * alternation. That is the shape behind catastrophic backtracking: (a+)+, (\w*)*, (a|aa)+, ((a+))+.
 * Bounded patterns like (thefts?|burglary) pass. Character classes and escapes are skipped.
 */
export function hasNestedRepetition(source: string): boolean {
  const stack: boolean[] = [false]; // per open group: does it contain something ambiguous?
  let i = 0;
  const repeatAt = (j: number): { unbounded: boolean; next: number } => {
    const c = source[j];
    if (c === '+' || c === '*') return { unbounded: true, next: source[j + 1] === '?' ? j + 2 : j + 1 };
    if (c === '?') return { unbounded: false, next: j + 1 };
    if (c === '{') {
      const m = /^\{(\d+)(,(\d*))?\}/.exec(source.slice(j));
      if (m) {
        const max = m[2] === undefined ? Number(m[1]) : m[3] === '' ? Infinity : Number(m[3]);
        return { unbounded: max > 1, next: j + m[0].length };
      }
    }
    return { unbounded: false, next: j };
  };
  while (i < source.length) {
    const c = source[i];
    if (c === '\\') {
      i += 2;
    } else if (c === '[') {
      i += 1;
      while (i < source.length && source[i] !== ']') i += source[i] === '\\' ? 2 : 1;
      i += 1;
    } else if (c === '(') {
      stack.push(false);
      i += 1;
      continue;
    } else if (c === ')') {
      const inner = stack.length > 1 ? (stack.pop() as boolean) : false;
      const { unbounded, next } = repeatAt(i + 1);
      if (unbounded && inner) return true;
      if (unbounded || inner) stack[stack.length - 1] = true;
      i = next;
      continue;
    } else {
      if (c === '|') stack[stack.length - 1] = true;
      i += 1;
    }
    const { unbounded, next } = repeatAt(i);
    if (unbounded) stack[stack.length - 1] = true;
    i = next;
  }
  return false;
}

const patternSource = z
  .string()
  .min(1)
  .max(MAX_PATTERN_LENGTH, `pattern is longer than ${MAX_PATTERN_LENGTH} characters`)
  .superRefine((source, ctx) => {
    if (hasNestedRepetition(source)) ctx.addIssue({ code: 'custom', message: 'pattern repeats a group that can match in more than one way (nested quantifier or repeated alternation: catastrophic backtracking risk)' });
    if (BACKREFERENCE.test(source)) ctx.addIssue({ code: 'custom', message: 'pattern uses a backreference, which is not allowed' });
    try {
      new RegExp(source, 'i');
    } catch {
      ctx.addIssue({ code: 'custom', message: 'pattern is not a valid regular expression' });
    }
  });

export type ConditionInput =
  | { all: ConditionInput[] }
  | { any: ConditionInput[] }
  | { not: ConditionInput }
  | { vertical: string }
  | { pattern: string }
  | { extract: (typeof EXTRACTOR_NAMES)[number]; gte: number }
  | { present: LeadField }
  | { anyPresent: LeadField[] };

export const ConditionSchema: z.ZodType<ConditionInput> = z.lazy(() =>
  z.union([
    z.strictObject({ all: z.array(ConditionSchema).min(1) }),
    z.strictObject({ any: z.array(ConditionSchema).min(1) }),
    z.strictObject({ not: ConditionSchema }),
    z.strictObject({ vertical: z.string().min(1) }),
    z.strictObject({ pattern: patternSource }),
    z.strictObject({ extract: z.enum(EXTRACTOR_NAMES), gte: z.number().nonnegative() }),
    z.strictObject({ present: z.enum(LEAD_FIELDS) }),
    z.strictObject({ anyPresent: z.array(z.enum(LEAD_FIELDS)).min(1) }),
  ]),
);

const SignalSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/, 'signal id must be snake_case'),
  label: z.string().min(1),
  points: z.number().int().positive(),
  when: ConditionSchema,
});

function verticalsIn(c: ConditionInput): string[] {
  if ('all' in c) return c.all.flatMap(verticalsIn);
  if ('any' in c) return c.any.flatMap(verticalsIn);
  if ('not' in c) return verticalsIn(c.not);
  if ('vertical' in c) return [c.vertical];
  return [];
}

export const RubricSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9-]+$/),
    label: z.string().min(1),
    serviceName: z.string().min(1),
    example: z.boolean(),
    maxScore: z.number().int().positive(),
    tiers: z.strictObject({ hot: z.number().int().positive(), warm: z.number().int().positive() }),
    textFields: z.array(z.enum(TEXT_FIELDS)).min(1),
    verticals: z.array(z.string().min(1)).min(1),
    services: z.array(z.string().min(1)),
    signals: z.array(SignalSchema).min(1),
    nextActions: z.strictObject({ HOT: z.string().min(1), WARM: z.string().min(1), COLD: z.string().min(1) }),
  })
  .superRefine((r, ctx) => {
    const ids = r.signals.map((s) => s.id);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (dupes.length) ctx.addIssue({ code: 'custom', path: ['signals'], message: `duplicate signal ids: ${[...new Set(dupes)].join(', ')}` });
    if (!(r.tiers.warm < r.tiers.hot && r.tiers.hot <= r.maxScore)) {
      ctx.addIssue({ code: 'custom', path: ['tiers'], message: 'tiers must satisfy warm < hot <= maxScore' });
    }
    r.signals.forEach((s, i) => {
      if (s.points > r.maxScore) ctx.addIssue({ code: 'custom', path: ['signals', i, 'points'], message: `points (${s.points}) exceed maxScore (${r.maxScore})` });
      for (const v of verticalsIn(s.when)) {
        if (!r.verticals.includes(v)) ctx.addIssue({ code: 'custom', path: ['signals', i, 'when'], message: `unknown vertical "${v}"` });
      }
    });
  });

export type Rubric = z.infer<typeof RubricSchema>;
