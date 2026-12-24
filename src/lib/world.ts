/** NASA POWER's long-term monthly averages for the whole world, bundled with the site by scripts/nasa.py. */
import type { Weather } from './climate';
import { DAYS } from './solar';

export const W = 360, H = 180, YEARS_COVERED = '2001 to 2025';
let grid: Uint8ClampedArray | null = null; // red, green, blue, alpha

export const setRecord = (rgba: Uint8ClampedArray): void => { grid = rgba; };
export async function loadRecord(url: string): Promise<void> {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = W; c.height = H * 12;
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0);
  setRecord(x.getImageData(0, 0, W, H * 12).data);
}
const spot = (lat: number, lon: number): [number, number] => [Math.min(H - 1, Math.max(0, 89 - Math.floor(lat))), (((Math.floor(lon) + 180) % W) + W) % W];
const read = (month: number, row: number, col: number, k: number): number => (grid ? grid[((month * H + row) * W + col) * 4 + k] : 0);
export const sunCell = (month: number, row: number, col: number): number => read(month, row, col, 0) * 0.04;

/** Sunlight, air temperature and cloud for the one-degree square a place sits in. `warmer` corrects cities in mountains. */
export function recordAt(lat: number, lon: number, warmer = 0): (Weather & { cloud: number[] }) | null {
  if (!grid) return null;
  const [r, c] = spot(lat, lon), months = DAYS.map((_, m) => m);
  return { sun: months.map((m) => sunCell(m, r, c)), temp: months.map((m) => read(m, r, c, 1) / 2 - 70 + warmer), cloud: months.map((m) => read(m, r, c, 2) / 2), kind: 'measured', source: `NASA POWER monthly averages, ${YEARS_COVERED}` };
}
