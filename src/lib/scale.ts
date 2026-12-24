/** One colour scale for the whole app. Lightness always rises with the value, so it still reads in greyscale. */
export const RAMP = ['#12337f', '#1d5fd0', '#1493b5', '#22b573', '#9bd143', '#ffe14d'];
const rgb = RAMP.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
export function mix(t: number): [number, number, number] {
  const x = Math.min(0.99999, Math.max(0, t)) * (RAMP.length - 1), i = Math.floor(x), f = x - i;
  return [0, 1, 2].map((k) => Math.round(rgb[i][k] + (rgb[i + 1][k] - rgb[i][k]) * f)) as [number, number, number];
}
export const css = (t: number): string => `rgb(${mix(t).join(' ')})`;

export const EDGES = [0, 1, 3, 6, 12, 20];
export const LABELS = ['Under 1%', '1 to 3%', '3 to 6%', '6 to 12%', '12 to 20%', 'Over 20%'];
export const step = (share: number): number => EDGES.findLastIndex((e) => share >= e);
/** kWh per square metre per day at the top of the sunlight scale. */
export const SUN_TOP = 9;
