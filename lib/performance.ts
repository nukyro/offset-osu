import { DAY, type Play } from './types';
import type { Dot } from './trend';

// Project only the known portion of the PP total. The unseen tail and
// bonus are held constant. Improving an existing difficulty replaces it.
export function ppEffect(scores: Play[], mapId: number, target: number) {
  const best = new Map<number, number>();
  for (const s of scores)
    if (s.passed && s.pp && s.pp > 0) best.set(s.mapId, Math.max(best.get(s.mapId) ?? 0, s.pp));
  const before = best.get(mapId) ?? 0;
  const sorted = () => [...best.values()].sort((a, b) => b - a).slice(0, 100);
  const total = (arr: number[]) => arr.reduce((sum, pp, i) => sum + pp * 0.95 ** i, 0);
  const base = sorted();
  if (!base.length || !Number.isFinite(target) || target <= 0) return null;
  if (target <= before) return { gain: 0, place: null, before };
  best.set(mapId, target);
  const after = sorted();
  const pos = after.indexOf(target);
  return { gain: Math.max(0, total(after) - total(base)), place: pos >= 0 ? pos + 1 : null, before };
}

export function overviewPP(points: Dot[]) {
  const first = points[0],
    last = points.at(-1);
  if (!last || last === first) return null;
  let peak = first;
  let gain: { t: number; value: number } | null = null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    if (b.v >= peak.v) peak = b;
    if (b.t - a.t === DAY && b.v - a.v > (gain?.value ?? 0)) gain = { t: b.t, value: b.v - a.v };
  }
  return { peak, gain, first, last, diff: last.v - first.v };
}
