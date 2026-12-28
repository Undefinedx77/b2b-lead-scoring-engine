// Numbers pulled out of free text. Rubrics refer to these by name; they can't define new ones.
import { toNumber } from './shared.js';

/** "180,000 sq ft", "240k sqft", "95,000 SF" → square feet (0 if none). */
export function parseSquareFeet(text: string): number {
  const match = /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?\s*k|\d+)\s*(?:sq\.?\s*ft|sqft|square\s+feet|sf)\b/i.exec(text);
  if (!match?.[1]) return 0;
  const raw = match[1].toLowerCase().replace(/\s/g, '');
  return raw.endsWith('k') ? Math.round(Number.parseFloat(raw) * 1000) : toNumber(raw);
}

/** "240 units", "312-unit" → number of units (0 if none). */
export function parseUnits(text: string): number {
  const match = /(\d+)\s*-?\s*units?\b/i.exec(text);
  return match?.[1] ? toNumber(match[1]) : 0;
}

export const EXTRACTORS = {
  squareFeet: parseSquareFeet,
  units: parseUnits,
} as const satisfies Record<string, (text: string) => number>;

export type ExtractorName = keyof typeof EXTRACTORS;
export const EXTRACTOR_NAMES = Object.keys(EXTRACTORS) as [ExtractorName, ...ExtractorName[]];
