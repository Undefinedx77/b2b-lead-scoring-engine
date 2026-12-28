// Golden parity: the declarative TypeScript rubric must reproduce the reference module's output
// exactly, on every sample lead. The expected file is a byte-identical copy from the reference pack.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { normalizeLead } from '../../src/core/lead.js';
import { scoreLead } from '../../src/core/score.js';
import { ROOT, readJson, SECURITY } from '../helpers.js';

const EXPECTED_SHA256 = 'e241b7d222cdb9d269238ec0c04e07307984f516d92b534265db84517d93df1b'; // scan:allow (public file hash)
interface Golden {
  leads: { company: string; score: number; tier: string; signals: string[] }[];
}
const leads = readJson<Record<string, unknown>[]>('examples/sample-data/leads.sample.json');
const golden = readJson<Golden>('examples/sample-data/expected-results.json');

describe('golden parity with the reference module', () => {
  it('the expected-results file is the unmodified reference copy', () => {
    const bytes = readFileSync(new URL('examples/sample-data/expected-results.json', ROOT));
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(EXPECTED_SHA256);
  });
  it('has one expected row per sample lead, in order, covering all three tiers', () => {
    expect(golden.leads.map((l) => l.company)).toEqual(leads.map((l) => l['company']));
    expect([...new Set(golden.leads.map((l) => l.tier))].sort()).toEqual(['COLD', 'HOT', 'WARM']);
  });
  it.each(golden.leads.map((g, i) => [g.company, i] as const))('%s: score, tier and signal list match', (_company, i) => {
    const r = scoreLead(normalizeLead(leads[i], SECURITY.rubric).lead, SECURITY);
    const g = golden.leads[i];
    expect({ score: r.score, tier: r.tier, signals: r.signals.map((s) => s.id) }).toEqual({ score: g?.score, tier: g?.tier, signals: g?.signals });
  });
});
