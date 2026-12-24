import { money, type Bill } from './money';
import { produce, type Angles, type Array_, type Climate } from './solar';

export interface Tip { title: string; detail: string }

const NAMES = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const direction = (deg: number): string => NAMES[Math.round(deg / 45) % 8];
export const whole = (x: number): string => Math.round(x).toLocaleString('en');

/** Suggestions found by re-running the estimate with one thing changed. */
export function advise(lat: number, c: Climate, a: Array_, angles: Angles, bill: Bill): Tip[] {
  const out: Tip[] = [];
  const now = produce(lat, c, a);
  if (now.annual <= 0) return out;
  const { best } = angles;
  const ideal = produce(lat, c, { ...a, tilt: best.tilt, facing: best.facing }).annual, gain = ideal / now.annual - 1;
  if (gain > 0.02) out.push({ title: `The best direction would add ${Math.round(gain * 100)}%`, detail: `Facing ${direction(best.facing)} at ${best.tilt}° would make about ${whole(ideal - now.annual)} more kWh a year. On an existing roof, compare that with the cost of a frame.` });
  else out.push({ title: 'This direction is close to the best', detail: `Changing it would add less than ${Math.max(1, Math.ceil(gain * 100))}%. A tilting frame is unlikely to pay for itself.` });

  const low = Math.min(...now.monthly), high = Math.max(...now.monthly), m = now.monthly.indexOf(low);
  if (high > low * 2.2) {
    const steep = Math.min(85, best.tilt + 20), winter = produce(lat, c, { ...a, tilt: steep, facing: best.facing });
    if (winter.monthly[m] > low * 1.05) out.push({ title: 'A steeper array would help your weakest month', detail: `At ${steep}° facing ${direction(best.facing)}, ${MONTH[m]} would rise from ${whole(low)} to ${whole(winter.monthly[m])} kWh, and the year would change from ${whole(now.annual)} to ${whole(winter.annual)}. That matters most if you can’t sell summer power.` });
  }
  if (bill.use > 0) {
    const match = bill.use / (now.annual / a.kw);
    if (now.annual > bill.use * 1.1) out.push({ title: 'This array makes more than you use in a year', detail: `About ${match.toFixed(1)} kW would match your use. The extra only pays if you are paid well for it.` });
    else if (now.annual < bill.use * 0.9) out.push({ title: `It covers ${Math.round((100 * now.annual) / bill.use)}% of your yearly use`, detail: `About ${match.toFixed(1)} kW would match it over a year, if the roof has room and your utility pays fairly for summer extra.` });
  }
  if (bill.price > bill.sell && bill.self < 0.9 && now.annual * bill.self < bill.use) {
    const more = money(now.annual, { ...bill, self: bill.self + 0.1 }).firstYear - money(now.annual, bill).firstYear;
    if (more >= 1) out.push({ title: 'Running things in daylight pays', detail: `Moving another tenth of your solar into use at home, such as laundry or water heating, is worth about ${whole(more)} a year.` });
  }
  if (a.losses > 0.16) out.push({ title: 'Shade and dirt cost you more than usual', detail: `Bringing losses down to 14% would add about ${whole(produce(lat, c, { ...a, losses: 0.14 }).annual - now.annual)} kWh a year. Check trees, chimneys and dust first.` });
  return out;
}

export const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
