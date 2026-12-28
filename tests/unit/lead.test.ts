import { describe, expect, it } from 'vitest';
import { normalizeLead } from '../../src/core/lead.js';
import { readJson, SECURITY } from '../helpers.js';

interface Invalid {
  leads: { case: string; payload: unknown; expect_error: string }[];
  lead_warnings: { case: string; payload: unknown; expect_warning: string }[];
}
const invalid = readJson<Invalid>('examples/sample-data/invalid-payloads.json');
const norm = (raw: unknown) => normalizeLead(raw, SECURITY.rubric);

describe('normalizeLead', () => {
  it.each(invalid.leads)('rejects: $case', ({ payload, expect_error }) => {
    const r = norm(payload);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.some((e) => e.includes(expect_error))).toBe(true);
  });

  it.each(invalid.lead_warnings)('warns but accepts: $case', ({ payload, expect_warning }) => {
    const r = norm(payload);
    expect(r.ok).toBe(true);
    expect(r.lead.email).toBeNull();
    expect(r.warnings.some((w) => w.includes(expect_warning))).toBe(true);
  });

  it('vertical match is case-insensitive but stored canonically', () => {
    expect(norm({ company: 'X', vertical: ' logistics/warehouse ' }).lead.vertical).toBe('Logistics/Warehouse');
  });

  it('services is always an array: from a comma string, an array, or nothing', () => {
    expect(norm({ company: 'X', vertical: 'Industrial', services: 'Vehicle Patrol, Remote Monitoring' }).lead.services).toEqual(['Vehicle Patrol', 'Remote Monitoring']);
    expect(norm({ company: 'X', vertical: 'Industrial', services: [' Foot Patrol ', '', 7] }).lead.services).toEqual(['Foot Patrol']);
    expect(norm({ company: 'X', vertical: 'Industrial' }).lead.services).toEqual([]);
  });

  it('empty email and phone become null; estValue is never negative', () => {
    const { lead } = norm({ company: 'X', vertical: 'Industrial', email: '  ', phone: '', estValue: '-$500' });
    expect([lead.email, lead.phone, lead.estValue]).toEqual([null, null, 0]);
  });

  it('an unknown source falls back to Manual Entry', () => {
    expect(norm({ company: 'X', vertical: 'Industrial', source: 'Spam List' }).lead.source).toBe('Manual Entry');
    expect(norm({ company: 'X', vertical: 'Industrial', source: 'Referral' }).lead.source).toBe('Referral');
  });

  it.each([null, 'a string', 42, ['array']])('a non-object payload (%j) is rejected, not thrown', (raw) => {
    const r = norm(raw);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toContain('company is required');
  });
});
