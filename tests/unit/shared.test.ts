import { describe, expect, it } from 'vitest';
import { cleanString, findUnnegated, hasPattern, toNumber } from '../../src/core/shared.js';

describe('toNumber', () => {
  it.each([
    ['$9,500', 9500],
    ['180,000', 180000],
    [' 87 ', 87],
    [12.5, 12.5],
    ['-', 0],
    ['.', 0],
    ['', 0],
    [null, 0],
    [undefined, 0],
    [Number.NaN, 0],
    [Number.POSITIVE_INFINITY, 0],
  ])('%j → %j', (input, expected) => expect(toNumber(input)).toBe(expected));
  it('uses the fallback', () => expect(toNumber('abc', 7)).toBe(7));
});

describe('cleanString', () => {
  it('trims strings and blanks everything else', () => {
    expect(cleanString('  a ')).toBe('a');
    expect(cleanString(5)).toBe('');
    expect(cleanString(null)).toBe('');
  });
});

describe('negation-aware matching', () => {
  const incident = /\bincidents?\b/i;
  it('"No incidents reported" is not an incident', () => expect(hasPattern('No incidents reported.', incident)).toBe(false));
  it('a later un-negated mention still counts', () => expect(findUnnegated('No incidents last year, but two incidents this month', incident)).toBe('incidents'));
  it('negation reaches across exactly one word', () => {
    expect(hasPattern('not recent incidents', incident)).toBe(false);
    expect(hasPattern('not a single recent incident', incident)).toBe(true);
  });
  it.each(['not', 'never', 'without', "isn't", 'is not'])('"%s" negates', (word) => expect(hasPattern(`${word} incidents`, incident)).toBe(false));
  it('empty text never matches', () => expect(hasPattern('', incident)).toBe(false));
  it('a zero-length pattern does not loop forever', () => expect(hasPattern('no x', /(?:)/)).toBe(true));
  it('keeps the caller pattern untouched (no shared lastIndex state)', () => {
    const g = /\bincident\b/gi;
    expect(hasPattern('incident', g)).toBe(true);
    expect(hasPattern('incident', g)).toBe(true);
  });
});
