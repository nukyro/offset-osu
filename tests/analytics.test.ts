import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dailyActivity, activitySummary } from '../lib/activity';
import { sumHits } from '../lib/hit-counts';
import { localDatabase } from '../scripts/local/sqlite';
import { ApiError, Archive, validName } from '../lib/store';
import { respond } from '../lib/api';
import {
  normalizeUser,
  normalizeTrack,
  normalizeScores,
  parseProfilePage,
  oldScores,
  training,
} from '../lib/normalize';
import { validQuery } from '../lib/client';
import { evaluate, modStats } from '../lib/skills';
import { compact, extent, series } from '../lib/trend';
import { readChart } from '../lib/pattern';
import { overviewPP, ppEffect } from '../lib/performance';
import { practiceFit } from '../lib/practice';
import { DAY, MODES, type Featured, type Metric, type Mode } from '../lib/types';

// Construct public test data locally. No network access or player dump required.
const fixture: Featured = {
  player: normalizeUser(
    {
      id: 42,
      username: 'Example',
      country_code: 'GB',
      statistics: { pp: 2800, global_rank: 2500, play_count: 100, hit_accuracy: 97 },
      rank_history: { data: [2650, 2565, 2500] },
    },
    'osu',
    Date.UTC(2025, 6, 20),
  ),
  scores: normalizeScores(
    Array.from({ length: 12 }, (_, i) => ({
      id: 1000 + i,
      passed: true,
      rank: 'A',
      pp: 300 - i,
      accuracy: 0.97,
      max_combo: 450,
      total_score: 800000 + i,
      ended_at: new Date(Date.UTC(2025, 4, 1 + i)).toISOString(),
      statistics: { great: 480, ok: 20, miss: 1 },
      beatmap: {
        id: 100 + i,
        version: 'Expert',
        difficulty_rating: 5.7,
        bpm: 185,
        cs: 4,
        ar: 9,
        accuracy: 8,
        hit_length: 109,
        count_circles: 498,
      },
      beatmapset: { id: 200 + i, artist: 'Sample', title: 'Practice ' + i },
    })),
    'osu',
  ),
  forms: {},
  track: {
    points: [],
    tracked: 0,
    local: 0,
    scoreRanks: [],
    scorePeak: null,
    scoreRank: null,
    unavailable: false,
  },
};
const schema = readFileSync('drizzle/0000_busy_crystal.sql', 'utf8');
const memory = () => localDatabase(':memory:', schema);
const { player, scores, forms } = fixture;
const synthetic = (mode = 0) =>
  'osu file format v14\nMode: ' +
  mode +
  '\nBeatmapID: 222\n[HitObjects]\n' +
  Array.from({ length: 16 }, (_, i) =>
    [i % 2 ? 456 : 56, 150, 1000 + i * 100, mode === 3 ? 128 : 1, 0].join(','),
  ).join('\n');

test('Names, bracketed aliases, numeric names and osu! links', () => {
  for (const name of ['WhiteCat', 'Vaxei', '[-A-]', '@123', 'osu player', 'one_two']) assert.ok(validName(name));
  for (const name of ['', ' ', '.', 'a/b', '%00', 'name?', '123@abc', 'user'.repeat(9)])
    assert.equal(validName(name), false);
  assert.equal(validQuery('https://osu.ppy.sh/users/7562902/osu?abc=1'), '7562902');
  assert.equal(validQuery('https://osu.ppy.sh/u/%5Bplayer%5D'), '[player]');
});
test('Catch uses ticks for droplets and keeps missed tiny droplets separate from misses', () => {
  const item = {
    id: 77,
    beatmap: { id: 78 },
    beatmapset: { id: 79 },
    statistics: { great: 3293, large_tick_hit: 40, small_tick_hit: 190, small_tick_miss: 1 },
  };
  const [s] = normalizeScores([item], 'fruits');
  assert.deepEqual(s.hits, [0, 3293, 1, 40, 190, 0]);
  assert.deepEqual(
    sumHits([s], 'fruits').map((v) => v.count),
    [3293, 1, 40, 190, 0],
  );
  const [old] = normalizeScores(
    [{ ...item, statistics: { count_300: 3293, count_katu: 1, count_100: 40, count_50: 190 } }],
    'fruits',
  );
  assert.deepEqual(old.hits, s.hits);
  const [std] = normalizeScores(
    [
      {
        ...item,
        statistics: { great: 100, slider_tail_hit: 34, large_tick_hit: 40 },
        maximum_statistics: { slider_tail_hit: 36, large_tick_hit: 45 },
      },
    ],
    'osu',
  );
  assert.deepEqual(std.sliderTails, [34, 36]);
  assert.deepEqual(std.sliderTicks, [40, 45]);
  const [mania] = normalizeScores(
    [{ ...item, statistics: { perfect: 23, great: 12, good: 2, ok: 3, meh: 1, miss: 2, combo_break: 4 } }],
    'mania',
  );
  assert.deepEqual(mania.hits, [23, 12, 2, 3, 1, 2]);
  assert.equal(mania.comboBreaks, 4);
});
test('Calendar distinguishes measured inactive days from gaps and decreasing counters', () => {
  const base = Date.UTC(2024, 1, 27);
  const points = [0, 1, 2, 3, 6, 7, 8].map((offset, i) => ({
    date: new Date(base + offset * DAY).toISOString().slice(0, 10),
    plays: [50, 55, 67, 67, 90, 110, 94][i],
    pp: 2500 + i,
    rank: 90 - i,
    score: 1000,
    acc: 99,
  }));
  const days = dailyActivity(
    { ...player, rankHistory: [], plays: 94, pp: 2506, rank: 84, captured: base + 8 * DAY },
    { ...fixture.track, points },
  );
  assert.equal(days.size, 4);
  assert.deepEqual(days.get(Date.UTC(2024, 1, 29)), { t: base + 2 * DAY, games: 12, rank: 1, pp: 1 });
  assert.equal(days.get(base + 3 * DAY)?.games, 0);
  assert.ok(!days.has(base + 6 * DAY) && !days.has(base + 8 * DAY));
  const stats = activitySummary([...days.values()]);
  assert.equal(stats.most, 2);
  assert.equal(stats.active, 3);
  assert.equal(stats.count, 37);
});

test('Public profile projection ignores extra fields and refuses wrong modes', () => {
  const raw = parseProfilePage(
    '<div data-initial-data="{&quot;user&quot;:{&quot;username&quot;:&quot;A&quot;,&quot;id&quot;:1}}"></div>',
  );
  const p = normalizeUser({ ...raw, email: 'discard' }, 'osu');
  assert.equal(p.name, 'A');
  assert.equal(p.rank, null);
  assert.ok(!Object.hasOwn(p, 'email'));
  assert.throws(() => normalizeUser({ ...raw, current_mode: 'mania' }, 'osu'));
  assert.throws(() => normalizeUser({ id: 1, username: 'B', is_restricted: true }, 'osu'));
});
test('Chart parser recognises fast runs, jumps, chords and mismatched files', () => {
  const f = readChart(synthetic(), 222);
  assert.equal(f.objects, 16);
  assert.equal(f.stream, 1);
  assert.equal(f.long, 16);
  assert.equal(f.burst, 0);
  assert.ok(f.jump > 0.9);
  assert.equal(f.fastest, 10);
  assert.equal(f.strain.length, 64);
  assert.equal(Math.max(...f.strain), 100);
  assert.equal(readChart(synthetic(3)).hold, 1);
  const chords = readChart(synthetic(3).replace('1100', '1000'));
  assert.ok(chords.tech > 0);
  assert.equal(chords.jump < 1, true);
  assert.throws(() => readChart(synthetic(), 999));
  assert.throws(() => readChart('no data'));
});
test('Legacy mods handle overlapping bits. Old duplicate scores merge', () => {
  const s = {
    beatmap_id: 199,
    score: 20,
    pp: 9,
    mods: 512 | 64 | 8,
    rank: 'SH',
    score_time: '2018-09-20T10:20:10Z',
  };
  const out = oldScores([
    s,
    { ...s, score_time: '2018-09-20T18:20:10Z' },
    { ...s, mods: 16384 | 32 },
    { ...s, beatmap_id: null },
  ]);
  assert.equal(out.length, 2);
  assert.deepEqual(out.find((r) => r.grade === 'SH' && r.mods.includes('HD'))?.mods, ['HD', 'NC']);
  assert.ok(out.some((r) => r.mods.join('') === 'PF'));
});
test('Clock rate applies once to times, BPM, OD and recommendation data', () => {
  const [s] = normalizeScores(
    [
      {
        id: 456,
        beatmap: { id: 12, bpm: 160, ar: 9, accuracy: 9, cs: 4, hit_length: 150 },
        beatmapset: { id: 88 },
        mods: [{ acronym: 'DT' }, { acronym: 'CL' }],
        passed: true,
        accuracy: 0.975,
        statistics: { great: 88, miss: 1 },
      },
    ],
    'osu',
  );
  assert.equal(s.rate, 1.5);
  assert.equal(s.duration, 100);
  assert.equal(s.bpm, 240);
  assert.equal(s.acc, 97.5);
  assert.ok(s.od > 10 && s.ar > 10);
  assert.equal(s.miss, 1);
  assert.deepEqual(s.mods, ['DT']);
  assert.ok(s.classic);
  const [m] = training([{ beatmap_id: 12, mods: 'HDDT', bpm: 240, hit_length: 150 }], 'osu');
  assert.equal(m.duration, 100);
  assert.equal(m.bpm, 240);
  assert.equal(practiceFit(m, 'stream', readChart(synthetic())).score, 1);
});
test('All four modes have six axes and never score fewer than three plays', () => {
  for (const mode of Object.keys(MODES) as Mode[]) {
    const sample = scores.map((s) => ({ ...s, mode }));
    const skills = evaluate(sample, mode, forms);
    assert.equal(skills.length, mode === 'osu' ? 10 : 6);
    assert.equal(new Set(skills.map((s) => s.key)).size, skills.length);
    assert.ok(skills.slice(0, 6).every((s) => s.value !== null && s.value >= 0 && s.value <= 100));
    assert.ok(evaluate(sample.slice(0, 2), mode, forms).every((s) => s.value === null));
    assert.ok(
      evaluate(
        sample.map((s) => ({ ...s, passed: false })),
        mode,
        forms,
      ).every((s) => s.value === null),
    );
  }
  assert.equal(
    modStats(scores).reduce((a, b) => a + b.count, 0),
    scores.length,
  );
  assert.equal(evaluate(scores, 'osu').find((s) => s.key === 'stream')?.value, null);
});
test('Tracker history is daily, sorted, and current day uses the active profile', () => {
  const dated = [0, 0, 1, 31, 150].map((n, i) => ({
    timestamp: new Date(player.captured - n * DAY).toISOString(),
    pp_raw: 10 + i,
  }));
  const daily = normalizeTrack(dated);
  assert.equal(daily.length, 4);
  const month = series(player, { ...fixture.track, points: daily }, 'pp', 'month');
  assert.equal(month.length, 2);
  assert.equal(month[1].v, player.pp);
  const rank = series(player, undefined, 'rank', 'three');
  assert.equal(rank.at(-1)?.v, player.rank);
  assert.ok(rank.length <= 90);
});
test('Chart downsampling preserves endpoints, extrema, and chronological order', () => {
  const points = Array.from({ length: 2000 }, (_, t) => ({
    t,
    v: t === 111 ? 10000 : t === 1600 ? -100 : t % 3,
  }));
  const sample = compact(points, 150);
  assert.equal(sample[0].t, 0);
  assert.equal(sample.at(-1)?.t, 1999);
  assert.ok(sample.some((d) => d.v === 10000) && sample.some((d) => d.v === -100));
  assert.ok(sample.every((v, i) => !i || v.t > sample[i - 1].t));
  for (const [a, b, m] of [
    [4944, 33957, 'pp'],
    [99.445, 99.451, 'acc'],
    [100, 100, 'acc'],
    [1, 1, 'rank'],
    [33, 69, 'rank'],
    [9, 11, 'plays'],
    [1.5e11, 1.7e11, 'score'],
  ] as [number, number, Metric][]) {
    const [lo, hi] = extent(
      [
        { t: 0, v: a },
        { t: 1, v: b },
      ],
      m === 'rank',
      m,
    );
    assert.ok(lo <= a && hi >= b && hi > lo);
    if (m === 'rank') assert.equal((hi - lo) % 4, 0);
    if (m === 'acc') assert.ok(hi <= 100);
  }
});
test('PP projection replaces duplicate maps and shifts the remaining weights', () => {
  const plays = scores.slice(0, 2).map((s, i) => ({ ...s, mapId: i + 1, pp: 100 - 10 * i }));
  assert.equal(ppEffect(plays, 1, 50)?.gain, 0);
  assert.equal(ppEffect(plays, 1, 105)?.gain, 5);
  assert.equal(ppEffect(plays, 2, 120)?.place, 1);
  assert.equal(ppEffect(plays, 2, 120)?.gain, 120 + 100 * 0.95 - (100 + 90 * 0.95));
  assert.equal(ppEffect(plays, 3, 80)?.place, 3);
  assert.equal(ppEffect([], 1, 30), null);
});
test('Only consecutive days can set the daily PP record', () => {
  const stats = overviewPP([
    { t: 0, v: 100 },
    { t: DAY, v: 135 },
    { t: 4 * DAY, v: 340 },
    { t: 5 * DAY, v: 310 },
  ]);
  assert.equal(stats?.gain?.value, 35);
  assert.equal(stats?.peak.v, 340);
  assert.equal(stats?.diff, 210);
  assert.equal(overviewPP([]), null);
});
test('SQLite uses production schema. Repeated views and legacy scores are idempotent', async (t) => {
  const instance = memory();
  t.after(instance.close);
  const store = new Archive(instance.db);
  const p = { ...player, captured: Date.now() };
  await store.profile(p.name, p.mode, false, async () => p);
  const cached = await store.profile(String(p.id), p.mode, false, async () => {
    throw Error('expected cache');
  });
  assert.equal(cached.data.name, p.name);
  assert.equal((await store.history(p.id, p.mode)).length, 1);
  assert.equal((await store.directory(p.name.toUpperCase(), p.mode))[0]?.id, p.id);
  await store.record(p.id, p.mode, scores);
  await store.record(p.id, p.mode, [{ ...scores[0], scoreId: 890, pp: null }]);
  const page = await store.archived(p.id, p.mode, 0);
  assert.equal(page.total, scores.length);
  assert.equal(page.more, false);
  assert.equal(page.items.find((s) => s.scoreId === scores[0].scoreId)?.pp, scores[0].pp);
  assert.equal((await store.archived(p.id, 'taiko', 0)).total, 0);
});
test('Stale cache is marked on outages and never returned for explicit 404', async (t) => {
  const instance = memory();
  t.after(instance.close);
  const store = new Archive(instance.db);
  await store.save('key', 123, Date.now() - 2 * DAY);
  const old = await store.cached('key', DAY, async () => {
    throw Error('offline');
  });
  assert.equal(old.data, 123);
  assert.equal(old.stale, true);
  await assert.rejects(
    () =>
      store.cached('key', DAY, async () => {
        throw new ApiError(404, 'missing');
      }),
    /missing/,
  );
});
test('HTTP contract checks invalid parameters before contacting providers', async (t) => {
  const instance = memory();
  t.after(instance.close);
  for (const query of [
    'part=scores&kind=best&id=0',
    'part=scores&id=5&kind=best&page=3',
    'part=profile&q=abc%2Fdef',
    'part=profile&q=foo&mode=toString',
    'part=rankings&country=planet',
    'part=maps&min=7&max=3',
    'part=forecast&id=12&acc=109',
    'part=charts&ids=1,2,3,4,5,6,7',
  ]) {
    const result = await respond(new Request('http://localhost/api/data?' + query), instance.db);
    assert.equal(result.status, 400, query);
    assert.match(result.headers.get('cache-control') ?? '', /no-store/);
  }
});
