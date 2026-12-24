/** Turns kilowatt-hours into things people know. Each yardstick has a public source or is plain arithmetic. */
import { whole } from './advice';

/** A common new roof panel is rated at about 400 watts. */
export const PANEL_KW = 0.4;
/** Full-size certified fridges use roughly 300 to 460 kWh a year (ENERGY STAR listings, read 24 December 2026). */
export const FRIDGE = 400;
/** A 9-watt LED bulb, five hours every evening for a year. */
export const BULB = (9 * 5 * 365) / 1000;
/** An average US household, kWh a year (US Energy Information Administration). */
export const US_HOME = 10500;

const some = (v: number, one: string, many: string): string => { const r = v < 10 ? Math.round(v * 2) / 2 : Math.round(v); return `${r % 1 ? `${Math.floor(r) || ''}½` : whole(r)} ${r > 1 ? many : one}`; };
export const fridges = (kwh: number): string => some(kwh / FRIDGE, 'fridge', 'fridges');
/** Kept to a sentence: "as much electricity as 3 fridges use, or 76 LED bulbs lit five hours every evening". */
export const like = (kwh: number): string => kwh < FRIDGE / 2 ? `as much electricity as ${some(kwh / BULB, 'LED bulb uses', 'LED bulbs use')}, lit five hours every evening` : `as much electricity as ${fridges(kwh)} ${kwh / FRIDGE >= 1.25 ? 'use' : 'uses'}, or ${whole(kwh / BULB)} LED bulbs lit five hours every evening`;
export const panelsFor = (kwh: number, perKw: number): number => Math.ceil(kwh / (perKw * PANEL_KW));

/** Where a place stands among listed cities, in plain words. `rank` runs from 0 to 1. */
export const standing = (rank: number): string =>
  rank >= 0.9 ? 'One of the best places on Earth for solar panels' : rank >= 0.65 ? 'Better for solar panels than most cities' : rank >= 0.35 ? 'About average for solar panels' : rank >= 0.1 ? 'Less sun for panels than most cities' : 'One of the harder places for solar panels';

/** Slopes people can recognise without a protractor. */
export const SLOPES: [number, string][] = [[0, 'Flat'], [15, 'Gentle'], [25, 'Typical roof'], [40, 'Steep'], [60, 'Very steep'], [90, 'Upright, on a wall']];
