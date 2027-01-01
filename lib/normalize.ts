import { timeRate } from './practice';
import {
  isMode,
  type DatedCount,
  type Extra,
  type MapItem,
  type Medal,
  type Mode,
  type OldScore,
  type Play,
  type PlayedMap,
  type Player,
  type Row,
  type TrainingMap,
  type Trend,
} from './types';

// Only the adapter accepts the providers' wide, evolving JSON structures.
// Everything passed to the client or D1 is explicitly projected below.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Wire = Record<string, any>;
export const asArray = (v: unknown): Wire[] =>
  Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [];
export const num = (v: unknown, or = 0) => (Number.isFinite(Number(v)) && v != null ? Number(v) : or);
export const positive = (v: unknown) => (num(v) > 0 ? num(v) : null);
const str = (v: unknown, limit = 160) => (typeof v === 'string' ? v.slice(0, limit) : '');
const date = (v: unknown) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v.slice(0, 32) : '');
const strings = (a: unknown) =>
  Array.isArray(a)
    ? a
        .filter((s): s is string => typeof s === 'string')
        .map((x) => str(x, 40))
        .slice(0, 50)
    : [];
export const sanitizeName = (s: string) => s.trim().toLowerCase().replaceAll('_', ' ');
const image = (v: unknown) =>
  typeof v === 'string' && /^https:\/\/assets\.ppy\.sh\/(?:medals|profile-badges)\//.test(v) ? v : '';
export const pairs = (a: unknown): DatedCount[] =>
  asArray(a)
    .filter((d) => date(d.start_date))
    .map((x) => [x.start_date, num(x.count)]);
function unescapeHtml(s: string) {
  return s
    .replaceAll('&quot;', '"')
    .replaceAll('&#039;', "'")
    .replaceAll('&gt;', '>')
    .replaceAll('&lt;', '<')
    .replaceAll('&amp;', '&');
}
export function parseProfilePage(html: string): Wire {
  const payload = html.match(/\bdata-initial-data="([^"]+)"/)?.[1];
  if (!payload) throw Error('profile payload missing');
  return JSON.parse(unescapeHtml(payload));
}
export function normalizeUser(payload: Wire, mode: Mode, captured = Date.now()): Player {
  const u: Wire = payload.user ?? payload,
    s: Wire = u.statistics ?? {};
  if (!positive(u.id) || !str(u.username) || u.is_deleted || u.is_restricted)
    throw Error('invalid or restricted player');
  if (payload.current_mode && payload.current_mode !== mode) throw Error('wrong ruleset');
  const catalog = asArray(payload.achievements);
  const index = new Map(catalog.map((m) => [num(m.id), m]));
  const enriched = u.hinai_enrichment?.medals;
  const trophies = asArray(enriched?.achieved ?? u.user_achievements);
  const medals: Medal[] = trophies
    .map((t) => {
      const m = index.get(num(t.achievement_id)) ?? t;
      return {
        id: num(t.achievement_id),
        name: str(m.name) || 'Medal #' + num(t.achievement_id),
        date: date(t.achieved_at),
        group: str(m.grouping),
        info: str(m.description, 300),
        image: image(m.icon_url ?? m.link),
        percent:
          m.achieved_percent != null
            ? 100 * num(m.achieved_percent)
            : m.frequency != null
              ? num(m.frequency)
              : null,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  const daily = u.daily_challenge_user_stats;
  const rankHistory = u.rank_history?.data ?? u.rankHistory?.data;
  const grades: Record<string, number> = {};
  for (const key of ['ssh', 'ss', 'sh', 's', 'a']) grades[key] = num(s.grade_counts?.[key]);
  return {
    id: num(u.id),
    name: str(u.username, 40),
    country: str(u.country_code, 2).toUpperCase(),
    mode,
    online: !!u.is_online,
    lastVisit: date(u.last_visit),
    supporter: !!u.is_supporter,
    joined: date(u.join_date),
    team: str(u.team?.name),
    teamId: num(u.team?.id),
    level: num(s.level?.current),
    progress: num(s.level?.progress),
    acc: num(s.hit_accuracy),
    hours: num(s.play_time) / 3600,
    plays: num(s.play_count),
    pp: num(s.pp),
    rank: positive(s.global_rank),
    prior: null,
    countryRank: positive(s.country_rank),
    peak: positive(u.rank_highest?.rank),
    peakAt: date(u.rank_highest?.updated_at),
    grades,
    playStyle: strings(u.playstyle),
    title: str(u.title),
    pastNames: strings(u.previous_usernames),
    maxCombo: num(s.maximum_combo),
    followers: num(u.follower_count),
    totalHits: num(s.total_hits),
    totalScore: num(s.total_score),
    score: num(s.ranked_score),
    views: num(s.replays_watched_by_others),
    kudosu: num(u.kudosu?.total),
    hitCounts: [num(s.count_300), num(s.count_100), num(s.count_50), num(s.count_miss)],
    rankHistory: Array.isArray(rankHistory) ? rankHistory.slice(-90).map((x) => num(x)) : [],
    medals,
    medalTotal: catalog.length || (enriched ? medals.length + asArray(enriched.unachieved).length : 0),
    badges: asArray(u.badges).map((x) => ({
      name: str(x.description),
      image: image(x['image@2x_url'] ?? x.image_url),
      date: date(x.awarded_at),
    })),
    daily:
      daily && daily.playcount
        ? {
            days: num(daily.playcount),
            streak: num(daily.daily_streak_current),
            best: num(daily.daily_streak_best),
            top10: num(daily.top_10p_placements),
            top50: num(daily.top_50p_placements),
          }
        : null,
    pools: asArray(u.matchmaking_stats)
      .filter((x) => x.pool?.ruleset_id === ['osu', 'taiko', 'fruits', 'mania'].indexOf(mode))
      .map((x) => ({
        name: str(x.pool?.name),
        rank: num(x.rank),
        rating: num(x.rating),
        plays: num(x.plays),
        wins: num(x.first_placements),
        provisional: !!x.is_rating_provisional,
      })),
    mapCount: u.beatmap_playcounts_count ?? null,
    monthly: pairs(u.monthly_playcounts),
    watched: pairs(u.replays_watched_counts),
    captured,
    source: payload.user ? 'osu!' : 'hinai',
  };
}
const clip = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
function base(b: Wire, set: Wire, mode: Mode): MapItem {
  return {
    mapId: num(b.id ?? b.beatmap_id),
    setId: num(b.beatmapset_id ?? set.id),
    mode,
    title: str(set.title) || 'Map #' + (b.id ?? b.beatmap_id),
    artist: str(set.artist),
    version: str(b.version),
    creator: str(set.creator),
    stars: num(b.difficulty_rating ?? b.stars),
    duration: num(b.hit_length || b.total_length || b.duration || b.drain_time_seconds),
    status: str(b.status ?? set.status, 25),
    nsfw: !!set.nsfw,
  };
}
export function oldScores(input: unknown): OldScore[] {
  // Stable bit flags. NC includes DT and PF includes SD.
  const flags =
    'NF EZ TD HD HR SD DT RX HT NC FL AT SO AP PF 4K 5K 6K 7K 8K FI RD CN TP 9K CO 1K 3K 2K V2 MR'.split(' ');
  const out = new Map<string, OldScore>();
  for (const r of asArray(input)) {
    const time = date(r.score_time);
    const id = positive(r.beatmap_id);
    if (!time || !id || !positive(r.pp)) continue;
    const mask = num(r.mods);
    const mods = flags.filter(
      (flag, i) => (mask & (1 << i)) !== 0 && !(flag === 'DT' && mask & 512) && !(flag === 'SD' && mask & 16384),
    );
    const score = num(r.score);
    // Several early imports covered the same play in two different time
    // zones. Keep the most recent observation of a map+mods+score.
    const key = [id, mask, score || time].join('|');
    out.set(key, { mapId: id, score, pp: num(r.pp), mods, grade: str(r.rank, 4), date: time });
  }
  return [...out.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export function namedMaps(input: unknown, mode: Mode) {
  return asArray(input)
    .filter((v) => positive(v.id) && v.beatmapset)
    .map((v) => base(v, v.beatmapset, mode));
}
export function normalizePlayed(input: unknown): PlayedMap[] {
  return asArray(input)
    .filter((i) => i.beatmap?.id && i.beatmapset)
    .map((i) => ({
      ...base(i.beatmap, i.beatmapset, isMode(i.beatmap.mode) ? i.beatmap.mode : 'osu'),
      plays: num(i.count),
    }));
}
export function normalizeScores(input: unknown, mode: Mode): Play[] {
  return asArray(input)
    .filter((s) => s.beatmap?.id && s.beatmapset && s.id)
    .map((s) => {
      const b = s.beatmap,
        p = s.statistics ?? {},
        m = base(b, s.beatmapset, mode);
      const raw = (Array.isArray(s.mods) ? s.mods : []) as (string | Wire)[];
      const mods = raw
        .map((x) => str(typeof x === 'string' ? x : x.acronym, 4))
        .filter((x) => /^[A-Z0-9]{1,4}$/.test(x));
      const classic = mods.includes('CL') || s.type?.startsWith('score_') === true;
      const shown = mods.filter((x) => x !== 'CL' && x !== 'NM');
      const has = (x: string) => mods.includes(x);
      const settings = raw
        .map((x) => (typeof x === 'string' ? {} : (x.settings ?? {})))
        .reduce((a, b) => ({ ...a, ...b }), {} as Wire);
      const rate = clip(
        num(settings.speed_change, has('DT') || has('NC') ? 1.5 : has('HT') || has('DC') ? 0.75 : 1),
        0.1,
        4,
      );
      const difficulty = (v: number, k = 1.4) => clip(num(v) * (has('HR') ? k : has('EZ') ? 0.5 : 1), 0, 10);
      const rawAR = num(settings.approach_rate, difficulty(b.ar));
      const approach = (rawAR < 5 ? 1800 - 120 * rawAR : 1200 - 150 * (rawAR - 5)) / rate;
      const ar = approach > 1200 ? (1800 - approach) / 120 : 5 + (1200 - approach) / 150;
      const od0 = num(settings.overall_difficulty, difficulty(b.accuracy));
      const od =
        mode === 'osu'
          ? (80 - (80 - 6 * od0) / rate) / 6
          : mode === 'taiko'
            ? (50 - (50 - 3 * od0) / rate) / 3
            : od0;
      const miss = num(p.miss ?? p.count_miss);
      const fruits = mode === 'fruits';
      const max = s.maximum_statistics ?? {};
      const gauges = (hit: string, lost: string): [number, number] | undefined => {
        if (mode !== 'osu' || !positive(max[hit]) || (p[hit] == null && p[lost] == null)) return undefined;
        return [num(p[hit]), num(max[hit])];
      };
      const hits = [
        mode === 'mania' ? num(p.perfect ?? p.count_geki) : 0,
        num(p.great ?? p.count_300),
        fruits ? num(p.small_tick_miss ?? p.count_katu) : mode === 'mania' ? num(p.good ?? p.count_katu) : 0,
        fruits ? num(p.large_tick_hit ?? p.count_100) : num(p.ok ?? p.count_100),
        fruits ? num(p.small_tick_hit ?? p.count_50) : mode === 'taiko' ? 0 : num(p.meh ?? p.count_50),
        miss,
      ];
      return {
        ...m,
        scoreId: num(s.id),
        legacy: !!s.type?.startsWith('score_'),
        date: date(s.ended_at ?? s.created_at),
        grade: str(s.rank, 4),
        acc: clip(num(s.accuracy) * 100, 0, 100),
        combo: num(s.max_combo),
        mods: shown,
        pp: s.pp == null ? null : num(s.pp),
        weight: s.weight?.pp == null ? null : num(s.weight.pp),
        miss,
        rate,
        fc: !!(s.is_perfect_combo || s.legacy_perfect || s.perfect),
        hits,
        sliderTails: gauges('slider_tail_hit', 'slider_tail_miss'),
        sliderTicks: gauges('large_tick_hit', 'large_tick_miss'),
        comboBreaks: p.combo_break == null ? undefined : num(p.combo_break),
        drumBonus:
          mode === 'taiko' && (p.large_bonus != null || p.small_bonus != null)
            ? num(p.large_bonus) + num(p.small_bonus)
            : undefined,
        passed: s.passed !== false && s.rank !== 'F',
        score: num(s.total_score ?? s.score),
        replay: !!(s.replay || s.has_replay),
        mapPlays: num(b.playcount),
        passes: num(b.passcount),
        classic,
        bpm: Math.round(num(b.bpm) * rate * 10) / 10,
        ar,
        od,
        cs: mode === 'mania' ? num(b.cs) : num(settings.circle_size, difficulty(b.cs, 1.3)),
        hp: num(settings.drain_rate, difficulty(b.drain)),
        circles: num(b.count_circles),
        sliders: num(b.count_sliders),
        spinners: num(b.count_spinners),
        duration: Math.round(m.duration / rate),
        custom: has('DA') || has('WU') || has('WD') || ![0.75, 1, 1.5].includes(rate),
      };
    });
}
export const calcMods = (mods: string[]) => {
  const normalized = mods.map((x) => (x === 'NC' ? 'DT' : x === 'DC' ? 'HT' : x));
  return ['EZ', 'HD', 'HR', 'DT', 'HT', 'FL'].filter((k) => normalized.includes(k)).join('') || 'NM';
};
export function patchStats(play: Play, d: Wire) {
  if (!positive(d.stars) || play.custom) return;
  play.modStars = num(d.stars);
  play.maxPP = positive(d.pp) ?? undefined;
  for (const prop of ['ar', 'od', 'cs', 'bpm', 'hp'] as const) play[prop] = num(d[prop], play[prop]);
}
export function normalizeExtra(h: Wire, t: Wire, mode: Mode): Extra {
  return {
    monthly: pairs(h.monthly_playcounts),
    watched: pairs(h.replays_watched_counts),
    mapCount: h.beatmap_playcounts?.count ?? null,
    recentCount: h.recent?.count ?? null,
    most: normalizePlayed(h.beatmap_playcounts?.items),
    recent: normalizeScores(h.recent?.items, mode),
    firsts: normalizeScores(t.firsts?.items, mode),
    pinned: normalizeScores(t.pinned?.items, mode),
    bestCount: t.best?.count ?? null,
    firstCount: t.firsts?.count ?? null,
    pinnedCount: t.pinned?.count ?? null,
  };
}
export function normalizeTrack(list: unknown): Trend[] {
  const days = new Map<string, Trend>();
  for (const r of asArray(list)) {
    const day = date(r.timestamp).slice(0, 10);
    if (!day || !positive(r.pp_raw)) continue;
    days.set(day, {
      date: day,
      pp: num(r.pp_raw),
      rank: positive(r.pp_rank),
      acc: num(r.accuracy),
      plays: num(r.playcount),
      score: num(r.ranked_score),
    });
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export function row(u: Wire): Row {
  return {
    id: num(u.id),
    name: str(u.username),
    country: str(u.country_code, 2),
    prior: positive(u.prior_rank),
    rank: positive(u.global_rank),
    acc: num(u.accuracy),
    pp: num(u.pp),
    plays: num(u.play_count),
    score: num(u.ranked_score),
  };
}
export function parseRankingPage(html: string): Row[] {
  const rows = html.split(/<tr class="ranking-page-table__row[^"]*">/).slice(1);
  return rows
    .map((r) => {
      const cells = [...r.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((x) =>
        x[1]
          .replace(/<[^>]+>/g, '')
          .replace(/[,%#]/g, '')
          .trim(),
      );
      const main = r.match(/data-user-id="(\d+)"[^>]*>\s*<span[^>]+>\s*([^<]+)/);
      if (!main) return null;
      const col = cells.findIndex((x) => x.includes(main[2].trim()));
      return {
        id: +main[1],
        name: unescapeHtml(main[2].trim()),
        country: r.match(/country=([A-Z]{2})/)?.[1] || '',
        rank: positive(cells[0]),
        prior: null,
        acc: num(cells[col + 1]),
        plays: num(cells[col + 2]),
        score: num(cells[col + 3]),
        pp: num(cells[col + 4]),
      } as Row;
    })
    .filter((r): r is Row => r !== null);
}
export function training(input: unknown, mode: Mode): TrainingMap[] {
  return asArray(input)
    .filter((m) => m.beatmap_id)
    .map((m) => {
      const mods = !m.mods || m.mods === 'NM' ? [] : (str(m.mods).match(/.{1,2}/g) ?? []);
      const map = base(m, m, mode);
      // The PP catalogue adjusts BPM and difficulty but returns base hit_length.
      return {
        ...map,
        mods,
        duration: Math.round(map.duration / timeRate(mods)),
        bpm: num(m.bpm),
        cs: num(m.cs),
        hp: num(m.hp),
        od: num(m.od),
        ar: num(m.ar),
        circles: num(m.count_circles),
        spinners: num(m.count_spinners),
        sliders: num(m.count_sliders),
        pp: num(m.pp),
        tags: strings(m.tags),
      };
    });
}
