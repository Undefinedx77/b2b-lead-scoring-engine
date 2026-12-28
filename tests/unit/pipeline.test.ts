import { describe, expect, it } from 'vitest';
import { leadId, LEAD_ROW_COLUMNS, processLead, rankLeads, toLeadRow, type ScoredLead } from '../../src/core/pipeline.js';
import { readJson, SECURITY } from '../helpers.js';

const leads = readJson<unknown[]>('examples/sample-data/leads.sample.json');
const scored = leads.map((raw) => {
  const r = processLead(raw, SECURITY);
  if (!r.ok) throw new Error(r.errors.join());
  return r.value;
});

describe('pipeline', () => {
  it('lead ids are stable, 16 hex characters, and ignore case', () => {
    expect(leadId({ company: 'Acme', location: 'Sampleton, CA' })).toMatch(/^[0-9a-f]{16}$/);
    expect(leadId({ company: 'ACME', location: 'sampleton, ca' })).toBe(leadId({ company: 'Acme', location: 'Sampleton, CA' }));
    expect(new Set(scored.map((s) => s.id)).size).toBe(scored.length);
  });

  it('rejects invalid leads with their errors', () => {
    expect(processLead({ vertical: 'Industrial' }, SECURITY)).toEqual({ ok: false, errors: ['company is required'] });
  });

  it('ranks by score, then value, then name', () => {
    const ranked = rankLeads(scored).map((s) => s.lead.company);
    expect(ranked.slice(0, 3)).toEqual(['Harvest Moon Cultivation', 'Greenleaf Wellness Dispensary', 'Lakeside Logistics Center']);
    const tie = (company: string): ScoredLead => ({ ...(scored[0] as ScoredLead), lead: { ...(scored[0] as ScoredLead).lead, company, estValue: 1 } });
    expect(rankLeads([tie('B'), tie('A')]).map((s) => s.lead.company)).toEqual(['A', 'B']);
  });

  it('a row has every column, a breakdown, and the injected time', () => {
    const row = toLeadRow(scored[0] as ScoredLead, new Date('2026-12-01T09:30:00Z'));
    expect(Object.keys(row)).toEqual([...LEAD_ROW_COLUMNS]);
    expect(row.score_breakdown).toBe('regulatory_mandate +4; recent_incident +3; contract_expiring +3; decision_maker_reachable +2; active_expansion +2; compliance_requirement +2');
    expect(row.scored_at).toBe('2026-12-01T09:30:00.000Z');
    expect(row.status).toBe('New');
  });
});
