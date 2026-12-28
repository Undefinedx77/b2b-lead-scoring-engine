import { describe, expect, it } from 'vitest';
import { parseRubric, RubricError } from '../../src/core/score.js';
import { hasNestedRepetition } from '../../src/core/rubric-schema.js';
import { rubricJson, tinyRubric } from '../helpers.js';

const issues = (json: unknown): string[] => {
  try {
    parseRubric(json);
  } catch (error) {
    if (error instanceof RubricError) return error.issues;
    throw error;
  }
  return [];
};
const signal = (when: unknown, extra: Record<string, unknown> = {}) => tinyRubric({ signals: [{ id: 's', label: 'S', points: 2, when, ...extra }] });

describe('rubric validation', () => {
  it('both bundled rubrics are valid', () => {
    expect(issues(rubricJson('security-services'))).toEqual([]);
    expect(issues(rubricJson('home-services-hvac'))).toEqual([]);
  });

  it('the security rubric keeps all 12 reference signals and their points', () => {
    const r = rubricJson('security-services');
    expect(r.signals.map((s) => [s.id, s.points])).toEqual([
      ['regulatory_mandate', 4], ['large_facility', 3], ['industrial_park', 3], ['recent_incident', 3],
      ['contract_expiring', 3], ['decision_maker_reachable', 2], ['no_current_vendor', 2], ['active_expansion', 2],
      ['compliance_requirement', 2], ['vendor_dissatisfaction', 2], ['large_multifamily', 1], ['active_construction', 1],
    ]);
  });

  it('rejects an invalid regular expression, with a readable path', () => {
    expect(issues(signal({ pattern: '(unclosed' }))).toEqual(['signals.0.when.pattern: pattern is not a valid regular expression']);
  });

  it.each(['(a+)+', '(\\w*)*b', '(x+){2,}', '(?:ab*)+', '(a|aa)+', '((a+))+', '(?:x|y)*z', '((ab)+c)*', '(a+){1,5}'])(
    'rejects the catastrophic-backtracking shape %s',
    (p) => expect(issues(signal({ pattern: p })).join()).toContain('catastrophic backtracking'),
  );

  it.each(['(thefts?|burglary)', '\\b(a+|b)\\b', '(ab)+', '[(+*)]+', '\\(a+\\)+', '(a|b)?', '(a|b){1}', 'x{2,}'])('accepts the safe pattern %s', (p) => {
    expect(issues(signal({ pattern: p }))).toEqual([]);
  });

  it('the repetition check skips escapes and character classes, and handles a stray ")"', () => {
    expect(hasNestedRepetition('a\\)+')).toBe(false);
    expect(hasNestedRepetition('[|]+')).toBe(false);
    expect(hasNestedRepetition('(a+?)*')).toBe(true);
  });

  it('every pattern in the bundled rubrics passes the check', () => {
    for (const id of ['security-services', 'home-services-hvac']) expect(issues(rubricJson(id))).toEqual([]);
  });

  it('rejects backreferences and over-long patterns', () => {
    expect(issues(signal({ pattern: '(a)\\1' })).join()).toContain('backreference');
    expect(issues(signal({ pattern: 'a'.repeat(301) })).join()).toContain('longer than 300');
  });

  it('rejects an unknown extractor', () => {
    expect(issues(signal({ extract: 'revenue', gte: 1 })).join()).toMatch(/signals\.0\.when/);
  });

  it('rejects code-shaped or unknown condition keys (rubrics are data only)', () => {
    expect(issues(signal({ test: '(lead) => true' }))).not.toEqual([]);
    expect(issues(signal({ pattern: 'x', js: 'process.exit()' }))).not.toEqual([]);
  });

  it('rejects duplicate signal ids', () => {
    const dup = { id: 'urgent', label: 'U', points: 1, when: { pattern: 'x' } };
    expect(issues(tinyRubric({ signals: [dup, dup] }))).toEqual(['signals: duplicate signal ids: urgent']);
  });

  it('rejects points over maxScore', () => {
    expect(issues(signal({ pattern: 'x' }, { points: 11 }))).toEqual(['signals.0.points: points (11) exceed maxScore (10)']);
  });

  it('rejects a vertical the rubric does not list', () => {
    expect(issues(signal({ all: [{ vertical: 'Gamma' }] }))).toEqual(['signals.0.when: unknown vertical "Gamma"']);
    expect(issues(signal({ not: { vertical: 'Gamma' } }))).toEqual(['signals.0.when: unknown vertical "Gamma"']);
  });

  it('rejects tiers out of order and empty combinators', () => {
    expect(issues(tinyRubric({ tiers: { hot: 4, warm: 8 } }))).toEqual(['tiers: tiers must satisfy warm < hot <= maxScore']);
    expect(issues(tinyRubric({ tiers: { hot: 11, warm: 4 } }))).toEqual(['tiers: tiers must satisfy warm < hot <= maxScore']);
    expect(issues(signal({ any: [] }))).not.toEqual([]);
  });

  it('rejects non-objects and missing fields', () => {
    expect(issues(null)).toEqual(['(root): Invalid input: expected object, received null']);
    expect(issues({ ...tinyRubric(), nextActions: { HOT: 'call' } }).length).toBeGreaterThan(0);
  });

  it('the error message lists every issue', () => {
    expect(() => parseRubric(signal({ pattern: '(' }, { points: 99 }))).toThrow(/invalid rubric:\n {2}- /);
  });
});
