export interface Bill { /** kWh used in a year */ use: number; /** price paid per kWh */ price: number; /** paid for each kWh sent back */ sell: number; /** share of solar used as it is made, 0 to 1 */ self: number; /** cost of the whole system */ cost: number }
export interface Money { usedHere: number; sentBack: number; firstYear: number; payback: number | null; net25: number }

export const FADE = 0.005; // output lost each year
export const YEARS = 25;

/** Prices are held level for the whole period. */
export function money(annual: number, b: Bill): Money {
  const year = (made: number) => {
    const usedHere = Math.min(made * b.self, b.use);
    return { usedHere, sentBack: made - usedHere, value: usedHere * b.price + (made - usedHere) * b.sell };
  };
  const first = year(annual);
  let total = -b.cost, payback: number | null = b.cost <= 0 ? 0 : null;
  for (let y = 0; y < YEARS; y++) {
    const v = year(annual * (1 - FADE) ** y).value;
    if (payback === null && total + v >= 0 && v > 0) payback = y + -total / v;
    total += v;
  }
  return { usedHere: first.usedHere, sentBack: first.sentBack, firstYear: first.value, payback, net25: total };
}
