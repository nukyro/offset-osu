import { ApiError, isNumberId } from './store';
import {
  asArray,
  calcMods,
  namedMaps,
  oldScores,
  normalizeExtra,
  normalizePlayed,
  normalizeScores,
  normalizeTrack,
  normalizeUser,
  num,
  parseProfilePage,
  parseRankingPage,
  patchStats,
  positive,
  row,
  training,
  type Wire,
} from './normalize';
import {
  modeId,
  type Board,
  type DatedCount,
  type Extra,
  type Forecast,
  type ListType,
  type Mode,
  type Page,
  type Play,
  type PlayedMap,
  type Player,
  type Row,
  type TrainingMap,
} from './types';
import { readChart } from './pattern';

const OSU = 'https://osu.ppy.sh';
const HINAI = 'https://mirror.hinamizawa.ai';
const MIRROR = HINAI + '/api/v1/hinai/player/';
const V3 = HINAI + '/v3/osu/';
const AGENT = 'OffsetStats/2.0';
const notFound = () => new ApiError(404, 'Игрок не найден. Проверь написание ника или попробуй ID.');
const unavailable = () => new ApiError(503, 'Источник временно недоступен. Попробуй ещё раз чуть позже.');

async function request(url: string, timeout = 9500, maxBytes = 3000000) {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { 'user-agent': AGENT, 'accept-language': 'en' },
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw unavailable();
  }
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 404) throw new ApiError(404, 'Источник не нашёл данных.');
    if (response.status === 429)
      throw new ApiError(429, 'Источник просит сделать паузу. Повтори запрос через минуту.');
    throw unavailable();
  }
  if (Number(response.headers.get('content-length') ?? 0) > maxBytes) {
    await response.body?.cancel();
    throw unavailable();
  }
  const text = await response.text();
  if (text.length > maxBytes) throw unavailable();
  return text;
}
const json = async (url: string, timeout?: number, limit?: number) =>
  JSON.parse(await request(url, timeout, limit));

export async function lookup(q: string, mode: Mode): Promise<Player> {
  const name = q.replace(/^@/, '');
  const key = encodeURIComponent(isNumberId(q) ? q : '@' + name);
  let missing = false;
  try {
    const text = await request(OSU + '/users/' + key + '/' + mode, 7500);
    return normalizeUser(parseProfilePage(text), mode);
  } catch (e) {
    missing = e instanceof ApiError && e.status === 404;
  }
  if (q.startsWith('@') && /^\d+$/.test(name)) {
    if (missing) throw notFound();
    throw unavailable();
  }
  try {
    const raw = await json(MIRROR + encodeURIComponent(name) + '?format=enriched&mode=' + mode, 10500);
    if (!raw.id) throw notFound();
    return normalizeUser(raw, mode);
  } catch (e) {
    if (missing || (e instanceof ApiError && e.status === 404)) throw notFound();
    throw e;
  }
}

export async function extra(id: number, mode: Mode): Promise<Extra> {
  const path = OSU + '/users/' + id + '/extra-pages/';
  const h = await json(path + 'historical?mode=' + mode);
  const top = await json(path + 'top_ranks?mode=' + mode).catch(() => ({}));
  return normalizeExtra(h, top, mode);
}

export async function played(id: number, offset: number): Promise<Page<PlayedMap>> {
  const raw = await json(OSU + '/users/' + id + '/beatmapsets/most_played?limit=100&offset=' + offset);
  if (!Array.isArray(raw)) throw unavailable();
  return { items: normalizePlayed(raw), more: raw.length === 100 };
}
export async function enrich(plays: Play[], mode: Mode) {
  const groups = new Map<string, Play[]>();
  for (const s of plays) {
    if (
      s.custom ||
      s.mods.some(
        (m) => !['HD', 'HR', 'EZ', 'DT', 'NC', 'FL', 'HT', 'DC', 'NF', 'SO', 'SD', 'PF', 'TD'].includes(m),
      )
    )
      continue;
    const key = calcMods(s.mods);
    const list = groups.get(key) ?? [];
    list.push(s);
    groups.set(key, list);
  }
  // Retain the combinations used on the leading scores even when rare.
  const primary = new Set(plays.slice(0, 6).map((s) => calcMods(s.mods)));
  const jobs = [...groups.entries()]
    .sort(([am, a], [bm, b]) => Number(primary.has(bm)) - Number(primary.has(am)) || b.length - a.length)
    .slice(0, 8);
  await Promise.allSettled(
    jobs.map(async ([mods, list]) => {
      const ids = [...new Set(list.map((s) => s.mapId))];
      const result = await json(
        V3 + 'pp/batch?ids=' + ids.join(',') + '&mods=' + mods + '&mode=' + modeId(mode),
        5300,
      );
      for (const s of list) {
        const stats = result?.results?.[s.mapId];
        if (stats) patchStats(s, stats);
      }
    }),
  );
}
export async function scores(
  id: number,
  mode: Mode,
  kind: Exclude<ListType, 'archive'>,
  offset: number,
): Promise<Page<Play>> {
  let raw: Wire[];
  let partial = false;
  try {
    raw = await json(
      OSU +
        '/users/' +
        id +
        '/scores/' +
        kind +
        '?mode=' +
        mode +
        '&limit=100&offset=' +
        offset +
        (kind === 'recent' ? '&include_fails=1' : ''),
    );
    if (!Array.isArray(raw)) throw unavailable();
  } catch (e) {
    if (offset || kind === 'pinned') throw e;
    const mirror = await json(MIRROR + id + '/scores?type=' + kind + '&mode=' + mode + '&limit=100');
    if (!Array.isArray(mirror.scores)) throw unavailable();
    raw = mirror.scores;
    partial = true;
  }
  const matching = raw.filter((v) => !v.user_id || num(v.user_id) === id);
  const items = normalizeScores(matching, mode);
  if (kind === 'best') await enrich(items, mode);
  return {
    items,
    partial,
    more: !partial && raw.length === 100 && (kind === 'firsts' || (kind === 'best' && offset < 100)),
  };
}
export async function records(id: number, mode: Mode) {
  const raw = await json(
    'https://osutrack-api.ameo.dev/hiscores?user=' + id + '&mode=' + modeId(mode),
    14000,
    7000000,
  );
  if (!Array.isArray(raw)) throw unavailable();
  return oldScores(raw);
}
export async function mapNames(ids: number[], mode: Mode) {
  const raw = await json(V3 + 'beatmaps/batch?ids=' + ids.join(','), 8000);
  if (!Array.isArray(raw.results)) throw unavailable();
  return namedMaps(raw.results, mode);
}
export async function tracked(id: number, mode: Mode) {
  const url = 'https://osutrack-api.ameo.dev/stats_history?user=' + id + '&mode=' + modeId(mode);
  const raw = await json(url, 16000, 15_000_000);
  if (!Array.isArray(raw)) throw unavailable();
  return normalizeTrack(raw);
}
export async function rankedScore(id: number, mode: Mode) {
  const raw = await json('https://score.respektive.pw/u/' + id + '?m=' + modeId(mode), 5500);
  const first = asArray(raw).find((r) => num(r.user_id) === id);
  const scoreRanks: DatedCount[] = asArray(first?.rank_history)
    .filter((r) => r.date && r.rank)
    .map((r) => [String(r.date).slice(0, 10), num(r.rank)] as DatedCount)
    .sort((a, b) => a[0].localeCompare(b[0]));
  return { scoreRank: positive(first?.rank), scorePeak: positive(first?.rank_highest?.rank), scoreRanks };
}
export async function rankings(mode: Mode, board: Board, country: string, page: number): Promise<Page<Row>> {
  const region = country ? '&country=' + country : '';
  try {
    const raw = await json(
      V3 + 'rankings/' + mode + '/' + board + '?cursor=' + encodeURIComponent(JSON.stringify({ page })) + region,
      11500,
    );
    const list = asArray(raw.data?.ranking);
    if (!Array.isArray(raw.data?.ranking)) throw unavailable();
    return {
      items: list.map(row),
      more: !!raw.data.cursor && list.length === 50 && page < 200,
      total: positive(raw.data.total) ?? undefined,
    };
  } catch {
    const html = await request(OSU + '/rankings/' + mode + '/global/' + board + '?page=' + page + region);
    const items = parseRankingPage(html);
    if (!items.length) throw unavailable();
    return { items, more: items.length >= 50 && page < 200, partial: true };
  }
}
export async function chart(id: number) {
  const text = await request(V3 + 'beatmaps/osu/' + id + '?download=1', 9000);
  return readChart(text, id);
}
export async function catalogue() {
  const v = await json(V3 + 'pp-maps/stats', 6000);
  if (!v.success || !v.total_beatmaps) throw unavailable();
  return {
    maps: num(v.total_beatmaps),
    combinations: num(v.total_calculations),
    modes: Object.fromEntries(
      Object.values(v.game_modes as Record<string, Wire>).map((r) => [num(r.mode_id), num(r.unique_beatmaps)]),
    ),
  };
}
export async function breakdown(
  id: number,
  mode: Mode,
  mods: string,
  accuracy: number,
  misses: number,
  combo: number,
  lazer: boolean,
) {
  const args =
    '?mode=' +
    modeId(mode) +
    '&mods=' +
    mods +
    '&acc=' +
    accuracy +
    '&misses=' +
    misses +
    (combo ? '&combo=' + combo : '') +
    '&lazer=' +
    lazer;
  const v = await json(V3 + 'pp/' + id + '/attributes' + args, 10500);
  const d = v?.difficulty_attributes,
    p = Object.values(v?.performance_attributes ?? {})[0] as Wire | undefined;
  if (!d || !p || !positive(d.star_rating)) throw unavailable();
  const parts = Object.entries({
    aim: p.aim,
    speed: p.speed,
    accuracy: p.accuracy,
    flashlight: p.flashlight,
    difficulty: p.difficulty,
    reading: p.reading,
  })
    .filter(([, val]) => positive(val))
    .map(([key, val]) => ({ key, value: num(val) }));
  return {
    stars: num(d.star_rating),
    maxCombo: num(d.max_combo),
    hitWindow: positive(d.great_hit_window),
    estimated: num(p.pp),
    engine: String(v.engine?.name ?? 'rosu-pp').slice(0, 40) + ' ' + String(v.engine?.version ?? '').slice(0, 14),
    parts,
  };
}
export async function forecast(
  id: number,
  mode: Mode,
  mods: string,
  accuracy: number,
  misses: number,
  combo: number,
): Promise<Forecast> {
  const args =
    '?mode=' +
    modeId(mode) +
    '&mods=' +
    mods +
    '&accuracy=' +
    accuracy +
    '&misses=' +
    misses +
    (combo ? '&combo=' + combo : '');
  const v = await json(V3 + 'pp-calc/' + id + args, 12000);
  if (!v.success || v.pp?.total == null)
    throw new ApiError(422, 'Расчёт для этой карты и комбинации модов недоступен.');
  return {
    pp: num(v.pp.total),
    full: v.fc_pp == null ? null : num(v.fc_pp),
    stars: num(v.difficulty?.stars),
    maxCombo: num(v.difficulty?.max_combo),
  };
}
export async function maps(
  mode: Mode,
  mods: string,
  q: string,
  lo: number,
  hi: number,
  page: number,
): Promise<Page<TrainingMap>> {
  const batch = 30;
  const path = q
    ? 'pp-maps/search?q=' + encodeURIComponent(q) + '&game_mode=' + modeId(mode) + '&offset=' + (page - 1) * batch
    : 'pp-maps?mode=' + modeId(mode) + '&min_stars=' + lo + '&max_stars=' + hi + '&page=' + (page - 1);
  const r = await json(V3 + path + '&mods=' + mods + '&limit=' + batch);
  if (!r || !Array.isArray(r.maps)) throw unavailable();
  const items = training(r.maps, mode);
  return { items, more: !!(r.has_more ?? num(r.total) > batch * page), total: num(r.total) };
}
