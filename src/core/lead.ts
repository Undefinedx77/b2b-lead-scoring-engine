// Validate and coerce a raw lead payload (from JSON, CSV or a webhook) before scoring.
// Ported from the reference normalizeLead: services is always an array, a missing or malformed email
// becomes null, and the vertical must be one of the rubric's verticals (matched case-insensitively,
// stored in its canonical spelling).

import type { Rubric } from './rubric-schema.js';
import { cleanString, toNumber } from './shared.js';

export const LEAD_SOURCES = ['Web Scraper', 'AI Prospect Hunter', 'Manual Entry', 'Referral', 'Inbound'] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export interface Lead {
  company: string;
  vertical: string;
  painPoint: string;
  location: string;
  decisionMaker: string;
  title: string;
  email: string | null;
  phone: string | null;
  estValue: number;
  services: string[];
  intelNotes: string;
  source: LeadSource;
}

export type NormalizeResult = { ok: true; lead: Lead; warnings: string[] } | { ok: false; lead: Lead; errors: string[]; warnings: string[] };

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeLead(raw: unknown, rubric: Rubric): NormalizeResult {
  const input: Record<string, unknown> = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const errors: string[] = [];
  const warnings: string[] = [];

  const verticalInput = cleanString(input['vertical']).toLowerCase();
  const vertical = rubric.verticals.find((v) => v.toLowerCase() === verticalInput) ?? '';
  if (!vertical) errors.push(`vertical must be one of: ${rubric.verticals.join(', ')}`);

  const rawServices = input['services'];
  const services = (Array.isArray(rawServices) ? rawServices : cleanString(rawServices).split(','))
    .map((s) => cleanString(typeof s === 'string' ? s : ''))
    .filter(Boolean);

  let email: string | null = cleanString(input['email']) || null;
  if (email && !EMAIL_SHAPE.test(email)) {
    warnings.push('email failed format check and was dropped');
    email = null;
  }

  const sourceInput = cleanString(input['source']);
  const source = (LEAD_SOURCES as readonly string[]).includes(sourceInput) ? (sourceInput as LeadSource) : 'Manual Entry';

  const lead: Lead = {
    company: cleanString(input['company']),
    vertical,
    painPoint: cleanString(input['painPoint']),
    location: cleanString(input['location']),
    decisionMaker: cleanString(input['decisionMaker']),
    title: cleanString(input['title']),
    email,
    phone: cleanString(input['phone']) || null,
    estValue: Math.max(0, toNumber(input['estValue'])),
    services,
    intelNotes: cleanString(input['intelNotes']),
    source,
  };
  if (!lead.company) errors.push('company is required');

  return errors.length === 0 ? { ok: true, lead, warnings } : { ok: false, lead, errors, warnings };
}
