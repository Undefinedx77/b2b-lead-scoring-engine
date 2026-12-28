import { describe, expect, it } from 'vitest';
import { normalizeLead } from '../../src/core/lead.js';
import { leadText, MAX_TEXT_CHARS, parseRubric, scoreLead } from '../../src/core/score.js';
import { HVAC, readJson, SECURITY, tinyRubric } from '../helpers.js';

const leads = readJson<Record<string, unknown>[]>('examples/sample-data/leads.sample.json');
const scored = (company: string) => {
  const raw = leads.find((l) => l['company'] === company);
  return scoreLead(normalizeLead(raw, SECURITY.rubric).lead, SECURITY);
};
const ids = (r: ReturnType<typeof scored>) => r.signals.map((s) => s.id);

describe('security-services rubric (hand-computed from the rubric, independent of the golden file)', () => {
  it('HOT at 16: mandate 4 + incident 3 + contract 3 + reachable 2 + expansion 2 + compliance 2', () => {
    const r = scored('Greenleaf Wellness Dispensary');
    expect([r.score, r.tier, r.next_action]).toEqual([16, 'HOT', 'Call within 24 hours']);
  });
  it('15 is still WARM; 10 is WARM; 9 is COLD (tier boundaries)', () => {
    expect([scored('Lakeside Logistics Center').score, scored('Lakeside Logistics Center').tier]).toEqual([15, 'WARM']);
    expect(scored('Ridgeview Industrial Park').tier).toBe('WARM');
    expect([scored('Summit Ridge HOA').score, scored('Summit Ridge HOA').tier]).toEqual([9, 'COLD']);
  });
  it('"No incidents reported" scores nothing; "no dedicated security presence" does score', () => {
    expect(scored('Metro Freight Hub').score).toBe(0);
    expect(ids(scored('Ridgeview Industrial Park'))).toContain('no_current_vendor');
  });
  it('decision maker must exist AND be reachable', () => {
    expect(ids(scored('Ridgeview Industrial Park'))).not.toContain('decision_maker_reachable');
    expect(ids(scored('Northgate Distribution Co.'))).toContain('decision_maker_reachable');
  });
  it('size thresholds: 95,000 sq ft no, 180,000 yes; 180 units no, 312 yes', () => {
    expect(ids(scored('Metro Freight Hub'))).not.toContain('large_facility');
    expect(ids(scored('Northgate Distribution Co.'))).toContain('large_facility');
    expect(ids(scored('Oak Terrace Apartments'))).not.toContain('large_multifamily');
    expect(ids(scored('Summit Ridge HOA'))).toContain('large_multifamily');
  });
  it('every point comes with a reason and evidence', () => {
    for (const raw of leads) {
      const r = scoreLead(normalizeLead(raw, SECURITY.rubric).lead, SECURITY);
      expect(r.score).toBe(r.signals.reduce((n, s) => n + s.points, 0));
      for (const s of r.signals) expect(s.reason.length > 0 && s.evidence.length > 0).toBe(true);
    }
  });
});

describe('home-services-hvac rubric (expected scores worked out by hand when the samples were written)', () => {
  const hvacLeads = readJson<Record<string, unknown>[]>('examples/sample-data/hvac-leads.sample.json');
  const expected: Record<string, [number, string, string[]]> = {
    'Example Plaza Offices': [15, 'HOT', ['aging_system', 'recent_outage', 'maintenance_lapsing', 'expansion_or_buildout', 'decision_maker_reachable', 'large_footprint']],
    'Sample Bistro': [3, 'COLD', ['recent_outage']],
    'Demo Court Apartments': [10, 'WARM', ['recent_outage', 'maintenance_lapsing', 'decision_maker_reachable', 'large_multifamily']],
    'Placeholder Retail Center': [5, 'COLD', ['aging_system', 'large_footprint']],
    'Sampleton Light Assembly': [11, 'HOT', ['aging_system', 'recent_outage', 'maintenance_lapsing', 'decision_maker_reachable']],
    'Example Dental Suites': [7, 'WARM', ['aging_system', 'expansion_or_buildout', 'decision_maker_reachable']],
  };
  it.each(Object.entries(expected))('%s', (company, [score, tier, signals]) => {
    const raw = hvacLeads.find((l) => l['company'] === company);
    const r = scoreLead(normalizeLead(raw, HVAC.rubric).lead, HVAC);
    expect([r.score, r.tier, r.signals.map((s) => s.id)]).toEqual([score, tier, signals]);
  });
  it('covers every sample lead', () => expect(Object.keys(expected).sort()).toEqual(hvacLeads.map((l) => String(l['company'])).sort()));
});

describe('scoreLead mechanics', () => {
  it('caps at maxScore but keeps the raw score', () => {
    const c = parseRubric(
      tinyRubric({
        signals: [
          { id: 'a', label: 'A', points: 8, when: { pattern: 'urgent' } },
          { id: 'b', label: 'B', points: 8, when: { pattern: 'today' } },
        ],
      }),
    );
    const r = scoreLead(normalizeLead({ company: 'X', vertical: 'Alpha', painPoint: 'urgent, today' }, c.rubric).lead, c);
    expect([r.score, r.raw_score, r.tier]).toEqual([10, 16, 'HOT']);
  });
  it('searched text is capped, and the bundled patterns stay fast on hostile input at the cap', () => {
    const hostile = `${'no '.repeat(4000)}${'a-'.repeat(4000)}`;
    const lead = normalizeLead({ company: 'X', vertical: 'Industrial', intelNotes: hostile.repeat(3) }, SECURITY.rubric).lead;
    expect(leadText(lead, SECURITY.rubric).length).toBe(MAX_TEXT_CHARS);
    const started = performance.now();
    scoreLead(lead, SECURITY);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it('only the rubric textFields are searched', () => {
    const c = parseRubric(tinyRubric());
    const r = scoreLead(normalizeLead({ company: 'urgent co', vertical: 'Alpha', title: 'urgent' }, c.rubric).lead, c);
    expect(r.score).toBe(0);
  });
});
