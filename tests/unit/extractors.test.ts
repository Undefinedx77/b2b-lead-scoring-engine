import { describe, expect, it } from 'vitest';
import { parseSquareFeet, parseUnits } from '../../src/core/extractors.js';

describe('extractors', () => {
  it.each([
    ['180,000 sq ft', 180000],
    ['240k sqft hub', 240000],
    ['1.5k sq. ft', 1500],
    ['95,000 SF', 95000],
    ['12000 square feet', 12000],
    ['no size given', 0],
    ['', 0],
  ])('square feet: %j → %d', (text, n) => expect(parseSquareFeet(text)).toBe(n));
  it.each([
    ['312 units across', 312],
    ['a 200-unit complex', 200],
    ['1 unit', 1],
    ['units unknown', 0],
  ])('units: %j → %d', (text, n) => expect(parseUnits(text)).toBe(n));
});
