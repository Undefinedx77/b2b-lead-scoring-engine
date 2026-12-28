import { readFileSync } from 'node:fs';
import { parseRubric } from '../src/core/score.js';
import type { CompiledRubric } from '../src/core/conditions.js';
import type { Rubric } from '../src/core/rubric-schema.js';

export const ROOT = new URL('../', import.meta.url);
export const readJson = <T = unknown>(rel: string): T => JSON.parse(readFileSync(new URL(rel, ROOT), 'utf8')) as T;
export const rubricJson = (id: string): Rubric => readJson<Rubric>(`rubrics/${id}.json`);
export const SECURITY: CompiledRubric = parseRubric(rubricJson('security-services'));
export const HVAC: CompiledRubric = parseRubric(rubricJson('home-services-hvac'));

/** A minimal valid rubric for schema tests. Override any field. */
export function tinyRubric(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'tiny',
    label: 'Tiny test rubric',
    serviceName: 'testing',
    example: true,
    maxScore: 10,
    tiers: { hot: 8, warm: 4 },
    textFields: ['painPoint', 'intelNotes'],
    verticals: ['Alpha', 'Beta'],
    services: [],
    signals: [{ id: 'urgent', label: 'Urgent', points: 4, when: { pattern: '\\burgent\\b' } }],
    nextActions: { HOT: 'call', WARM: 'email', COLD: 'nurture' },
    ...overrides,
  };
}
