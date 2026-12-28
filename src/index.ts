// Public API. Everything here is pure: no file, network or clock access.
export { parseRubric, scoreLead, leadText, RubricError, type LeadScore, type SignalHit, type Tier } from './core/score.js';
export { RubricSchema, ConditionSchema, LEAD_FIELDS, type Rubric, type ConditionInput } from './core/rubric-schema.js';
export { compile, compileRubric, evaluate, type CompiledRubric } from './core/conditions.js';
export { normalizeLead, LEAD_SOURCES, type Lead, type NormalizeResult } from './core/lead.js';
export { parseSquareFeet, parseUnits, EXTRACTORS } from './core/extractors.js';
export { processLead, rankLeads, toLeadRow, leadId, LEAD_ROW_COLUMNS, type ScoredLead, type LeadRow } from './core/pipeline.js';
export { renderOutreachEmail, OutreachError, type SenderIdentity, type OutreachDraft } from './core/outreach.js';
export { parseCsv, parseCsvRecords, toCsv } from './core/csv.js';
