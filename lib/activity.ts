import { DAY, type Player, type Tracking } from './types';
import { series } from './trend';

export type ActivityDay = { t: number; games: number; pp: number | null; rank: number | null };

// A gap in the upstream observations cannot be attributed to a single day.
// Do not label missing measurements as idle days.
export function dailyActivity(player: Player, track: Tracking | undefined) {
  const days = new Map<number, ActivityDay>();
  const plays = series(player, track, 'plays', 'all');
  const pp = new Map(series(player, track, 'pp', 'all').map((v) => [v.t, v.v]));
  const ranks = new Map(series(player, track, 'rank', 'all').map((v) => [v.t, v.v]));
  const diff = (rows: Map<number, number>, t: number) => {
    const a = rows.get(t - DAY),
      b = rows.get(t);
    return a == null || b == null ? null : b - a;
  };
  for (let i = 1; i < plays.length; i++) {
    const prev = plays[i - 1],
      now = plays[i];
    if (now.t - prev.t !== DAY || now.v < prev.v) continue;
    const rank = diff(ranks, now.t);
    days.set(now.t, {
      t: now.t,
      games: now.v - prev.v,
      pp: diff(pp, now.t),
      rank: rank == null ? null : -rank || 0,
    });
  }
  return days;
}
export function activitySummary(days: ActivityDay[]) {
  let end = 0,
    streak = 0,
    most = 0,
    active = 0,
    count = 0;
  for (const d of days) {
    if (!d.games) continue;
    active++;
    count += d.games;
    streak = d.t === end + DAY ? streak + 1 : 1;
    end = d.t;
    most = Math.max(most, streak);
  }
  const populated = days
    .filter((d) => d.games > 0)
    .map((d) => d.games)
    .sort((a, b) => a - b);
  const high = populated[Math.floor(populated.length * 0.9)] ?? 1;
  return { active, most, count, high };
}
