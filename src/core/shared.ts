// Small pure helpers: number coercion and negation-aware pattern matching.
// Ported from the reference pack's shared.mjs. Copied into each repo that needs it rather than
// published as a shared package (docs/DECISIONS.md, ADR-005).

/** Coerce "$9,500", "180,000", " 87 ", null and undefined into a finite number (else `fallback`). */
export function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[^0-9.-]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return fallback;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Trim a value to a string; non-strings become ''. */
export function cleanString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

const NEGATION_WINDOW = /\b(no|not|never|without|isn't|is not)\s+(\w+\s+)?$/i;
const LOOKBEHIND_CHARS = 24;

/**
 * The first match of `pattern` in `text` that has no negation just before it, or null.
 * "No incidents reported" does not count as an incident. A negation reaches across at most one word.
 */
export function findUnnegated(text: string, pattern: RegExp): string | null {
  if (!text) return null;
  const global = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  let match: RegExpExecArray | null;
  while ((match = global.exec(text)) !== null) {
    const before = text.slice(Math.max(0, match.index - LOOKBEHIND_CHARS), match.index);
    if (!NEGATION_WINDOW.test(before)) return match[0];
    if (match[0].length === 0) global.lastIndex += 1;
  }
  return null;
}

export function hasPattern(text: string, pattern: RegExp): boolean {
  return findUnnegated(text, pattern) !== null;
}
