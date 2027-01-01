import { DAY, type Metric, type Player, type Tracking } from './types';
export type Dot = { t: number; v: number };
export type Period = 'month' | 'three' | 'year' | 'all';
export const PERIODS: Record<Period, string> = { month: '30д', three: '90д', year: '1г', all: 'Всё' };
const ranges = { month: 30, three: 90, year: 365, all: Infinity } as const;
export function series(p: Player, track: Tracking | undefined, metric: Metric, period: Period): Dot[] {
  const dots = new Map<number, number>();
  const last = Math.floor(p.captured / DAY) * DAY;
  if (metric === 'sr') {
    for (const [date, v] of track?.scoreRanks ?? []) if (v > 0) dots.set(Date.parse(date), v);
  } else {
    for (const row of track?.points ?? []) {
      const v = row[metric];
      if (v != null && v > 0) dots.set(Date.parse(row.date), v);
    }
    if (metric === 'rank') {
      p.rankHistory.forEach((v, i, a) => {
        if (v > 0) dots.set(last - DAY * (a.length - 1 - i), v);
      });
    }
    const current = p[metric];
    if (current != null && current > 0) dots.set(last, current);
  }
  return [...dots]
    .filter(
      ([t, v]) => Number.isFinite(v) && Number.isFinite(t) && t >= last - DAY * (ranges[period] - 1) && t <= last,
    )
    .sort((a, b) => a[0] - b[0])
    .map(([t, v]) => ({ t, v }));
}
// Keep the extrema in each horizontal bucket, so isolated records survive on
// small screens. Tooltip navigation still refers to the full observation list.
export function compact(points: Dot[], bins: number) {
  if (points.length < bins * 2) return points;
  const result = [points[0]];
  const step = (points.length - 2) / bins;
  for (let i = 0; i < bins; i++) {
    const sub = points.slice(1 + Math.floor(i * step), 1 + Math.floor((i + 1) * step));
    const min = sub.reduce((a, b) => (a.v < b.v ? a : b)),
      max = sub.reduce((a, b) => (a.v > b.v ? a : b));
    if (min.v === max.v) result.push(min);
    else if (min.t < max.t) result.push(min, max);
    else result.push(max, min);
  }
  return [...result, points[points.length - 1]];
}
export function extent(points: Dot[], inverse: boolean, metric: Metric) {
  const values = points.map((d) => d.v);
  const high = Math.max(...values),
    low = Math.min(...values);
  if (!values.length) return [0, 1];
  const quantum = metric === 'acc' ? 0.001 : metric === 'pp' ? 0.01 : 1;
  const gap = high - low || (metric === 'acc' ? 0.1 : Math.max(4 * quantum, high * 0.01));
  const rough = Math.max(quantum, gap / 4);
  const scale = 10 ** Math.floor(Math.log10(rough));
  // Align all five labels to the same interval, even if a bin edge
  // passes through the minimum. Keep ranks integral and accuracy <= 100.
  for (const factor of [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10, 12.5, 15, 20]) {
    const step = Math.ceil((factor * scale) / quantum - 1e-8) * quantum;
    if (step < rough) continue;
    const start = Math.floor(low / step + 1e-10) * step - (high === low ? 2 * step : 0);
    const min = Math.max(inverse ? 1 : 0, start);
    const max = min + 4 * step;
    if (max < high - 1e-9) continue;
    return metric === 'acc' && max > 100 ? [Math.max(0, 100 - 4 * step), 100] : [min, max];
  }
  return [low, high];
}
