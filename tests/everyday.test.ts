import { describe, expect, it } from 'vitest';
import { BULB, FRIDGE, fridges, like, panelsFor, standing } from '../src/lib/everyday';

describe('everyday comparisons', () => {
  it('keeps the arithmetic and the grammar right', () => {
    expect(BULB).toBeCloseTo(16.4, 1);
    expect(fridges(FRIDGE)).toBe('1 fridge'); expect(fridges(1254)).toBe('3 fridges'); expect(fridges(600)).toBe('1½ fridges'); expect(fridges(200)).toBe('½ fridge'); expect(fridges(5600)).toBe('14 fridges');
    expect(like(1254)).toBe('as much electricity as 3 fridges use, or 76 LED bulbs lit five hours every evening');
    expect(like(400)).toContain('1 fridge uses'); expect(like(33)).toContain('2 LED bulbs use');
    for (const k of [0, 5, 90, 199, 450, 99999]) expect(like(k)).not.toMatch(/NaN|undefined/);
  });
  it('counts panels, rounding up', () => { expect(panelsFor(10500, 1000)).toBe(27); expect(panelsFor(400, 1000)).toBe(1); });
  it('describes every rank', () => { for (let r = 0; r <= 1; r += 0.05) expect(standing(r).length).toBeGreaterThan(10); });
});
