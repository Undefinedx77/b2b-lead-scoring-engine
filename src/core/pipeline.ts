// Normalize → score → rank, plus the flat row written to the JSON and CSV sinks.
// Time is injected (`now`), so this stays pure and repeatable.

import { createHash } from 'node:crypto';
import type { CompiledRubric } from './conditions.js';
import { normalizeLead, type Lead } from './lead.js';
import { scoreLead, type LeadScore } from './score.js';

export interface ScoredLead {
  readonly id: string;
  readonly lead: Lead;
  readonly result: LeadScore;
  readonly warnings: readonly string[];
}

export type ScoreOutcome = { ok: true; value: ScoredLead } | { ok: false; errors: string[] };

/** Stable id from company + location, so re-scoring the same lead updates its row instead of adding one. */
export function leadId(lead: Pick<Lead, 'company' | 'location'>): string {
  return createHash('sha256').update(`${lead.company.toLowerCase()}|${lead.location.toLowerCase()}`).digest('hex').slice(0, 16);
}

export function processLead(raw: unknown, compiled: CompiledRubric): ScoreOutcome {
  const n = normalizeLead(raw, compiled.rubric);
  if (!n.ok) return { ok: false, errors: n.errors };
  return { ok: true, value: { id: leadId(n.lead), lead: n.lead, result: scoreLead(n.lead, compiled), warnings: n.warnings } };
}

/** Highest score first; ties broken by estimated value, then company name, so the order is stable. */
export function rankLeads(leads: readonly ScoredLead[]): ScoredLead[] {
  return [...leads].sort(
    (a, b) => b.result.score - a.result.score || b.lead.estValue - a.lead.estValue || a.lead.company.localeCompare(b.lead.company),
  );
}

export const LEAD_ROW_COLUMNS = [
  'id', 'company', 'vertical', 'location', 'decision_maker', 'title', 'email', 'phone', 'est_monthly_value',
  'services', 'source', 'score', 'max_score', 'tier', 'next_action', 'score_breakdown', 'rubric', 'status', 'scored_at',
] as const;
export type LeadRow = Record<(typeof LEAD_ROW_COLUMNS)[number], string | number>;

export function toLeadRow(s: ScoredLead, now: Date): LeadRow {
  return {
    id: s.id,
    company: s.lead.company,
    vertical: s.lead.vertical,
    location: s.lead.location,
    decision_maker: s.lead.decisionMaker,
    title: s.lead.title,
    email: s.lead.email ?? '',
    phone: s.lead.phone ?? '',
    est_monthly_value: s.lead.estValue,
    services: s.lead.services.join(', '),
    source: s.lead.source,
    score: s.result.score,
    max_score: s.result.max_score,
    tier: s.result.tier,
    next_action: s.result.next_action,
    score_breakdown: s.result.signals.map((x) => `${x.id} +${x.points}`).join('; '),
    rubric: s.result.rubric,
    status: 'New',
    scored_at: now.toISOString(),
  };
}
