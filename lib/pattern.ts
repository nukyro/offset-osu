import type { Form } from './types';

const ratio = (a: number, b: number) => Math.round((1000 * a) / Math.max(1, b)) / 1000;
const percentile = (values: number[], p: number) => {
  if (!values.length) return 0;
  values.sort((a, b) => a - b);
  return Math.round(values[Math.floor((values.length - 1) * p)] * 100) / 100;
};

// Work with object starts, not replay positions. Store only aggregate numbers.
// All timings below are at 1x. The chart stays reusable across mod combinations.
export function readChart(text: string, expected?: number): Form {
  if (!text.trimStart().startsWith('osu file format') || text.length > 3_000_000) throw Error('invalid chart');
  const id = Number(text.match(/^BeatmapID:\s*(\d+)/m)?.[1]);
  if (id && expected && id !== expected) throw Error('chart mismatch');
  const mode = Number(text.match(/^Mode:\s*(\d+)/m)?.[1] ?? 0);
  const body = text.split('[HitObjects]')[1]?.split(/\r?\n\[/)[0];
  if (!body) throw Error('empty chart');
  const notes: { x: number; y: number; t: number; flags: number }[] = [];
  for (const line of body.split(/\r?\n/)) {
    const fields = line.split(',', 4);
    if (fields.length !== 4) continue;
    const [x, y, t, flags] = fields.map(Number);
    if (![x, y, t, flags].every(Number.isFinite) || flags & 8 || Math.abs(t) > 86400000) continue;
    notes.push({ x, y, t, flags });
    if (notes.length > 80000) throw Error('chart too large');
  }
  if (notes.length < 3) throw Error('not enough notes');
  notes.sort((a, b) => a.t - b.t);
  const objects = notes.length,
    length = Math.max(1, notes[objects - 1].t - notes[0].t);
  const strain: number[] = Array(64).fill(0);
  // 0-50, 50-75, 75-100, 100-125, 125-150, 150-200, 200-300, 300+ ms
  const distribution: number[] = Array(8).fill(0);
  const velocities: number[] = [],
    rates: number[] = [];
  let jump = 0,
    rhythm = 0,
    stream = 0,
    burst = 0,
    run = 1,
    longest = 1,
    hold = 0,
    sliders = 0,
    turn = 0,
    peak = 0,
    left = 0,
    short = 0,
    changes = 0,
    chords = 0;
  let prev = 0,
    px = 0,
    py = 0;
  const endRun = () => {
    if (run >= 8) stream += run;
    else if (run >= 3) burst += run;
    longest = Math.max(longest, run);
    run = 1;
  };
  for (let i = 0; i < objects; i++) {
    const n = notes[i];
    const bin = Math.min(63, Math.floor(((n.t - notes[0].t) / length) * 64));
    while (n.t - notes[left].t > 10000) left++;
    peak = Math.max(peak, i - left + 1);
    if (n.flags & 2) sliders++;
    if (n.flags & 128) hold++;
    strain[bin] += 1;
    if (!i) continue;
    const before = notes[i - 1],
      dt = n.t - before.t;
    const dx = n.x - before.x,
      dy = n.y - before.y,
      dist = Math.hypot(dx, dy);
    if (dt < 10) {
      chords++;
      continue;
    }
    const group = [50, 75, 100, 125, 150, 200, 300].findIndex((v) => dt < v);
    distribution[group < 0 ? 7 : group]++;
    if (dt <= 125) run++;
    else endRun();
    if (dt < 150) short++;
    if (dt < 260 && dt >= 20) {
      rates.push(1000 / dt);
      if (!(before.flags & 2)) {
        velocities.push(dist / dt);
        if (dist > 135) jump++;
        if (dist > 50 && Math.hypot(px, py) > 50 && dx * px + dy * py < -0.45 * dist * Math.hypot(px, py)) turn++;
      }
      strain[bin] += Math.min(3, 100 / dt + (dist / Math.max(dt, 30)) * 0.38);
    }
    if (prev >= 25 && dt >= 25 && prev < 350 && dt < 350) {
      changes++;
      if (Math.abs(Math.log2(prev / dt)) > 0.36) rhythm++;
    }
    px = dx;
    py = dy;
    prev = dt;
  }
  endRun();
  const high = Math.max(...strain, 1);
  return {
    mode,
    objects,
    jump: ratio(jump, objects),
    speed: ratio(short, objects),
    stream: ratio(stream, objects),
    burst: ratio(burst, objects),
    rhythm: ratio(rhythm, changes),
    sliders: ratio(sliders, objects),
    hold: ratio(hold, objects),
    aim: percentile(velocities, 0.95),
    peak: peak / 10,
    nps: ratio(objects * 1000, length),
    tech: ratio(mode === 3 ? chords : turn, objects),
    long: longest,
    length: Math.round(length / 1000),
    fastest: percentile(rates, 0.9),
    strain: strain.map((n) => Math.round((100 * n) / high)),
    distribution,
  };
}
