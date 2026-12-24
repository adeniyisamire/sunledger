/** Cloud-free sunlight for each month on a two-degree world grid, made by scripts/clearsky.py. */
import { DAYS } from './solar';

const W = 180, H = 90, UNIT = 0.04;
let grid: Uint8ClampedArray | null = null;

export async function loadClearSky(url: string): Promise<void> {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = W; c.height = H * 12;
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0);
  const raw = x.getImageData(0, 0, W, H * 12).data, out = new Uint8ClampedArray(W * H * 12);
  for (let i = 0; i < out.length; i++) out[i] = raw[i * 4];
  grid = out;
}
export const clearSkyReady = (): boolean => grid !== null;
export const cell = (month: number, row: number, col: number): number => (grid ? grid[(month * H + row) * W + col] * UNIT : 0);
export function clearSky(lat: number, lon: number): number[] | null {
  if (!grid) return null;
  const r = Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / 2))), c = Math.floor((((lon + 180) % 360) + 360) % 360 / 2) % W;
  return DAYS.map((_, m) => cell(m, r, c));
}
export const yearly = (monthly: number[]): number => monthly.reduce((t, v, m) => t + v * DAYS[m], 0) / 365;
export const GRID = { W, H };
