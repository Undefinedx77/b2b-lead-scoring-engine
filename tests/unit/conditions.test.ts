import { describe, expect, it } from 'vitest';
import { compile, evaluate, type EvalContext } from '../../src/core/conditions.js';
import type { ConditionInput, LeadField } from '../../src/core/rubric-schema.js';

const blank: Record<LeadField, string | null> = {
  company: 'Co', vertical: 'Alpha', painPoint: '', location: '', decisionMaker: '', title: '', email: null, phone: null, intelNotes: '',
};
const ctx = (lead: Partial<Record<LeadField, string | null>>, text = ''): EvalContext => ({ lead: { ...blank, ...lead }, text });
const run = (c: ConditionInput, x: EvalContext) => evaluate(compile(c), x);

describe('condition kinds', () => {
  it('vertical: exact canonical match', () => {
    expect(run({ vertical: 'Alpha' }, ctx({}))).toEqual({ hit: true, evidence: ['vertical Alpha'] });
    expect(run({ vertical: 'Beta' }, ctx({})).hit).toBe(false);
  });

  it('pattern: case-insensitive, negation-aware, reports the matched phrase', () => {
    expect(run({ pattern: '\\bRFP\\b' }, ctx({}, 'an rfp went out'))).toEqual({ hit: true, evidence: ['"rfp"'] });
    expect(run({ pattern: '\\bincidents?\\b' }, ctx({}, 'No incidents reported')).hit).toBe(false);
  });

  it('a pattern that itself starts with "no" still matches ("no current security vendor")', () => {
    const noVendor = { pattern: '\\b(no (current |dedicated )?(security|vendor))\\b' };
    expect(run(noVendor, ctx({}, 'Overnight exposure, no dedicated security presence')).hit).toBe(true);
  });

  it('extract + gte: inclusive threshold, evidence shows the value', () => {
    expect(run({ extract: 'squareFeet', gte: 100000 }, ctx({}, '100,000 sq ft'))).toEqual({ hit: true, evidence: ['squareFeet 100,000 ≥ 100,000'] });
    expect(run({ extract: 'squareFeet', gte: 100000 }, ctx({}, '99,999 sq ft')).hit).toBe(false);
    expect(run({ extract: 'units', gte: 200 }, ctx({}, '200-unit')).hit).toBe(true);
  });

  it('present / anyPresent ignore whitespace-only and null values', () => {
    expect(run({ present: 'decisionMaker' }, ctx({ decisionMaker: '  ' })).hit).toBe(false);
    expect(run({ present: 'decisionMaker' }, ctx({ decisionMaker: 'Sam' }))).toEqual({ hit: true, evidence: ['decisionMaker given'] });
    expect(run({ anyPresent: ['email', 'phone'] }, ctx({ email: null, phone: '(555) 555-0100' }))).toEqual({ hit: true, evidence: ['phone given'] });
    expect(run({ anyPresent: ['email', 'phone'] }, ctx({})).hit).toBe(false);
  });

  it('all: every part must hit, evidence is combined', () => {
    const c: ConditionInput = { all: [{ vertical: 'Alpha' }, { pattern: 'urgent' }] };
    expect(run(c, ctx({}, 'urgent'))).toEqual({ hit: true, evidence: ['vertical Alpha', '"urgent"'] });
    expect(run(c, ctx({}, 'calm')).hit).toBe(false);
  });

  it('any: first hit wins', () => {
    const c: ConditionInput = { any: [{ vertical: 'Beta' }, { pattern: 'urgent' }, { vertical: 'Alpha' }] };
    expect(run(c, ctx({}, 'urgent'))).toEqual({ hit: true, evidence: ['"urgent"'] });
    expect(run({ any: [{ vertical: 'Beta' }] }, ctx({})).hit).toBe(false);
  });

  it('not: inverts, and nests inside all', () => {
    expect(run({ not: { vertical: 'Beta' } }, ctx({}))).toEqual({ hit: true, evidence: [] });
    expect(run({ not: { vertical: 'Alpha' } }, ctx({})).hit).toBe(false);
    expect(run({ all: [{ not: { vertical: 'Beta' } }, { extract: 'squareFeet', gte: 10 }] }, ctx({}, '20 sf')).hit).toBe(true);
  });
});
