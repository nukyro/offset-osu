import { ApiError, Archive, current, isNumberId } from './store';
import { DAY, isMode, type Form, type Forms, type ListType, type Tracking } from './types';
import * as provider from './providers';

const minute = 60_000;
function bad(): never {
  throw new ApiError(400, 'Некорректный запрос. Проверь параметры.');
}
function idOf(s: string) {
  return isNumberId(s) ? Number(s) : bad();
}
function bound(value: string, lo: number, hi: number, fallback: number, decimal = false) {
  if (value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n < lo || n > hi || (!decimal && !Number.isInteger(n))) bad();
  return n;
}
async function analyze(store: Archive, ids: number[]) {
  const cached = await store.db
    .prepare(
      'SELECT id,summary FROM map_features WHERE updated>? AND id IN (' + ids.map(() => '?').join(',') + ')',
    )
    .bind(Date.now() - DAY * 60, ...ids)
    .all<{ id: number; summary: string }>();
  const forms: Forms = {};
  for (const r of cached.results) forms[r.id] = JSON.parse(r.summary);
  const missing = ids.filter((id) => !forms[id]);
  const fetched: Record<number, Form> = {};
  await Promise.allSettled(
    missing.map(async (id) => {
      fetched[id] = await provider.chart(id);
    }),
  );
  const queries = Object.entries(fetched).map(([id, v]) =>
    store.db
      .prepare(
        'INSERT INTO map_features(id,summary,updated) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET summary=excluded.summary,updated=excluded.updated',
      )
      .bind(Number(id), JSON.stringify(v), Date.now()),
  );
  if (queries.length) await store.db.batch(queries);
  const all = { ...forms, ...fetched };
  if (!Object.keys(all).length) throw new ApiError(503, 'Разметку пока получить не удалось. Попробуй ещё раз.');
  return current(all);
}
async function dispatch(req: Request, store: Archive) {
  const params = new URL(req.url).searchParams;
  const get = (key: string) => params.get(key)?.trim() ?? '';
  const part = get('part'),
    mode = get('mode') || 'osu';
  if (!isMode(mode)) bad();
  const q = get('q'),
    force = get('fresh') === '1';
  const page = bound(get('page'), 1, 1000, 1);
  const offset = (page - 1) * 100;
  if (part === 'directory') return current(await store.directory(q, mode));
  if (part === 'profile') return store.profile(q, mode, force, () => provider.lookup(q, mode));
  if (part === 'rankings') {
    const country = get('country').toUpperCase();
    const board = get('board') === 'score' ? 'score' : 'performance';
    if ((country && !/^[A-Z]{2}$/.test(country)) || page > 200) bad();
    return store.cached(
      [part, mode, country, board, page].join('|'),
      15 * minute,
      () => provider.rankings(mode, board, country, page),
      force,
    );
  }
  if (part === 'names') {
    const ids = [...new Set(get('ids').split(',').map(idOf))].sort((a, b) => a - b);
    if (!ids.length || ids.length > 50) bad();
    return store.cached([part, mode, ids.join(',')].join('|'), 7 * DAY, () => provider.mapNames(ids, mode));
  }
  if (part === 'stored') {
    const ids = [...new Set(get('ids').split(',').map(idOf))];
    if (!ids.length || ids.length > 100) bad();
    const rows = await store.db
      .prepare('SELECT id,summary FROM map_features WHERE updated>? AND id IN (SELECT value FROM json_each(?))')
      .bind(Date.now() - DAY * 60, JSON.stringify(ids))
      .all<{ id: number; summary: string }>();
    return current(Object.fromEntries(rows.results.map((r) => [r.id, JSON.parse(r.summary)])));
  }
  if (part === 'charts') {
    const ids = [...new Set(get('ids').split(',').map(idOf))];
    if (!ids.length || ids.length > 6) bad();
    return analyze(store, ids);
  }
  if (part === 'catalogue') return store.cached(part, DAY, provider.catalogue);
  if (part === 'maps' || part === 'forecast' || part === 'breakdown') {
    const mods = get('mods') || 'NM';
    if (!/^(NM|(?:HD|HR|DT|HT|EZ|FL){1,5})$/.test(mods)) bad();
    if (part === 'maps') {
      const lo = bound(get('min'), 0, 20, 0, true),
        hi = bound(get('max'), 0, 20, 20, true);
      if (hi <= lo || q.length > 85) bad();
      return store.cached(JSON.stringify([part, mode, mods, q, lo, hi, page - 1, 'timed']), 6 * 60 * minute, () =>
        provider.maps(mode, mods, q, lo, hi, page),
      );
    }
    const id = idOf(get('id'));
    const acc = Number(bound(get('acc'), 0, 100, 100, true).toFixed(2)),
      miss = bound(get('miss'), 0, 100000, 0),
      combo = bound(get('combo'), 0, 100000, 0);
    if (part === 'breakdown') {
      const lazer = get('lazer') === '1';
      return store.cached([part, id, mode, acc, miss, combo, mods, lazer].join('|'), DAY, () =>
        provider.breakdown(id, mode, mods, acc, miss, combo, lazer),
      );
    }
    return store.cached([part, id, mode, acc, miss, combo, mods].join('|'), DAY, () =>
      provider.forecast(id, mode, mods, acc, miss, combo),
    );
  }
  const id = idOf(get('id'));
  const key = [part, id, mode].join('|');
  if (part === 'records') return store.cached(key, 12 * 60 * minute, () => provider.records(id, mode));
  if (part === 'track') {
    const [history, ranked, local] = await Promise.all([
      store.cached(key, 4 * 60 * minute, () => provider.tracked(id, mode)).catch(() => null),
      store.cached('score|' + key, 45 * minute, () => provider.rankedScore(id, mode)).catch(() => null),
      store.history(id, mode),
    ]);
    const points = new Map((history?.data ?? []).map((d) => [d.date, d]));
    for (const day of local) points.set(day.date, day);
    const combined: Tracking = {
      points: [...points.values()].sort((a, b) => a.date.localeCompare(b.date)),
      tracked: history?.data.length ?? 0,
      local: local.length,
      scoreRanks: ranked?.data.scoreRanks ?? [],
      scoreRank: ranked?.data.scoreRank ?? null,
      scorePeak: ranked?.data.scorePeak ?? null,
      unavailable: !history,
    };
    return current(combined, history?.at ?? Date.now(), !!history?.stale);
  }
  if (part === 'extra') {
    return store.cached(
      key + '|hits3',
      20 * minute,
      async () => {
        const data = await provider.extra(id, mode);
        await store.record(id, mode, [...data.recent, ...data.firsts, ...data.pinned]);
        return data;
      },
      force,
    );
  }
  if (part === 'scores') {
    const kind = get('kind') as ListType;
    if (kind === 'archive') return current(await store.archived(id, mode, offset));
    if (
      !['best', 'firsts', 'recent', 'pinned'].includes(kind) ||
      page > (kind === 'firsts' ? 100 : kind === 'best' ? 2 : 1)
    )
      bad();
    return store.cached(
      [key, kind, offset, '3'].join('|'),
      (kind === 'recent' ? 2 : 10) * minute,
      async () => {
        const scores = await provider.scores(id, mode, kind, offset);
        await store.record(id, mode, scores.items);
        return scores;
      },
      force,
    );
  }
  if (part === 'played')
    return store.cached([part, id, page].join('|'), 3 * 60 * minute, () => provider.played(id, offset), force);
  bad();
}
export async function respond(req: Request, db: D1Database | undefined): Promise<Response> {
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
  try {
    if (!db) throw Error('database unavailable');
    const result = await dispatch(req, new Archive(db));
    return Response.json(result, { headers });
  } catch (error) {
    if (error instanceof ApiError)
      return Response.json({ error: error.message }, { status: error.status, headers });
    console.warn('Data provider:', error instanceof Error ? error.message.slice(0, 180) : 'invalid data');
    return Response.json(
      { error: 'Не удалось загрузить данные. Повтори попытку через минуту.' },
      { status: 502, headers },
    );
  }
}
